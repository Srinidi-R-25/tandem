import React from 'react';
import { Menu, ShieldCheck } from 'lucide-react';

interface TopBarProps {
  title: string;
  subtitle?: string;
  onOpenMenu: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ title, subtitle, onOpenMenu }) => {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-800/80 bg-navy-900/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMenu}
          className="rounded-lg border border-slate-800 bg-navy-850 p-2 text-slate-300 hover:bg-navy-800 hover:text-white lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-base font-semibold text-slate-100 sm:text-lg">{title}</h1>
          {subtitle && <p className="hidden text-xs text-slate-400 sm:block">{subtitle}</p>}
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-full border border-sky-500/20 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Authenticated Session</span>
        <span className="sm:hidden">Secure</span>
      </div>
    </header>
  );
};
