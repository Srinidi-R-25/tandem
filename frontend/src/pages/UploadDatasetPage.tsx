import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  ShieldAlert,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { StatusBadge } from '../components/common/StatusBadge';
import { Toast } from '../components/common/Toast';
import { extractApiError } from '../services/api';
import { datasetService } from '../services/datasetService';
import { DatasetDetail } from '../types/dataset';
import { formatFileSize, formatNumber } from '../utils/formatters';

const MAX_MB = Number(import.meta.env.VITE_MAX_UPLOAD_SIZE_MB || 100);
const MAX_BYTES = MAX_MB * 1024 * 1024;

type UploadState = 'idle' | 'uploading' | 'success' | 'error' | 'cancelled';

export const UploadDatasetPage: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadState, setUploadState] = useState<UploadState>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [uploadedDataset, setUploadedDataset] = useState<DatasetDetail | null>(null);

  const selectFile = (file: File | undefined | null) => {
    if (!file) return;
    setUploadedDataset(null);
    setProgress(0);

    if (!file.name.toLowerCase().endsWith('.csv')) {
      setSelectedFile(file);
      setUploadState('error');
      setStatusMessage('Only CSV (.csv) files are accepted in Phase 1.');
      return;
    }

    if (file.size === 0) {
      setSelectedFile(file);
      setUploadState('error');
      setStatusMessage('The selected CSV file is empty (0 bytes).');
      return;
    }

    if (file.size > MAX_BYTES) {
      setSelectedFile(file);
      setUploadState('error');
      setStatusMessage(`File size exceeds the ${MAX_MB} MB upload limit.`);
      return;
    }

    setSelectedFile(file);
    setUploadState('idle');
    setStatusMessage(null);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (uploadState === 'uploading') return;
    const droppedFile = e.dataTransfer.files?.[0];
    selectFile(droppedFile);
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setUploadState('error');
      setStatusMessage('Please select a CSV file first.');
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setUploadState('uploading');
    setProgress(0);
    setStatusMessage('Uploading and running preliminary CSV inspection...');
    setUploadedDataset(null);

    try {
      const response = await datasetService.uploadDataset(
        selectedFile,
        (pct) => setProgress(pct),
        controller.signal,
      );
      setProgress(100);
      setUploadState('success');
      setStatusMessage(response.message);
      setUploadedDataset(response.dataset);
    } catch (err) {
      const message = extractApiError(err, 'Failed to upload dataset.');
      if (message.toLowerCase().includes('cancelled')) {
        setUploadState('cancelled');
      } else {
        setUploadState('error');
      }
      setStatusMessage(message);
    } finally {
      abortControllerRef.current = null;
    }
  };

  const handleCancelUpload = () => {
    abortControllerRef.current?.abort();
  };

  const handleReset = () => {
    setSelectedFile(null);
    setProgress(0);
    setUploadState('idle');
    setStatusMessage(null);
    setUploadedDataset(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <DashboardLayout
      title="Upload Network Dataset"
      subtitle="Module 02 · Secure CSV ingestion and preliminary structural inspection"
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Drag and Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
              isDragging
                ? 'border-sky-400 bg-sky-500/10'
                : 'border-slate-700 bg-navy-900 hover:border-slate-600'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              aria-label="Choose CSV dataset file"
              className="hidden"
              onChange={(e) => selectFile(e.target.files?.[0])}
            />

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-500/30 bg-sky-500/10 text-sky-400">
              <UploadCloud className="h-7 w-7" aria-hidden="true" />
            </div>

            <h2 className="mt-4 text-base font-semibold text-slate-100">
              Drag and drop your network traffic CSV file
            </h2>
            <p className="mt-1.5 text-xs text-slate-400">
              Supports CICIDS2017, UNSW-NB15, CSE-CIC-IDS2018, or custom CSV captures up to{' '}
              {MAX_MB} MB.
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={uploadState === 'uploading'}
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg border border-slate-700 bg-navy-850 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-navy-800 disabled:opacity-50"
              >
                Browse Files
              </button>
              {selectedFile && uploadState !== 'uploading' && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="rounded-lg px-3 py-2 text-xs font-medium text-slate-400 hover:text-slate-200"
                >
                  Clear Selection
                </button>
              )}
            </div>
          </div>

          {/* Selected File & Upload Progress Card */}
          {selectedFile && (
            <div className="rounded-xl border border-slate-800/80 bg-navy-900 p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-navy-950 text-sky-400">
                    <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-mono text-sm font-semibold text-slate-100">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-slate-400">
                      Size: {formatFileSize(selectedFile.size)} · Status:{' '}
                      <span className="capitalize text-slate-200">{uploadState}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {uploadState === 'uploading' ? (
                    <button
                      type="button"
                      onClick={handleCancelUpload}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
                    >
                      <XCircle className="h-4 w-4" />
                      Cancel Upload
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={uploadState === 'error' && !selectedFile.name.toLowerCase().endsWith('.csv')}
                      onClick={handleUpload}
                      className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <UploadCloud className="h-4 w-4" />
                      Upload & Validate
                    </button>
                  )}
                </div>
              </div>

              {(uploadState === 'uploading' || progress > 0) && (
                <div className="mt-4">
                  <div className="mb-1.5 flex justify-between text-xs text-slate-400">
                    <span>{uploadState === 'uploading' ? 'Transferring & inspecting...' : 'Complete'}</span>
                    <span className="tabular-nums">{progress}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-navy-950">
                    <div
                      className={`h-full transition-all duration-200 ${
                        uploadState === 'error'
                          ? 'bg-rose-500'
                          : uploadState === 'success'
                            ? 'bg-emerald-500'
                            : 'bg-sky-500'
                      }`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Status Notifications */}
          {statusMessage && uploadState === 'error' && (
            <Toast type="error" message={statusMessage} onDismiss={() => setStatusMessage(null)} />
          )}
          {statusMessage && uploadState === 'cancelled' && (
            <Toast type="error" message={statusMessage} onDismiss={() => setStatusMessage(null)} />
          )}
          {statusMessage && uploadState === 'success' && (
            <Toast type="success" message={statusMessage} onDismiss={() => setStatusMessage(null)} />
          )}

          {/* Preliminary Validation Summary */}
          {uploadedDataset && (
            <div className="rounded-xl border border-emerald-500/30 bg-navy-900 p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                  <h3 className="text-base font-semibold text-slate-100">
                    Preliminary Inspection Complete
                  </h3>
                </div>
                <StatusBadge status={uploadedDataset.validation_status} />
              </div>

              <p className="mt-2 text-xs text-slate-300">{uploadedDataset.validation_message}</p>

              <div className="mt-5 grid grid-cols-2 gap-4 rounded-xl border border-slate-800 bg-navy-950/60 p-4 sm:grid-cols-4">
                <div>
                  <span className="text-[11px] text-slate-400">Records</span>
                  <p className="mt-0.5 text-base font-bold tabular-nums text-slate-100">
                    {formatNumber(uploadedDataset.total_records)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400">Columns</span>
                  <p className="mt-0.5 text-base font-bold tabular-nums text-slate-100">
                    {formatNumber(uploadedDataset.total_columns)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400">Missing Cells</span>
                  <p className="mt-0.5 text-base font-bold tabular-nums text-slate-100">
                    {formatNumber(uploadedDataset.total_missing_values)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400">Duplicate Rows</span>
                  <p className="mt-0.5 text-base font-bold tabular-nums text-slate-100">
                    {formatNumber(uploadedDataset.duplicate_count)}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  to={`/datasets/${uploadedDataset.id}`}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-500"
                >
                  Open Dataset Details
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  to={`/datasets/${uploadedDataset.id}?tab=preview`}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-navy-850 px-4 py-2 text-xs font-medium text-slate-200 transition hover:bg-navy-800"
                >
                  Preview First 20 Records
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Security & Validation Checklist Sidebar */}
        <aside className="space-y-4 rounded-xl border border-slate-800/80 bg-navy-900 p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <ShieldAlert className="h-4 w-4 text-sky-400" aria-hidden="true" />
            Validation & Security Rules
          </div>
          <ul className="space-y-2.5 text-xs leading-relaxed text-slate-300">
            <li className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
              Only readable text CSV files (UTF-8 / Windows-1252) up to {MAX_MB} MB are permitted.
            </li>
            <li className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
              Binary signatures, empty files, missing headers, duplicate columns, and malformed rows
              are rejected automatically.
            </li>
            <li className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
              Original CSV content is preserved unmodified under a server-generated UUID filename.
            </li>
            <li className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
              Schema-agnostic inspection adapts dynamically to CICIDS2017, UNSW-NB15, and
              CSE-CIC-IDS2018 columns.
            </li>
          </ul>
        </aside>
      </div>
    </DashboardLayout>
  );
};
