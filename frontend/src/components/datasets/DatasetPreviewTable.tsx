import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DatasetPreviewResponse } from '../../types/dataset';
import { formatNumber } from '../../utils/formatters';

interface DatasetPreviewTableProps {
  preview: DatasetPreviewResponse;
  onPageChange: (nextPage: number) => void;
  isLoading?: boolean;
}

export const DatasetPreviewTable: React.FC<DatasetPreviewTableProps> = ({
  preview,
  onPageChange,
  isLoading = false,
}) => {
  const startRow = (preview.page - 1) * preview.page_size + 1;
  const endRow = Math.min(preview.page * preview.page_size, preview.total_records);

  return (
    <div className="rounded-xl border border-slate-800/80 bg-navy-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-5 py-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">Dataset Row Preview</h3>
          <p className="text-xs text-slate-400">
            Showing records {formatNumber(startRow)}–{formatNumber(endRow)} of{' '}
            {formatNumber(preview.total_records)} across {formatNumber(preview.total_columns)} columns
            (Missing cells across dataset: {formatNumber(preview.total_missing_values)})
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isLoading || preview.page <= 1}
            onClick={() => onPageChange(preview.page - 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-navy-850 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </button>
          <span className="px-2 text-xs tabular-nums text-slate-400">
            Page {preview.page} / {preview.total_pages}
          </span>
          <button
            type="button"
            disabled={isLoading || preview.page >= preview.total_pages}
            onClick={() => onPageChange(preview.page + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-navy-850 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 bg-navy-950/70">
              <th className="sticky left-0 z-10 border-r border-slate-800 bg-navy-950 px-3 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                #
              </th>
              {preview.columns.map((col) => (
                <th
                  key={col}
                  className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] font-semibold text-sky-300"
                  title={col}
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {preview.rows.length === 0 ? (
              <tr>
                <td
                  colSpan={preview.columns.length + 1}
                  className="px-4 py-8 text-center text-sm text-slate-400"
                >
                  No records available on this page.
                </td>
              </tr>
            ) : (
              preview.rows.map((row, idx) => (
                <tr key={startRow + idx} className="transition-colors hover:bg-navy-850/70">
                  <td className="sticky left-0 z-10 border-r border-slate-800 bg-navy-900 px-3 py-2 font-mono tabular-nums text-slate-500">
                    {startRow + idx}
                  </td>
                  {preview.columns.map((col) => {
                    const cellVal = row[col] ?? '';
                    const isMissing = cellVal.trim() === '';
                    return (
                      <td
                        key={`${startRow + idx}-${col}`}
                        className={`max-w-[260px] truncate whitespace-nowrap px-4 py-2 font-mono ${
                          isMissing ? 'italic text-amber-400/70' : 'text-slate-200'
                        }`}
                        title={cellVal}
                      >
                        {isMissing ? 'NULL' : cellVal}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
