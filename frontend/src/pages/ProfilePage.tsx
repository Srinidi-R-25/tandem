import React, { useEffect, useState } from 'react';
import { Calendar, Mail, ShieldCheck, User, UserCircle } from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { Toast } from '../components/common/Toast';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../services/api';
import { dashboardService } from '../services/dashboardService';
import { DashboardSummary } from '../types/dashboard';
import { formatDateTime, formatFileSize, formatNumber } from '../utils/formatters';

export const ProfilePage: React.FC = () => {
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    dashboardService
      .getSummary()
      .then(setSummary)
      .catch((err) => setError(extractApiError(err, 'Unable to load account summary.')));
  }, []);

  return (
    <DashboardLayout
      title="Analyst Profile"
      subtitle="Authenticated account details and dataset workspace summary"
    >
      {error && <Toast type="error" message={error} onDismiss={() => setError(null)} />}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-800/80 bg-navy-900 p-6 lg:col-span-2">
          <div className="flex items-center gap-4 border-b border-slate-800/80 pb-5">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-500/30 bg-sky-500/10 text-lg font-bold uppercase text-sky-300">
              {user?.full_name?.slice(0, 2) || 'AN'}
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-100">{user?.full_name}</h2>
              <p className="text-sm text-slate-400">@{user?.username}</p>
            </div>
          </div>

          <dl className="mt-6 grid gap-5 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-800 bg-navy-950/60 p-4">
              <dt className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <User className="h-3.5 w-3.5 text-sky-400" />
                Full Name
              </dt>
              <dd className="mt-1.5 text-sm font-semibold text-slate-100">{user?.full_name}</dd>
            </div>

            <div className="rounded-lg border border-slate-800 bg-navy-950/60 p-4">
              <dt className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <UserCircle className="h-3.5 w-3.5 text-sky-400" />
                Username
              </dt>
              <dd className="mt-1.5 font-mono text-sm font-semibold text-slate-100">
                {user?.username}
              </dd>
            </div>

            <div className="rounded-lg border border-slate-800 bg-navy-950/60 p-4">
              <dt className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <Mail className="h-3.5 w-3.5 text-sky-400" />
                Email Address
              </dt>
              <dd className="mt-1.5 text-sm font-semibold text-slate-100">{user?.email}</dd>
            </div>

            <div className="rounded-lg border border-slate-800 bg-navy-950/60 p-4">
              <dt className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                Account Status
              </dt>
              <dd className="mt-1.5 text-sm font-semibold text-emerald-300">
                {user?.is_active ? 'Active & Verified' : 'Inactive'}
              </dd>
            </div>

            <div className="rounded-lg border border-slate-800 bg-navy-950/60 p-4 sm:col-span-2">
              <dt className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <Calendar className="h-3.5 w-3.5 text-sky-400" />
                Account Created
              </dt>
              <dd className="mt-1.5 text-sm font-semibold text-slate-100">
                {user?.created_at ? formatDateTime(user.created_at) : '—'}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-slate-800/80 bg-navy-900 p-6">
          <h3 className="text-sm font-semibold text-slate-100">Workspace Ownership Summary</h3>
          <p className="mt-1 text-xs text-slate-400">
            All datasets uploaded by you are isolated strictly to your account.
          </p>

          <div className="mt-5 space-y-4">
            <div className="rounded-lg border border-slate-800 bg-navy-950/60 p-4">
              <span className="text-xs text-slate-400">Owned Datasets</span>
              <p className="mt-1 text-xl font-bold tabular-nums text-slate-100">
                {formatNumber(summary?.total_datasets ?? 0)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-navy-950/60 p-4">
              <span className="text-xs text-slate-400">Total Records Inspected</span>
              <p className="mt-1 text-xl font-bold tabular-nums text-slate-100">
                {formatNumber(summary?.total_records ?? 0)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-navy-950/60 p-4">
              <span className="text-xs text-slate-400">Storage Utilized</span>
              <p className="mt-1 text-xl font-bold tabular-nums text-slate-100">
                {formatFileSize(summary?.total_storage_bytes ?? 0)}
              </p>
            </div>
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
};
