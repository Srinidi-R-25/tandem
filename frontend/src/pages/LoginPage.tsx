import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, LogIn, Shield, Terminal } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../services/api';
import { Toast } from '../components/common/Toast';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const registrationBanner = (location.state as { registeredMessage?: string } | null)?.registeredMessage;

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!identifier.trim() || !password) {
      setError('Please enter both your email/username and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await login({
        identifier: identifier.trim(),
        password,
        remember_me: rememberMe,
      });
      const redirectTo =
        (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/dashboard';
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Unable to sign in. Please verify your credentials.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-navy-950 lg:flex-row">
      {/* Left branding panel */}
      <div className="relative flex flex-col justify-between border-b border-slate-800/80 bg-navy-900 p-8 lg:w-5/12 lg:border-b-0 lg:border-r lg:p-12">
        <div>
          <div className="inline-flex items-center gap-3 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2">
            <Shield className="h-5 w-5 text-sky-400" aria-hidden="true" />
            <span className="text-sm font-bold tracking-widest text-sky-300">TANDEM</span>
          </div>

          <h1 className="mt-8 text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
            Temporal Analysis of Network Data for Early Malicious Activity Prediction
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
            Securely ingest, validate, and inspect network traffic CSV captures (CICIDS2017,
            UNSW-NB15, CSE-CIC-IDS2018) with strict user-scoped dataset isolation.
          </p>
        </div>

        <div className="mt-8 hidden space-y-3 rounded-xl border border-slate-800 bg-navy-950/70 p-5 lg:block">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-400">
            <Terminal className="h-4 w-4" aria-hidden="true" />
            Phase 1 Capabilities
          </div>
          <ul className="space-y-2 text-xs text-slate-300">
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
              Module 01: HttpOnly JWT Authentication & Session Auditing
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
              Module 02: Schema-Agnostic Network CSV Validation & Inspection
            </li>
          </ul>
        </div>
      </div>

      {/* Right login form */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-800/80 bg-navy-900 p-7 shadow-2xl sm:p-8">
          <div className="mb-6">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-sky-400">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Analyst Sign In
            </div>
            <h2 className="mt-1.5 text-xl font-semibold text-slate-100">Access TANDEM Console</h2>
            <p className="mt-1 text-sm text-slate-400">
              Sign in with your registered username or email address.
            </p>
          </div>

          <div className="space-y-4">
            {registrationBanner && !error && (
              <Toast type="success" message={registrationBanner} onDismiss={() => {}} />
            )}
            {error && <Toast type="error" message={error} onDismiss={() => setError(null)} />}
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
            <div>
              <label htmlFor="identifier" className="block text-xs font-medium text-slate-300">
                Email or Username
              </label>
              <input
                id="identifier"
                name="identifier"
                type="text"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="analyst@example.com or analyst_01"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-navy-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-slate-300">
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-slate-700 bg-navy-950 py-2.5 pl-3.5 pr-10 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-200"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-700 bg-navy-950 text-sky-500 focus:ring-sky-500"
                />
                <span>Keep session active for 7 days</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              {isSubmitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-400">
            New to TANDEM?{' '}
            <Link to="/register" className="font-semibold text-sky-400 hover:text-sky-300">
              Create an analyst account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
