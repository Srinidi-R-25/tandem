import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Clock,
  Database,
  FileSpreadsheet,
  HardDrive,
  Info,
  Shield,
  UploadCloud,
  UserCheck,
} from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { StatusBadge } from '../components/common/StatusBadge';
import { Toast } from '../components/common/Toast';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../services/api';
import { dashboardService } from '../services/dashboardService';
import { ActivityLogItem, DashboardSummary } from '../types/dashboard';
import { formatActionLabel, formatDateTime, formatFileSize, formatNumber } from '../utils/formatters';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [activities, setActivities] = useState<ActivityLogItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadDashboard = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const [summaryData, activityData] = await Promise.all([
          dashboardService.getSummary(),
          dashboardService.getRecentActivity(8, 0),
        ]);
        if (active) {
          setSummary(summaryData);
          setActivities(activityData.items);
        }
      } catch (err) {
        if (active) {
          setError(extractApiError(err, 'Failed to load dashboard data.'));
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };
    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  return (
    <DashboardLayout
      title="Analyst Dashboard"
      subtitle="TANDEM · Temporal Analysis of Network Data for Early Malicious Activity Prediction"
    >
      {/* Welcome Banner */}
      <section className="rounded-xl border border-slate-800/80 bg-navy-900 p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/20 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              Phase 1 Active · Modules 01 & 02
            </div>
            <h2 className="mt-3 text-xl font-bold text-slate-100 sm:text-2xl">
              Welcome back, {user?.full_name}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Manage authenticated network traffic captures and review preliminary CSV inspection
              reports.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/datasets/upload"
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-500"
            >
              <UploadCloud className="h-4 w-4" aria-hidden="true" />
              Upload Dataset
            </Link>
            <Link
              to="/datasets"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-navy-850 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-navy-800"
            >
              <Database className="h-4 w-4" aria-hidden="true" />
              Dataset Library
            </Link>
          </div>
        </div>
      </section>

      {error && <Toast type="error" message={error} onDismiss={() => setError(null)} />}

      {isLoading ? (
        <LoadingSpinner label="Loading workspace metrics..." />
      ) : (
        <>
          {/* Real Database-Backed Metrics */}
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-800/80 bg-navy-900 p-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                <span>Uploaded Datasets</span>
                <Database className="h-4 w-4 text-sky-400" aria-hidden="true" />
              </div>
              <p className="mt-3 text-2xl font-bold tabular-nums text-slate-100">
                {formatNumber(summary?.total_datasets ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {formatNumber(summary?.valid_datasets_count ?? 0)} valid ·{' '}
                {formatNumber(summary?.warning_datasets_count ?? 0)} needs review
              </p>
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-navy-900 p-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                <span>Total Traffic Records</span>
                <FileSpreadsheet className="h-4 w-4 text-sky-400" aria-hidden="true" />
              </div>
              <p className="mt-3 text-2xl font-bold tabular-nums text-slate-100">
                {formatNumber(summary?.total_records ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-400">Across all owned CSV captures</p>
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-navy-900 p-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                <span>Stored Volume</span>
                <HardDrive className="h-4 w-4 text-sky-400" aria-hidden="true" />
              </div>
              <p className="mt-3 text-2xl font-bold tabular-nums text-slate-100">
                {formatFileSize(summary?.total_storage_bytes ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-400">Original files preserved unmodified</p>
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-navy-900 p-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                <span>Account Status</span>
                <UserCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              </div>
              <p className="mt-3 text-lg font-bold text-slate-100">@{user?.username}</p>
              <p className="mt-1 truncate text-xs text-slate-400">{user?.email}</p>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Latest Dataset + Profile Info */}
            <div className="space-y-6 lg:col-span-2">
              <section className="rounded-xl border border-slate-800/80 bg-navy-900 p-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-100">Latest Uploaded Dataset</h3>
                  {summary?.latest_dataset && (
                    <Link
                      to={`/datasets/${summary.latest_dataset.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300"
                    >
                      Inspect Details
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>

                {summary?.latest_dataset ? (
                  <div className="mt-4 rounded-xl border border-slate-800 bg-navy-950/60 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-sm font-semibold text-slate-100">
                          {summary.latest_dataset.original_filename}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          Uploaded {formatDateTime(summary.latest_dataset.created_at)}
                        </p>
                      </div>
                      <StatusBadge status={summary.latest_dataset.validation_status} />
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-4 border-t border-slate-800/80 pt-4 sm:grid-cols-4">
                      <div>
                        <span className="text-[11px] text-slate-400">File Size</span>
                        <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-200">
                          {formatFileSize(summary.latest_dataset.file_size)}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400">Records</span>
                        <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-200">
                          {formatNumber(summary.latest_dataset.total_records)}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400">Features</span>
                        <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-200">
                          {formatNumber(summary.latest_dataset.total_columns)}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400">Duplicates</span>
                        <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-200">
                          {formatNumber(summary.latest_dataset.duplicate_count)}
                        </p>
                      </div>
                    </div>

                    <p className="mt-3 text-xs text-slate-400">
                      {summary.latest_dataset.validation_message}
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 rounded-xl border border-dashed border-slate-800 bg-navy-950/40 p-8 text-center">
                    <UploadCloud className="mx-auto h-8 w-8 text-slate-500" aria-hidden="true" />
                    <p className="mt-3 text-sm font-medium text-slate-200">
                      No network datasets uploaded yet
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Upload a CSV capture (such as CICIDS2017 or UNSW-NB15) to run preliminary
                      validation.
                    </p>
                    <Link
                      to="/datasets/upload"
                      className="mt-4 inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-500"
                    >
                      Upload First Dataset
                    </Link>
                  </div>
                )}
              </section>

              {/* Phase 1 Scope Notice */}
              <section className="flex items-start gap-3 rounded-xl border border-sky-500/20 bg-sky-500/5 p-5">
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-sky-400" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    Phase 1 Scope: Authentication & Dataset Management
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    TANDEM currently operates Modules 01 and 02. Preprocessing (Module 03), feature
                    extraction (Module 04), ML attack detection/classification (Modules 05–07), and
                    temporal forecasting (Module 08) are intentionally not enabled yet and will build
                    on these validated datasets in subsequent phases.
                  </p>
                </div>
              </section>
            </div>

            {/* Recent Activity Log */}
            <section className="rounded-xl border border-slate-800/80 bg-navy-900 p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-100">Recent Activity</h3>
                <Activity className="h-4 w-4 text-sky-400" aria-hidden="true" />
              </div>

              {activities.length === 0 ? (
                <p className="mt-4 text-xs text-slate-400">No recent activity recorded.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {activities.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-lg border border-slate-800/80 bg-navy-950/60 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-sky-300">
                          {formatActionLabel(item.action)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {formatDateTime(item.created_at)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-300">{item.description}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </DashboardLayout>
  );
};
