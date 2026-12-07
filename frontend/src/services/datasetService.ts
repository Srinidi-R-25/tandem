import { api } from './api';
import {
  DatasetDetail,
  DatasetListResponse,
  DatasetPreviewResponse,
  DatasetUploadResponse,
} from '../types/dataset';
import { MessageResponse } from '../types/auth';

export interface ListDatasetsParams {
  search?: string;
  status?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  page_size?: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export const datasetService = {
  async uploadDataset(
    file: File,
    onProgress?: (percent: number) => void,
    signal?: AbortSignal,
  ): Promise<DatasetUploadResponse> {
    const formData = new FormData();
    formData.append('file', file);

    const { data } = await api.post<DatasetUploadResponse>('/datasets/upload', formData, {
      signal,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(Math.min(percent, 100));
        }
      },
    });
    return data;
  },

  async listDatasets(params: ListDatasetsParams = {}): Promise<DatasetListResponse> {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== ''),
    );
    const { data } = await api.get<DatasetListResponse>('/datasets', { params: cleanParams });
    return data;
  },

  async getDatasetDetails(datasetId: number): Promise<DatasetDetail> {
    const { data } = await api.get<DatasetDetail>(`/datasets/${datasetId}`);
    return data;
  },

  async getDatasetPreview(
    datasetId: number,
    page = 1,
    pageSize = 20,
  ): Promise<DatasetPreviewResponse> {
    const { data } = await api.get<DatasetPreviewResponse>(`/datasets/${datasetId}/preview`, {
      params: { page, page_size: pageSize },
    });
    return data;
  },

  async downloadDataset(datasetId: number, fallbackFilename: string): Promise<void> {
    const response = await api.get<Blob>(`/datasets/${datasetId}/download`, {
      responseType: 'blob',
    });

    const disposition = response.headers['content-disposition'] as string | undefined;
    let filename = fallbackFilename;
    if (disposition) {
      const match = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
      if (match?.[1]) {
        filename = decodeURIComponent(match[1]);
      }
    }

    const blobUrl = window.URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);
  },

  async deleteDataset(datasetId: number): Promise<MessageResponse> {
    const { data } = await api.delete<MessageResponse>(`/datasets/${datasetId}`);
    return data;
  },
};
