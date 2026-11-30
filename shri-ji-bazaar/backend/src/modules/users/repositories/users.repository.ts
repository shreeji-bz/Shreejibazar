/**
 * Shri Ji Bazaar - Users Repository (Supabase)
 */

import { supabase } from '../../../config/database.config';

export class UsersRepository {
  async findById(id: string): Promise<any | null> {
    const { data, error } = await supabase
      .from('users')
      .select('id, name, mobile, email, avatar, referral_code, referred_by, status, last_login, created_at, updated_at, password_hash')
      .eq('id', id)
      .single();

    if (error) {
      console.error(`UsersRepository.findById error for id=${id}:`, JSON.stringify(error));
      return null;
    }
    return data || null;
  }

  async findAll(options: any = {}): Promise<{ data: any[]; meta: any }> {
    let query = supabase.from('users').select('*', { count: 'exact' });

    if (options.search) {
      query = query.or(`name.ilike.%${options.search}%,mobile.ilike.%${options.search}%`);
    }
    if (options.status) query = query.eq('status', options.status);

    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, options.limit || 20);
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const { data, count } = await query.order('created_at', { ascending: false }).range(from, to);
    const userIds = (data || []).map((row) => row.id);
    const [{ data: wallets, error: walletError }, { data: earnings, error: earningsError }] = userIds.length
      ? await Promise.all([
          supabase.from('point_wallets').select('user_id,balance,pending_withdrawal').in('user_id', userIds),
          supabase.from('point_transactions').select('user_id,amount,reference_type').eq('type', 'credit').in('user_id', userIds),
        ])
      : [{ data: [], error: null }, { data: [], error: null }];
    if (walletError) throw new Error(`Failed to load user wallet balances: ${walletError.message}`);
    if (earningsError) throw new Error(`Failed to load user earnings: ${earningsError.message}`);
    const walletByUser = new Map((wallets || []).map((wallet) => [wallet.user_id, wallet]));
    const earnedByUser = new Map<string, number>();
    for (const transaction of earnings || []) {
      if (transaction.reference_type === 'wager_win') {
        earnedByUser.set(transaction.user_id, (earnedByUser.get(transaction.user_id) || 0) + Math.max(0, Number(transaction.amount) || 0));
      }
    }
    const mapped = (data || []).map((row) => ({
      id: row.id,
      name: row.name,
      mobile: row.mobile,
      email: row.email,
      avatar: row.avatar,
      referralCode: row.referral_code,
      referredBy: row.referred_by,
      status: row.status,
      walletBalance: Number(walletByUser.get(row.id)?.balance || 0),
      pendingWithdrawal: Number(walletByUser.get(row.id)?.pending_withdrawal || 0),
      earnedBalance: earnedByUser.get(row.id) || 0,
      lastLogin: row.last_login ? new Date(row.last_login).toISOString() : null,
      createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    }));
    return { data: mapped, meta: { total: count || 0, page, limit } };
  }

  async update(id: string, data: any): Promise<any> {
    const updateData: any = {};
    if (data.name) updateData.name = data.name;
    if (data.email) updateData.email = data.email;
    if (data.avatar) updateData.avatar = data.avatar;
    updateData.updated_at = new Date().toISOString();

    const { data: record, error } = await supabase.from('users').update(updateData).eq('id', id).select().single();
    if (error) throw new Error(`Failed to update user: ${error.message}`);
    if (!record) throw new Error('User not found');
    return record;
  }

  async updateStatus(id: string, status: string): Promise<void> {
    const { data, error } = await supabase.from('users')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id).select('id').maybeSingle();
    if (error) throw new Error(`Failed to update user status: ${error.message}`);
    if (!data) throw new Error('User not found');
  }

  async updatePassword(id: string, passwordHash: string): Promise<void> {
    const { data, error } = await supabase.from('users')
      .update({ password_hash: passwordHash, updated_at: new Date().toISOString() })
      .eq('id', id).select('id').maybeSingle();
    if (error) throw new Error(`Failed to update password: ${error.message}`);
    if (!data) throw new Error('User not found');
  }
}
