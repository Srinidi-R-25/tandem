import { DatasetSummary } from './dataset';

export interface DashboardSummary {
  total_datasets: number;
  total_records: number;
  total_storage_bytes: number;
  valid_datasets_count: number;
  warning_datasets_count: number;
  latest_dataset: DatasetSummary | null;
}

export interface ActivityLogItem {
  id: number;
  user_id: number;
  action: string;
  description: string;
  created_at: string;
}

export interface RecentActivityResponse {
  items: ActivityLogItem[];
  total: number;
  limit: number;
  offset: number;
}
