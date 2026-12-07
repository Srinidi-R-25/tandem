import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  Cpu,
  Database,
  FileBarChart,
  FolderKanban,
  LayoutDashboard,
  Lock,
  LogOut,
  Shield,
  SlidersHorizontal,
  UploadCloud,
  UserCircle,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
    isActive
      ? 'border border-sky-500/30 bg-sky-500/10 text-sky-300'
      : 'border border-transparent text-slate-300 hover:bg-navy-800/80 hover:text-slate-100'
  }`;

const futureModules = [
  { label: '03 · Data Preprocessing', icon: SlidersHorizontal },
  { label: '04 · Feature Extraction', icon: Activity },
  { label: '05–08 · ML & Forecasting', icon: Cpu },
  { label: '09–10 · Alerts & Reports', icon: FileBarChart },
];

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-800/80 bg-navy-900 transition-transform duration-200 lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-500/40 bg-sky-500/10 text-sky-400">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-wider text-slate-100">TANDEM</div>
              <div className="text-[11px] font-medium text-slate-400">Phase 1 · Modules 01–02</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-navy-800 hover:text-slate-200 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-4 py-5" aria-label="Main navigation">
          <div>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Overview
            </p>
            <NavLink to="/dashboard" className={navLinkClass} onClick={onClose}>
              <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Dashboard</span>
            </NavLink>
          </div>

          <div>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Dataset Management
            </p>
            <div className="space-y-1">
              <NavLink to="/datasets/upload" className={navLinkClass} onClick={onClose}>
                <UploadCloud className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Upload Dataset</span>
              </NavLink>
              <NavLink to="/datasets" end className={navLinkClass} onClick={onClose}>
                <Database className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Dataset Library</span>
              </NavLink>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between px-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Future Modules
              </p>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                Roadmap
              </span>
            </div>
            <div className="space-y-1">
              {futureModules.map((mod) => {
                const Icon = mod.icon;
                return (
                  <div
                    key={mod.label}
                    aria-disabled="true"
                    title="Scheduled for upcoming TANDEM development phases"
                    className="flex cursor-not-allowed items-center justify-between rounded-lg px-3 py-2 text-xs text-slate-500"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="h-3.5 w-3.5 shrink-0 text-slate-600" aria-hidden="true" />
                      <span className="truncate">{mod.label}</span>
                    </span>
                    <span className="ml-2 inline-flex shrink-0 items-center gap-1 rounded border border-slate-800 bg-navy-950 px-1.5 py-0.5 text-[10px] text-slate-500">
                      <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                      Soon
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Account
            </p>
            <div className="space-y-1">
              <NavLink to="/profile" className={navLinkClass} onClick={onClose}>
                <UserCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Profile</span>
              </NavLink>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-lg border border-transparent px-3 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:border-rose-500/20 hover:bg-rose-500/10 hover:text-rose-300"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </nav>

        <div className="border-t border-slate-800/80 p-4">
          <div className="flex items-center gap-3 rounded-lg border border-slate-800 bg-navy-950/70 px-3 py-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-xs font-bold uppercase text-sky-300">
              {user?.full_name?.slice(0, 2) || 'AN'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-200">{user?.full_name}</p>
              <p className="truncate text-[11px] text-slate-400">@{user?.username}</p>
            </div>
            <FolderKanban className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
          </div>
        </div>
      </aside>
    </>
  );
};
