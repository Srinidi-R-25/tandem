import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Eye,
  Info,
  Layers,
  Tag,
  Trash2,
} from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { StatusBadge } from '../components/common/StatusBadge';
import { Toast } from '../components/common/Toast';
import { DatasetPreviewTable } from '../components/datasets/DatasetPreviewTable';
import { extractApiError } from '../services/api';
import { datasetService } from '../services/datasetService';
import { DatasetDetail, DatasetPreviewResponse } from '../types/dataset';
import { formatDateTime, formatFileSize, formatNumber } from '../utils/formatters';

export const DatasetDetailsPage: React.FC = () => {
  const { datasetId } = useParams<{ datasetId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const numericId = Number(datasetId);
  const activeTab = searchParams.get('tab') === 'preview' ? 'preview' : 'overview';

  const [detail, setDetail] = useState<DatasetDetail | null>(null);
  const [preview, setPreview] = useState<DatasetPreviewResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadPreview = useCallback(
    async (pageNum: number) => {
      if (!Number.isInteger(numericId) || numericId <= 0) return;
      setIsPreviewLoading(true);
      try {
        const previewData = await datasetService.getDatasetPreview(numericId, pageNum, 20);
        setPreview(previewData);
      } catch (err) {
        setError(extractApiError(err, 'Failed to load dataset preview.'));
      } finally {
        setIsPreviewLoading(false);
      }
    },
    [numericId],
  );

  useEffect(() => {
    if (!Number.isInteger(numericId) || numericId <= 0) {
      setError('Invalid dataset identifier.');
      setIsLoading(false);
      return;
    }

    let active = true;
    const loadAll = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const [detailData, previewData] = await Promise.all([
          datasetService.getDatasetDetails(numericId),
          datasetService.getDatasetPreview(numericId, 1, 20),
        ]);
        if (active) {
          setDetail(detailData);
          setPreview(previewData);
        }
      } catch (err) {
        if (active) {
          setError(extractApiError(err, 'Unable to load dataset details.'));
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };
    loadAll();
    return () => {
      active = false;
    };
  }, [numericId]);

  const handleDownload = async () => {
    if (!detail) return;
    try {
      await datasetService.downloadDataset(detail.id, detail.original_filename);
    } catch (err) {
      setError(extractApiError(err, 'Failed to download dataset.'));
    }
  };

  const handleDelete = async () => {
    if (!detail) return;
    setIsDeleting(true);
    try {
      await datasetService.deleteDataset(detail.id);
      navigate('/datasets', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete dataset.'));
      setIsDeleting(false);
    }
  };

  return (
    <DashboardLayout
      title={detail ? detail.original_filename : 'Dataset Inspection'}
      subtitle="Module 02 · Preliminary Schema, Quality & Row Inspection"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/datasets"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-sky-300"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dataset Library
        </Link>

        {detail && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-navy-850 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-navy-800"
            >
              <Download className="h-3.5 w-3.5" />
              Download Original CSV
            </button>
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          </div>
        )}
      </div>

      {error && <Toast type="error" message={error} onDismiss={() => setError(null)} />}

      {isLoading ? (
        <LoadingSpinner label="Loading dataset inspection report..." />
      ) : detail ? (
        <>
          {/* Preliminary Inspection Disclaimer */}
          <div className="flex items-start gap-3 rounded-xl border border-sky-500/25 bg-sky-500/5 p-4">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
            <p className="text-xs leading-relaxed text-slate-300">{detail.inspection_notice}</p>
          </div>

          {/* Overview & File Stats */}
          <section className="rounded-xl border border-slate-800/80 bg-navy-900 p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-mono text-base font-bold text-slate-100">
                  {detail.original_filename}
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Uploaded: {formatDateTime(detail.created_at)} · Last Updated:{' '}
                  {formatDateTime(detail.updated_at)}
                </p>
              </div>
              <StatusBadge status={detail.validation_status} />
            </div>

            <p className="mt-3 rounded-lg border border-slate-800 bg-navy-950/60 px-3.5 py-2.5 text-xs text-slate-300">
              {detail.validation_message}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-lg border border-slate-800 bg-navy-950/60 p-3.5">
                <span className="text-[11px] text-slate-400">File Size</span>
                <p className="mt-1 text-sm font-bold tabular-nums text-slate-100">
                  {formatFileSize(detail.file_size)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-navy-950/60 p-3.5">
                <span className="text-[11px] text-slate-400">Total Records</span>
                <p className="mt-1 text-sm font-bold tabular-nums text-slate-100">
                  {formatNumber(detail.total_records)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-navy-950/60 p-3.5">
                <span className="text-[11px] text-slate-400">Total Features</span>
                <p className="mt-1 text-sm font-bold tabular-nums text-slate-100">
                  {formatNumber(detail.total_columns)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-navy-950/60 p-3.5">
                <span className="text-[11px] text-slate-400">Missing Values</span>
                <p className="mt-1 text-sm font-bold tabular-nums text-amber-300">
                  {formatNumber(detail.total_missing_values)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-navy-950/60 p-3.5">
                <span className="text-[11px] text-slate-400">Duplicate Rows</span>
                <p className="mt-1 text-sm font-bold tabular-nums text-slate-100">
                  {formatNumber(detail.duplicate_count)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-navy-950/60 p-3.5">
                <span className="text-[11px] text-slate-400">Numeric Features</span>
                <p className="mt-1 text-sm font-bold tabular-nums text-sky-300">
                  {formatNumber(Object.keys(detail.numeric_stats).length)}
                </p>
              </div>
            </div>
          </section>

          {/* Tab Switcher */}
          <div className="flex gap-2 border-b border-slate-800 pb-2">
            <button
              type="button"
              onClick={() => setSearchParams({})}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                activeTab === 'overview'
                  ? 'bg-sky-600 text-white'
                  : 'border border-slate-800 bg-navy-900 text-slate-300 hover:bg-navy-850'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Schema & Feature Statistics
            </button>
            <button
              type="button"
              onClick={() => setSearchParams({ tab: 'preview' })}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                activeTab === 'preview'
                  ? 'bg-sky-600 text-white'
                  : 'border border-slate-800 bg-navy-900 text-slate-300 hover:bg-navy-850'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Data Preview (First 20 / Paginated)
            </button>
          </div>

          {activeTab === 'preview' && preview ? (
            <DatasetPreviewTable
              preview={preview}
              isLoading={isPreviewLoading}
              onPageChange={(nextPage) => loadPreview(nextPage)}
            />
          ) : (
            <div className="space-y-6">
              {/* Potential Label / Target Candidates */}
              <section className="rounded-xl border border-slate-800/80 bg-navy-900 p-6">
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-sky-400" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-slate-100">
                    Candidate Label / Target Columns
                  </h3>
                </div>
                {detail.label_candidates.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-400">
                    No obvious target/label column name detected. Label selection can be configured
                    explicitly in future preprocessing/training modules.
                  </p>
                ) : (
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    {detail.label_candidates.map((cand) => (
                      <div
                        key={cand.column_name}
                        className="rounded-xl border border-slate-800 bg-navy-950/60 p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-sky-300">
                            {cand.column_name}
                          </span>
                          <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                            {cand.distinct_sample_count} sampled values
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-300">{cand.reason}</p>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {cand.sample_values.map((val) => (
                            <span
                              key={val}
                              className="rounded border border-slate-700 bg-navy-900 px-2 py-0.5 font-mono text-[11px] text-slate-200"
                            >
                              {val}
                            </span>
                          ))}
                        </div>
                        <p className="mt-2.5 text-[11px] italic text-slate-400">{cand.note}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Feature Schema & Numerical Summary Table */}
              <section className="overflow-hidden rounded-xl border border-slate-800/80 bg-navy-900">
                <div className="border-b border-slate-800/80 px-5 py-4">
                  <h3 className="text-sm font-semibold text-slate-100">
                    Feature Schema, Missing Values & Numerical Summary
                  </h3>
                  <p className="text-xs text-slate-400">
                    Inferred column data types and summary metrics across{' '}
                    {formatNumber(detail.total_columns)} detected features.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 bg-navy-950/60 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <th className="px-4 py-3">#</th>
                        <th className="px-4 py-3">Column Name</th>
                        <th className="px-4 py-3">Inferred Type</th>
                        <th className="px-4 py-3">Missing</th>
                        <th className="px-4 py-3">Min</th>
                        <th className="px-4 py-3">Max</th>
                        <th className="px-4 py-3">Mean</th>
                        <th className="px-4 py-3">Std Dev</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {detail.column_names.map((col, idx) => {
                        const missingCount = detail.missing_values[col] ?? 0;
                        const colType = detail.column_types[col] ?? 'unknown';
                        const stats = detail.numeric_stats[col];
                        return (
                          <tr key={col} className="hover:bg-navy-850/60">
                            <td className="px-4 py-2.5 font-mono tabular-nums text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 font-mono font-medium text-slate-100">
                              {col}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5">
                              <span className="rounded border border-slate-700 bg-navy-950 px-2 py-0.5 text-[11px] text-sky-300">
                                {colType}
                              </span>
                            </td>
                            <td
                              className={`whitespace-nowrap px-4 py-2.5 tabular-nums ${
                                missingCount > 0 ? 'font-semibold text-amber-300' : 'text-slate-400'
                              }`}
                            >
                              {formatNumber(missingCount)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 font-mono tabular-nums text-slate-300">
                              {stats?.min ?? '—'}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 font-mono tabular-nums text-slate-300">
                              {stats?.max ?? '—'}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 font-mono tabular-nums text-slate-300">
                              {stats?.mean ?? '—'}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 font-mono tabular-nums text-slate-300">
                              {stats?.std ?? '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Inline quick preview teaser at bottom of overview */}
              {preview && (
                <DatasetPreviewTable
                  preview={preview}
                  isLoading={isPreviewLoading}
                  onPageChange={(nextPage) => loadPreview(nextPage)}
                />
              )}
            </div>
          )}
        </>
      ) : null}

      <ConfirmModal
        isOpen={showDeleteModal}
        title="Delete Dataset"
        message={`Are you sure you want to permanently delete "${detail?.original_filename}"? This action cannot be undone.`}
        isSubmitting={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteModal(false)}
      />
    </DashboardLayout>
  );
};
