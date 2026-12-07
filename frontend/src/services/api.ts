import axios, { AxiosError } from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    Accept: 'application/json',
  },
});

interface ApiErrorBody {
  detail?: string;
  errors?: Array<{ field: string; message: string }>;
}

export function extractApiError(error: unknown, fallback = 'An unexpected error occurred.'): string {
  if (axios.isCancel(error)) {
    return 'Upload cancelled by user.';
  }
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<ApiErrorBody>;
    const detail = axiosErr.response?.data?.detail;
    if (typeof detail === 'string' && detail.trim()) {
      return detail;
    }
    if (axiosErr.response?.status === 413) {
      return 'The selected file exceeds the maximum allowed upload size.';
    }
    if (axiosErr.message) {
      return axiosErr.message;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
