"""Module 02 network dataset upload, validation, preview, ownership, download, and deletion tests."""

from pathlib import Path

from app.core.config import get_settings
from tests.conftest import register_and_login


def _sample_cicids_csv() -> bytes:
    lines = [
        " Destination Port, Flow Duration, Total Fwd Packets, Flow Bytes/s, Label",
        "80,1200,4,150.5,BENIGN",
        "443,3400,10,Infinity,BENIGN",
        "22,9500,15,240.0,SSH-Patator",
        "22,9500,15,240.0,SSH-Patator",
        "53,,2,NaN,BENIGN",
    ]
    return ("\n".join(lines) + "\n").encode("utf-8")


def _sample_unsw_csv(rows: int = 25) -> bytes:
    lines = ["srcip,sport,proto,dur,sbytes,attack_cat,label"]
    for i in range(rows):
        cat = "Normal" if i % 2 == 0 else "Exploits"
        lbl = "0" if i % 2 == 0 else "1"
        lines.append(f"192.168.1.{i + 1},{1024 + i},tcp,{0.125 + i},{512 + i * 10},{cat},{lbl}")
    return ("\n".join(lines) + "\n").encode("utf-8")


def test_upload_cicids_style_csv_and_inspect_metadata(client):
    register_and_login(client)
    csv_bytes = _sample_cicids_csv()

    res = client.post(
        "/api/datasets/upload",
        files={"file": ("cicids_sample.csv", csv_bytes, "text/csv")},
    )
    assert res.status_code == 201, res.text
    dataset = res.json()["dataset"]

    assert dataset["original_filename"] == "cicids_sample.csv"
    assert dataset["total_records"] == 5
    assert dataset["total_columns"] == 5
    assert dataset["duplicate_count"] == 1
    assert dataset["missing_values"][" Flow Duration"] == 1
    assert dataset["missing_values"][" Flow Bytes/s"] == 1
    assert dataset["validation_status"] == "warning"
    assert dataset["column_types"][" Destination Port"] == "integer"
    assert dataset["column_types"][" Label"] == "categorical/string"
    assert dataset["numeric_stats"][" Flow Bytes/s"]["non_finite_count"] == 1
    assert any(c["column_name"] == " Label" for c in dataset["label_candidates"])
    # Internal server file path must never be exposed
    assert "file_path" not in dataset
    assert "stored_filename" not in dataset


def test_upload_rejects_non_csv_extension_and_binary_disguised_as_csv(client):
    register_and_login(client)

    res_ext = client.post(
        "/api/datasets/upload",
        files={"file": ("payload.txt", b"a,b\n1,2\n", "text/plain")},
    )
    assert res_ext.status_code == 400

    res_bin = client.post(
        "/api/datasets/upload",
        files={"file": ("fake.csv", b"PK\x03\x04\x14\x00\x00\x00binarycontent", "text/csv")},
    )
    assert res_bin.status_code == 400
    assert "binary" in res_bin.json()["detail"].lower()


def test_upload_rejects_empty_and_header_only_csv(client):
    register_and_login(client)

    res_empty = client.post(
        "/api/datasets/upload",
        files={"file": ("empty.csv", b"", "text/csv")},
    )
    assert res_empty.status_code == 400

    res_header_only = client.post(
        "/api/datasets/upload",
        files={"file": ("headers_only.csv", b"src_ip,dst_ip,bytes\n", "text/csv")},
    )
    assert res_header_only.status_code == 400


def test_upload_rejects_missing_duplicate_and_malformed_headers_and_rows(client):
    register_and_login(client)

    # Duplicate header
    res_dup = client.post(
        "/api/datasets/upload",
        files={"file": ("dup_cols.csv", b"ip,port,ip\n1.1.1.1,80,2.2.2.2\n", "text/csv")},
    )
    assert res_dup.status_code == 400
    assert "duplicate" in res_dup.json()["detail"].lower()

    # Empty column name
    res_blank_col = client.post(
        "/api/datasets/upload",
        files={"file": ("blank_col.csv", b"ip,,bytes\n1.1.1.1,80,100\n", "text/csv")},
    )
    assert res_blank_col.status_code == 400

    # Numeric-only first row (missing header)
    res_no_header = client.post(
        "/api/datasets/upload",
        files={"file": ("no_header.csv", b"80,443,1024\n22,8080,512\n", "text/csv")},
    )
    assert res_no_header.status_code == 400

    # Inconsistent column counts
    res_bad_row = client.post(
        "/api/datasets/upload",
        files={"file": ("bad_rows.csv", b"a,b,c\n1,2,3\n4,5\n", "text/csv")},
    )
    assert res_bad_row.status_code == 400


def test_upload_rejects_oversized_file(client, monkeypatch):
    register_and_login(client)
    settings = get_settings()
    monkeypatch.setattr(settings, "MAX_UPLOAD_SIZE_MB", 0)

    res = client.post(
        "/api/datasets/upload",
        files={"file": ("large.csv", b"a,b\n1,2\n", "text/csv")},
    )
    assert res.status_code == 413


def test_dataset_preview_pagination_and_library_filtering(client):
    register_and_login(client)

    up_res = client.post(
        "/api/datasets/upload",
        files={"file": ("unsw_nb15_sample.csv", _sample_unsw_csv(25), "text/csv")},
    )
    assert up_res.status_code == 201
    dataset_id = up_res.json()["dataset"]["id"]

    # Preview page 1 (20 rows)
    p1 = client.get(f"/api/datasets/{dataset_id}/preview?page=1&page_size=20")
    assert p1.status_code == 200
    p1_data = p1.json()
    assert len(p1_data["rows"]) == 20
    assert p1_data["total_records"] == 25
    assert p1_data["total_pages"] == 2
    assert p1_data["columns"] == ["srcip", "sport", "proto", "dur", "sbytes", "attack_cat", "label"]

    # Preview page 2 (remaining 5 rows)
    p2 = client.get(f"/api/datasets/{dataset_id}/preview?page=2&page_size=20")
    assert p2.status_code == 200
    assert len(p2.json()["rows"]) == 5

    # Library search & status filter
    list_res = client.get("/api/datasets?search=unsw&status=valid")
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 1


def test_dataset_download_preserves_exact_original_bytes_and_delete_cleans_disk(client):
    register_and_login(client)
    raw_csv = _sample_cicids_csv()

    up_res = client.post(
        "/api/datasets/upload",
        files={"file": ("../../etc/cicids_original.csv", raw_csv, "text/csv")},
    )
    assert up_res.status_code == 201
    dataset = up_res.json()["dataset"]
    dataset_id = dataset["id"]
    # Path traversal characters in original filename stripped to basename
    assert dataset["original_filename"] == "cicids_original.csv"

    dl_res = client.get(f"/api/datasets/{dataset_id}/download")
    assert dl_res.status_code == 200
    assert dl_res.content == raw_csv

    # Verify stored file exists on disk before delete
    upload_dir = get_settings().resolved_upload_dir
    stored_files_before = list(Path(upload_dir).rglob("*.csv"))
    assert len(stored_files_before) == 1

    del_res = client.delete(f"/api/datasets/{dataset_id}")
    assert del_res.status_code == 200

    # Metadata and physical file removed
    assert client.get(f"/api/datasets/{dataset_id}").status_code == 404
    stored_files_after = list(Path(upload_dir).rglob("*.csv"))
    assert len(stored_files_after) == 0


def test_cross_user_dataset_access_blocked(client, second_client):
    register_and_login(client, full_name="User A", username="user_a", email="a@example.com")
    register_and_login(second_client, full_name="User B", username="user_b", email="b@example.com")

    up_res = client.post(
        "/api/datasets/upload",
        files={"file": ("user_a_traffic.csv", _sample_unsw_csv(5), "text/csv")},
    )
    assert up_res.status_code == 201
    dataset_id = up_res.json()["dataset"]["id"]

    # User B cannot see it in library
    list_b = second_client.get("/api/datasets")
    assert list_b.status_code == 200
    assert list_b.json()["total"] == 0

    # User B cannot access details, preview, download, or delete by ID
    assert second_client.get(f"/api/datasets/{dataset_id}").status_code == 403
    assert second_client.get(f"/api/datasets/{dataset_id}/preview").status_code == 403
    assert second_client.get(f"/api/datasets/{dataset_id}/download").status_code == 403
    assert second_client.delete(f"/api/datasets/{dataset_id}").status_code == 403
