import { ReferralsRepository } from '../repositories/referrals.repository';
import { supabase } from '../../../config/database.config';
import { getSettingsMap } from '../../../common/utils/settings.util';

export class ReferralsService {
  constructor(private referralsRepo: ReferralsRepository) {}

  async getStats(userId: string) {
    return this.referralsRepo.getStats(userId);
  }

  async getList(userId: string) {
    return this.referralsRepo.getList(userId);
  }

  async getAllReferrals(page: number, limit: number) {
    return this.referralsRepo.getAllReferrals(page, limit);
  }

  async applyReferral(userId: string, referralCode: string) {
    const code = referralCode?.trim().toUpperCase();
    if (!userId || !code) throw new Error('A referral code is required');

    const { data: referrer } = await supabase
      .from('users')
      .select('id')
      .eq('referral_code', code)
      .maybeSingle();
    if (!referrer) throw new Error('Invalid referral code');
    if (referrer.id === userId) throw new Error('You cannot use your own referral code');

    // Registration records referred_by before this endpoint is called. Only
    // that signed-in account may redeem the code attached at registration.
    const { data: referredUser } = await supabase
      .from('users')
      .select('id, referred_by')
      .eq('id', userId)
      .maybeSingle();
    if (!referredUser || referredUser.referred_by !== referrer.id) {
      throw new Error('This referral code was not used when the account was registered');
    }

    const settings = await getSettingsMap();
    const reward = parseInt(settings.referral_bonus_points || settings.referral_reward || '0', 10) || 0;
    const { data, error } = await supabase.rpc('apply_referral_reward', {
      p_referrer_id: referrer.id,
      p_referred_user_id: userId,
      p_referral_code: code,
      p_reward_points: Math.max(0, reward),
    });
    if (error) throw new Error(`Failed to apply referral: ${error.message}`);

    const result = (Array.isArray(data) ? data[0] : data) as {
      applied?: boolean;
      rewardPoints?: number;
    } | null;

    return {
      message: result?.applied ? 'Referral applied' : 'Referral already applied',
      rewardPoints: Number(result?.rewardPoints ?? reward),
    };
  }
}
