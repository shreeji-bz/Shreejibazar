export interface Wager {
  id: string;
  userId: string;
  userName: string;
  userMobile: string;
  gameId: string;
  gameName: string;
  gameType?: string;
  roundId: string;
  roundNumber: number;
  roundStartTime?: string;
  roundEndTime?: string;
  playType: 'single' | 'jodi' | 'panel' | 'double' | 'crossing' | 'palti' | string;
  selection: string;
  palti?: boolean;
  stake: number;
  potentialPayout: number;
  status: 'pending' | 'active' | 'won' | 'lost' | 'void';
  resultStatus?: string;
  resultText?: string | null;
  pointsWon?: number;
  pointsRefunded?: number;
  settledAt?: string;
  createdAt: string;
}

export interface WagerFilters {
  gameId?: string;
  status?: string;
  playType?: string;
  resultStatus?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page: number;
  limit: number;
}

export interface PaginatedWagersResponse {
  data: Wager[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface VoidWagerRequest {
  reason: string;
}

export interface WagerDetail extends Wager {
  pointsDeducted: number;
  pointsRefunded: number;
  pointsPaidOut: number;
  adminNote?: string;
}
