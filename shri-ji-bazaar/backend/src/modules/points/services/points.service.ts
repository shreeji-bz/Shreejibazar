import { PointsRepository } from '../repositories/points.repository';
import { supabase } from '../../../config/database.config';

export class PointsService {
  constructor(private pointsRepo: PointsRepository) {}

  async getWallet(userId: string) {
    return this.pointsRepo.getWallet(userId);
  }

  async getTransactions(userId: string, options: any) {
    return this.pointsRepo.getTransactions(userId, options);
  }

  // Live point_transactions.type only allows 'credit' | 'debit'. Any legacy
  // type (referral/bonus/manual) is stored as a credit; the reason goes in description.
  async awardPoints(userId: string, amount: number, type: string, description: string, referenceId?: string) {
    const txType: 'credit' | 'debit' = type === 'debit' || amount < 0 ? 'debit' : 'credit';
    return this.pointsRepo.addPoints(userId, amount, txType, description, referenceId);
  }

  async deductPoints(userId: string, amount: number, description: string, referenceId?: string) {
    return this.pointsRepo.addPoints(userId, -amount, 'debit', description, referenceId);
  }

  async listAllWallets() {
    // Point balances in this app are used for referral rewards. Return only
    // real wallet values and enough user identity for admin reconciliation.
    const { data, error } = await supabase
      .from('point_wallets')
      .select('user_id, balance, users(name, mobile, referral_code)')
      .order('balance', { ascending: false });
    if (error) throw new Error(`Failed to load referral point balances: ${error.message}`);
    return (data || []).map((row: any) => ({
      user_id: row.user_id,
      userName: row.users?.name || 'User',
      userMobile: row.users?.mobile || '',
      referralCode: row.users?.referral_code || '',
      balance: row.balance ?? 0,
    }));
  }

  async adjustPoints(args: { userId: string; amount: number; direction?: 'credit' | 'debit'; reason?: string }) {
    const { userId, amount, reason } = args;
    const direction = args.direction === 'debit' ? 'debit' : 'credit';
    if (!userId) throw new Error('A user is required');
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) throw new Error('Points amount must be greater than zero');
    if (!reason?.trim()) throw new Error('A reason is required for admin point adjustments');
    const description = reason.trim();
    return direction === 'credit'
      ? this.awardPoints(userId, Number(amount), 'manual', description)
      : this.deductPoints(userId, Number(amount), description);
  }

  async getLeaderboard(limit = 100) {
    const { data } = await supabase
      .from('point_wallets')
      .select('user_id, balance')
      .order('balance', { ascending: false })
      .limit(limit);

    return (data || []).map((row: any) => ({
      userId: row.user_id,
      balance: row.balance,
    }));
  }
}
