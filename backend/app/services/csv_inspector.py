"""Streaming CSV validation, preliminary inspection, and safe preview utilities."""

import csv
from dataclasses import dataclass, field
from datetime import datetime
import hashlib
import itertools
import math
from pathlib import Path
import re
import sys
from typing import Any, Dict, List, Optional, Tuple

# Guard against excessively huge single CSV fields (10 MB cap per field)
csv.field_size_limit(min(sys.maxsize, 10 * 1024 * 1024))

MISSING_TOKENS = {"", "na", "n/a", "nan", "null", "none"}
BOOLEAN_TOKENS = {"true", "false", "0", "1", "yes", "no"}
BINARY_SIGNATURES = (
    b"PK\x03\x04",  # ZIP / XLSX / DOCX
    b"PK\x05\x06",
    b"%PDF-",       # PDF
    b"\x7fELF",     # ELF executable
    b"MZ",          # Windows PE executable
    b"\x89PNG",     # PNG
    b"\xff\xd8\xff",  # JPEG
    b"GIF8",        # GIF
    b"\x1f\x8b",    # GZIP
    b"Rar!",        # RAR
)

LABEL_EXACT_NAMES = {
    "label",
    "labels",
    "attack_cat",
    "attack_category",
    "attack",
    "attack_type",
    "class",
    "target",
    "category",
    "is_attack",
    "intrusion",
    "malicious",
    "outcome",
}

DATETIME_PATTERNS = (
    "%Y-%m-%d %H:%M:%S",
    "%Y-%m-%dT%H:%M:%S",
    "%Y-%m-%d %H:%M:%S.%f",
    "%d/%m/%Y %H:%M",
    "%d/%m/%Y %H:%M:%S",
    "%m/%d/%Y %H:%M",
    "%m/%d/%Y %H:%M:%S",
    "%Y-%m-%d",
)


class CSVValidationError(Exception):
    """Raised when an uploaded CSV fails structural or content validation."""


@dataclass
class _ColumnTracker:
    """Streaming online statistics and type inference accumulator per column."""

    name: str
    missing_count: int = 0
    non_missing_count: int = 0
    non_finite_count: int = 0
    can_be_int: bool = True
    can_be_float: bool = True
    can_be_bool: bool = True
    can_be_datetime: bool = True

    # Welford's online stats for finite numeric values
    num_count: int = 0
    mean: float = 0.0
    m2: float = 0.0
    min_val: Optional[float] = None
    max_val: Optional[float] = None

    sample_values: List[str] = field(default_factory=list)
    _seen_samples: set = field(default_factory=set)

    def update(self, raw_value: str) -> None:
        stripped = raw_value.strip()
        if stripped.lower() in MISSING_TOKENS:
            self.missing_count += 1
            return

        self.non_missing_count += 1
        if len(self._seen_samples) < 25 and stripped not in self._seen_samples:
            self._seen_samples.add(stripped)
            if len(self.sample_values) < 10:
                self.sample_values.append(stripped)

        if self.can_be_bool and stripped.lower() not in BOOLEAN_TOKENS:
            self.can_be_bool = False

        if self.can_be_int:
            if not re.fullmatch(r"[+-]?\d+", stripped):
                self.can_be_int = False

        if self.can_be_float:
            try:
                num = float(stripped)
                if math.isfinite(num):
                    self.num_count += 1
                    delta = num - self.mean
                    self.mean += delta / self.num_count
                    delta2 = num - self.mean
                    self.m2 += delta * delta2
                    if self.min_val is None or num < self.min_val:
                        self.min_val = num
                    if self.max_val is None or num > self.max_val:
                        self.max_val = num
                else:
                    self.non_finite_count += 1
            except ValueError:
                self.can_be_float = False

        if self.can_be_datetime and not self.can_be_float:
            if not _looks_like_datetime(stripped):
                self.can_be_datetime = False
        elif self.can_be_datetime and self.can_be_float:
            # Pure numbers should not be misclassified as datetimes unless formatted
            self.can_be_datetime = False

    def inferred_type(self) -> str:
        if self.non_missing_count == 0:
            return "empty"
        if self.can_be_bool and not self.can_be_int:
            return "boolean"
        if self.can_be_int:
            return "integer"
        if self.can_be_float:
            return "float"
        if self.can_be_datetime:
            return "datetime"
        return "categorical/string"

    def numeric_summary(self) -> Optional[Dict[str, Any]]:
        if not self.can_be_float or self.non_missing_count == 0 or self.num_count == 0:
            return None
        std = math.sqrt(self.m2 / self.num_count) if self.num_count > 1 else 0.0
        return {
            "count": self.num_count,
            "missing_count": self.missing_count,
            "non_finite_count": self.non_finite_count,
            "min": round(self.min_val, 6) if self.min_val is not None else None,
            "max": round(self.max_val, 6) if self.max_val is not None else None,
            "mean": round(self.mean, 6),
            "std": round(std, 6),
        }


def _looks_like_datetime(value: str) -> bool:
    if len(value) < 8 or len(value) > 40:
        return False
    for fmt in DATETIME_PATTERNS:
        try:
            datetime.strptime(value, fmt)
            return True
        except ValueError:
            continue
    return False


def _is_purely_numeric(value: str) -> bool:
    try:
        float(value.strip())
        return True
    except ValueError:
        return False


def _detect_encoding_and_validate_binary(file_path: Path) -> str:
    """Verify file is readable text (not binary/executable) and return usable text encoding."""
    with open(file_path, "rb") as fb:
        head = fb.read(8192)

    if not head or len(head.strip()) == 0:
        raise CSVValidationError("Uploaded CSV file is empty.")

    if b"\x00" in head:
        raise CSVValidationError("File contains null bytes and appears to be binary rather than CSV.")

    for sig in BINARY_SIGNATURES:
        if head.startswith(sig):
            raise CSVValidationError("Uploaded file signature matches a binary/archive format, not CSV.")

    for encoding in ("utf-8-sig", "cp1252", "latin-1"):
        try:
            with open(file_path, "r", encoding=encoding, newline="") as f:
                # Stream-validate readability in chunks without keeping full file in memory
                while True:
                    chunk = f.read(65536)
                    if not chunk:
                        break
                    if "\x00" in chunk:
                        raise CSVValidationError("File contains null bytes and is not a valid CSV.")
            return encoding
        except UnicodeDecodeError:
            continue

    raise CSVValidationError("File could not be decoded as valid UTF-8 or Windows-1252 text CSV.")


def _validate_headers(headers: List[str]) -> None:
    if not headers:
        raise CSVValidationError("CSV file is missing a header row.")

    cleaned_headers: List[str] = []
    seen: set[str] = set()
    duplicates: List[str] = []

    for idx, raw_col in enumerate(headers):
        stripped = raw_col.strip()
        if not stripped:
            raise CSVValidationError(
                f"CSV header contains an empty or missing column name at position {idx + 1}."
            )
        if len(raw_col) > 255 or any(ord(ch) < 32 and ch != "\t" for ch in raw_col):
            raise CSVValidationError(
                f"CSV header contains a malformed column name at position {idx + 1}."
            )
        if stripped in seen:
            duplicates.append(stripped)
        seen.add(stripped)
        cleaned_headers.append(stripped)

    if duplicates:
        unique_dups = ", ".join(sorted(set(duplicates))[:5])
        raise CSVValidationError(
            f"CSV header contains duplicate column name(s): {unique_dups}."
        )

    if all(_is_purely_numeric(col) for col in cleaned_headers):
        raise CSVValidationError(
            "CSV appears to be missing column headers (first row contains only numeric values)."
        )


def _detect_label_candidates(trackers: List[_ColumnTracker]) -> List[Dict[str, Any]]:
    candidates: List[Dict[str, Any]] = []
    for tracker in trackers:
        normalized = tracker.name.strip().lower()
        reason: Optional[str] = None
        if normalized in LABEL_EXACT_NAMES:
            reason = "Column name matches common network intrusion target/label naming."
        elif normalized.endswith(("_label", "_class", "_attack", "_target", "_cat")):
            reason = "Column suffix matches common classification target naming."

        if reason:
            candidates.append(
                {
                    "column_name": tracker.name,
                    "reason": reason,
                    "sample_values": tracker.sample_values[:8],
                    "distinct_sample_count": len(tracker._seen_samples),
                    "note": "Preliminary detection only; user confirmation required in future modules.",
                }
            )
    return candidates


def inspect_csv_file(file_path: Path) -> Dict[str, Any]:
    """Stream-validate and compute preliminary metadata for an uploaded CSV dataset."""
    encoding = _detect_encoding_and_validate_binary(file_path)

    try:
        with open(file_path, "r", encoding=encoding, newline="") as f:
            reader = csv.reader(f)
            try:
                headers = next(reader)
            except StopIteration as exc:
                raise CSVValidationError("CSV file is empty or missing a header row.") from exc

            _validate_headers(headers)
            total_columns = len(headers)
            trackers = [_ColumnTracker(name=col) for col in headers]

            seen_row_hashes: set[bytes] = set()
            total_records = 0
            duplicate_count = 0

            for line_num, row in enumerate(reader, start=2):
                # Allow trailing empty newline at end of file
                if not row:
                    continue
                if len(row) != total_columns:
                    raise CSVValidationError(
                        f"Malformed CSV structure at row {line_num}: expected {total_columns} columns, found {len(row)}."
                    )

                total_records += 1
                hasher = hashlib.blake2b(digest_size=16)
                for idx, cell in enumerate(row):
                    trackers[idx].update(cell)
                    hasher.update(cell.encode("utf-8", errors="replace"))
                    hasher.update(b"\x1f")

                row_digest = hasher.digest()
                if row_digest in seen_row_hashes:
                    duplicate_count += 1
                else:
                    seen_row_hashes.add(row_digest)

    except csv.Error as exc:
        raise CSVValidationError(f"Invalid CSV formatting: {exc}") from exc

    if total_records == 0:
        raise CSVValidationError("CSV file contains column headers but no data records.")

    missing_values = {t.name: t.missing_count for t in trackers}
    column_types = {t.name: t.inferred_type() for t in trackers}
    numeric_stats: Dict[str, Dict[str, Any]] = {}
    for tracker in trackers:
        summary = tracker.numeric_summary()
        if summary is not None:
            numeric_stats[tracker.name] = summary

    label_candidates = _detect_label_candidates(trackers)
    total_missing = sum(missing_values.values())

    findings: List[str] = []
    if total_missing > 0:
        findings.append(f"{total_missing} missing value(s) detected")
    if duplicate_count > 0:
        findings.append(f"{duplicate_count} duplicate row(s) detected")
    if not numeric_stats:
        findings.append("no numeric feature columns detected")

    if findings:
        validation_status = "warning"
        validation_message = (
            "Preliminary CSV structure validated with quality observations: "
            + "; ".join(findings)
            + ". Original file preserved unmodified."
        )
    else:
        validation_status = "valid"
        validation_message = (
            "Preliminary CSV validation passed with no missing values or duplicate records detected."
        )

    return {
        "total_records": total_records,
        "total_columns": total_columns,
        "column_names": headers,
        "missing_values": missing_values,
        "duplicate_count": duplicate_count,
        "column_types": column_types,
        "numeric_stats": numeric_stats,
        "label_candidates": label_candidates,
        "validation_status": validation_status,
        "validation_message": validation_message,
        "encoding": encoding,
    }


def read_csv_preview(
    file_path: Path,
    column_names: List[str],
    page: int = 1,
    page_size: int = 20,
) -> Tuple[List[str], List[Dict[str, str]]]:
    """Stream only the requested page slice of rows from disk without loading the full CSV."""
    encoding = _detect_encoding_and_validate_binary(file_path)
    start_idx = (page - 1) * page_size
    end_idx = start_idx + page_size

    rows: List[Dict[str, str]] = []
    with open(file_path, "r", encoding=encoding, newline="") as f:
        reader = csv.reader(f)
        try:
            header_row = next(reader)
        except StopIteration:
            return column_names, []

        active_columns = header_row if len(header_row) == len(column_names) else column_names
        non_empty_rows = (r for r in reader if r)
        for row in itertools.islice(non_empty_rows, start_idx, end_idx):
            row_dict: Dict[str, str] = {}
            for idx, col in enumerate(active_columns):
                row_dict[col] = row[idx] if idx < len(row) else ""
            rows.append(row_dict)

    return active_columns, rows
