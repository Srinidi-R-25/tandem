import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const NotFoundPage: React.FC = () => {
  const { isAuthenticated } = useAuth();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-navy-950 px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-sky-500/30 bg-sky-500/10 text-sky-400">
        <ShieldAlert className="h-8 w-8" aria-hidden="true" />
      </div>
      <p className="mt-6 text-xs font-bold uppercase tracking-widest text-sky-400">Error 404</p>
      <h1 className="mt-2 text-2xl font-bold text-slate-100 sm:text-3xl">Page Not Found</h1>
      <p className="mt-2 max-w-md text-sm text-slate-400">
        The requested TANDEM console route does not exist or has not been enabled in Phase 1.
      </p>
      <Link
        to={isAuthenticated ? '/dashboard' : '/login'}
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-500"
      >
        <ArrowLeft className="h-4 w-4" />
        {isAuthenticated ? 'Return to Dashboard' : 'Return to Login'}
      </Link>
    </div>
  );
};
