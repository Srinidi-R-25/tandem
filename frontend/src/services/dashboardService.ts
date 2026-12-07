import { api } from './api';
import { DashboardSummary, RecentActivityResponse } from '../types/dashboard';

export const dashboardService = {
  async getSummary(): Promise<DashboardSummary> {
    const { data } = await api.get<DashboardSummary>('/dashboard/summary');
    return data;
  },

  async getRecentActivity(limit = 10, offset = 0): Promise<RecentActivityResponse> {
    const { data } = await api.get<RecentActivityResponse>('/dashboard/recent-activity', {
      params: { limit, offset },
    });
    return data;
  },
};
