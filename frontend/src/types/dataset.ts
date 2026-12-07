export type ValidationStatus = 'valid' | 'warning' | 'failed';

export interface LabelCandidate {
  column_name: string;
  reason: string;
  sample_values: string[];
  distinct_sample_count: number;
  note: string;
}

export interface NumericColumnStats {
  count: number;
  missing_count: number;
  non_finite_count: number;
  min: number | null;
  max: number | null;
  mean: number | null;
  std: number | null;
}

export interface DatasetSummary {
  id: number;
  user_id: number;
  original_filename: string;
  file_size: number;
  total_records: number;
  total_columns: number;
  duplicate_count: number;
  total_missing_values: number;
  validation_status: ValidationStatus | string;
  validation_message: string;
  created_at: string;
  updated_at: string;
}

export interface DatasetDetail extends DatasetSummary {
  column_names: string[];
  missing_values: Record<string, number>;
  column_types: Record<string, string>;
  numeric_stats: Record<string, NumericColumnStats>;
  label_candidates: LabelCandidate[];
  inspection_notice: string;
}

export interface DatasetListResponse {
  items: DatasetSummary[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface DatasetPreviewResponse {
  dataset_id: number;
  original_filename: string;
  columns: string[];
  rows: Record<string, string>[];
  page: number;
  page_size: number;
  total_records: number;
  total_columns: number;
  total_pages: number;
  missing_values_summary: Record<string, number>;
  total_missing_values: number;
}

export interface DatasetUploadResponse {
  message: string;
  dataset: DatasetDetail;
}
