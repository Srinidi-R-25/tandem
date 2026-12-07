export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exponent);
  return `${value >= 10 || exponent === 0 ? value.toFixed(0) : value.toFixed(2)} ${units[exponent]}`;
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-US').format(value);
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatActionLabel(action: string): string {
  const map: Record<string, string> = {
    USER_REGISTERED: 'Account Registered',
    USER_LOGIN: 'Session Login',
    USER_LOGOUT: 'Session Logout',
    DATASET_UPLOADED: 'Dataset Uploaded',
    DATASET_DOWNLOADED: 'Dataset Downloaded',
    DATASET_DELETED: 'Dataset Deleted',
  };
  return map[action] || action.replace(/_/g, ' ');
}
