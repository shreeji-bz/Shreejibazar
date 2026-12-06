import { get, post } from './api';
import type { PaginatedWagersResponse, WagerFilters, WagerDetail } from '../types/wager.types';

export const wagerService = {
  async getWagers(filters: Partial<WagerFilters>): Promise<PaginatedWagersResponse> {
    const params: Record<string, string> = {};
    if (filters.gameId) params.gameId = filters.gameId;
    if (filters.status) params.status = filters.status;
    if (filters.playType) params.playType = filters.playType;
    if (filters.resultStatus) params.resultStatus = filters.resultStatus;
    if (filters.dateFrom) params.dateFrom = filters.dateFrom;
    if (filters.dateTo) params.dateTo = filters.dateTo;
    if (filters.search) params.search = filters.search;
    if (filters.page) params.page = String(filters.page);
    if (filters.limit) params.limit = String(filters.limit);
    const response = await get<any>('/v1/admin/wagers', params);
    const meta = response?.meta ?? {};
    return {
      data: Array.isArray(response?.data) ? response.data : [],
      total: Number(meta.total ?? response?.total) || 0,
      page: Number(meta.page ?? response?.page ?? filters.page) || 1,
      limit: Number(meta.limit ?? response?.limit ?? filters.limit) || 20,
      totalPages: Number(meta.totalPages ?? response?.totalPages) || 0,
    };
  },

  async getWagerById(id: string): Promise<WagerDetail> {
    const response = await get<any>(`/v1/admin/wagers/${id}`);
    return response?.data ?? response;
  },

  async voidWager(id: string, reason: string): Promise<WagerDetail> {
    await post(`/v1/admin/wagers/${id}/void`, { reason });
    // Void returns the bare wager record; reload the joined admin detail so
    // user, game, and round fields remain populated after the update.
    return wagerService.getWagerById(id);
  },
};
