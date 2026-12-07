import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingSpinnerProps {
  label?: string;
  fullScreen?: boolean;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  label = 'Loading...',
  fullScreen = false,
}) => {
  const content = (
    <div className="flex flex-col items-center justify-center gap-3 py-8 text-slate-400">
      <Loader2 className="h-7 w-7 animate-spin text-sky-400" aria-hidden="true" />
      <span className="text-sm font-medium tracking-wide">{label}</span>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-navy-950">{content}</div>
    );
  }
  return content;
};
