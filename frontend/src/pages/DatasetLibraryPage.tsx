import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  Eye,
  FileSearch,
  Filter,
  Search,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { StatusBadge } from '../components/common/StatusBadge';
import { Toast } from '../components/common/Toast';
import { extractApiError } from '../services/api';
import { datasetService } from '../services/datasetService';
import { DatasetSummary } from '../types/dataset';
import { formatDateTime, formatFileSize, formatNumber } from '../utils/formatters';

export const DatasetLibraryPage: React.FC = () => {
  const [datasets, setDatasets] = useState<DatasetSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const pageSize = 10;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DatasetSummary | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchDatasets = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await datasetService.listDatasets({
        search: search.trim() || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        page,
        page_size: pageSize,
      });
      setDatasets(res.items);
      setTotal(res.total);
      setTotalPages(res.total_pages);
    } catch (err) {
      setToast({ type: 'error', message: extractApiError(err, 'Failed to load dataset library.') });
    } finally {
      setIsLoading(false);
    }
  }, [search, statusFilter, dateFrom, dateTo, page]);

  useEffect(() => {
    fetchDatasets();
  }, [fetchDatasets]);

  const handleDownload = async (dataset: DatasetSummary) => {
    try {
      await datasetService.downloadDataset(dataset.id, dataset.original_filename);
    } catch (err) {
      setToast({ type: 'error', message: extractApiError(err, 'Failed to download dataset.') });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await datasetService.deleteDataset(deleteTarget.id);
      setToast({ type: 'success', message: res.message });
      setDeleteTarget(null);
      fetchDatasets();
    } catch (err) {
      setToast({ type: 'error', message: extractApiError(err, 'Failed to delete dataset.') });
    } finally {
      setIsDeleting(false);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  return (
    <DashboardLayout
      title="Dataset Library"
      subtitle="Search, filter, inspect, preview, download, and manage your uploaded network CSV files"
    >
      {toast && <Toast type={toast.type} message={toast.message} onDismiss={() => setToast(null)} />}

      {/* Filter & Search Bar */}
      <section className="rounded-xl border border-slate-800/80 bg-navy-900 p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="dataset-search" className="block text-xs font-medium text-slate-400">
                Dataset Name
              </label>
              <div className="relative mt-1.5">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  id="dataset-search"
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search filename..."
                  className="w-full rounded-lg border border-slate-700 bg-navy-950 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="status-filter" className="block text-xs font-medium text-slate-400">
                Validation Status
              </label>
              <div className="relative mt-1.5">
                <Filter className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <select
                  id="status-filter"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-navy-950 py-2 pl-9 pr-3 text-sm text-slate-100 outline-none focus:border-sky-500"
                >
                  <option value="all">All Statuses</option>
                  <option value="valid">Valid</option>
                  <option value="warning">Needs Review</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="date-from" className="block text-xs font-medium text-slate-400">
                From Date
              </label>
              <input
                id="date-from"
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-navy-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label htmlFor="date-to" className="block text-xs font-medium text-slate-400">
                To Date
              </label>
              <input
                id="date-to"
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-navy-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {(search || statusFilter !== 'all' || dateFrom || dateTo) && (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-lg border border-slate-700 bg-navy-850 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-navy-800"
              >
                Reset Filters
              </button>
            )}
            <Link
              to="/datasets/upload"
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-500"
            >
              <UploadCloud className="h-4 w-4" />
              Upload CSV
            </Link>
          </div>
        </div>
      </section>

      {/* Dataset Table */}
      <section className="overflow-hidden rounded-xl border border-slate-800/80 bg-navy-900">
        <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-sky-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-100">
              Owned Datasets ({formatNumber(total)})
            </h2>
          </div>
        </div>

        {isLoading ? (
          <LoadingSpinner label="Loading dataset library..." />
        ) : datasets.length === 0 ? (
          <div className="p-10 text-center">
            <FileSearch className="mx-auto h-9 w-9 text-slate-500" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-slate-200">No matching datasets found</p>
            <p className="mt-1 text-xs text-slate-400">
              {total === 0 && !search && statusFilter === 'all' && !dateFrom && !dateTo
                ? 'Upload your first network traffic CSV file to get started.'
                : 'Adjust your search query or date/status filters.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-navy-950/60 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3">Dataset Name</th>
                  <th className="px-4 py-3">File Size</th>
                  <th className="px-4 py-3">Records</th>
                  <th className="px-4 py-3">Features</th>
                  <th className="px-4 py-3">Upload Date</th>
                  <th className="px-4 py-3">Validation</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {datasets.map((ds) => (
                  <tr key={ds.id} className="transition-colors hover:bg-navy-850/60">
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/datasets/${ds.id}`}
                        className="font-mono text-xs font-semibold text-sky-300 hover:text-sky-200"
                      >
                        {ds.original_filename}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs tabular-nums text-slate-300">
                      {formatFileSize(ds.file_size)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs tabular-nums text-slate-300">
                      {formatNumber(ds.total_records)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs tabular-nums text-slate-300">
                      {formatNumber(ds.total_columns)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-400">
                      {formatDateTime(ds.created_at)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <StatusBadge status={ds.validation_status} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/datasets/${ds.id}`}
                          className="rounded-lg border border-slate-700 bg-navy-850 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-navy-800"
                          title="View dataset details"
                        >
                          Details
                        </Link>
                        <Link
                          to={`/datasets/${ds.id}?tab=preview`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-navy-850 px-2.5 py-1.5 text-xs font-medium text-sky-300 hover:bg-navy-800"
                          title="Preview dataset rows"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Preview
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDownload(ds)}
                          className="rounded-lg border border-slate-700 bg-navy-850 p-1.5 text-slate-300 hover:bg-navy-800 hover:text-white"
                          title="Download original CSV"
                          aria-label={`Download ${ds.original_filename}`}
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ds)}
                          className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                          title="Delete dataset"
                          aria-label={`Delete ${ds.original_filename}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-800/80 px-5 py-3">
            <span className="text-xs text-slate-400">
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-navy-850 px-3 py-1.5 text-xs text-slate-200 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-navy-850 px-3 py-1.5 text-xs text-slate-200 disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Dataset"
        message={`Are you sure you want to permanently delete "${deleteTarget?.original_filename}"? This removes both the database metadata and the stored CSV file.`}
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </DashboardLayout>
  );
};
