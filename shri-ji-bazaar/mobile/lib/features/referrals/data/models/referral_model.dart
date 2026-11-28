import '../../domain/entities/referral_entity.dart';

int _toInt(dynamic value) => value is num ? value.toInt() : int.tryParse(value?.toString() ?? '') ?? 0;

class ReferralModel extends ReferralEntity {
  ReferralModel({
    required super.id,
    required super.referrerId,
    required super.referrerName,
    required super.referredUserId,
    required super.referredUserName,
    required super.points,
    required super.status,
    required super.createdAt,
  });

  factory ReferralModel.fromJson(Map<String, dynamic> json) {
    final createdAt = json['createdAt'] ?? json['created_at'];
    return ReferralModel(
      id: json['id'] as String,
      referrerId: (json['referrerId'] ?? json['referrer_id'] ?? '').toString(),
      referrerName: (json['referrerName'] ?? json['referrer_name'] ?? '').toString(),
      referredUserId: (json['referredUserId'] ?? json['referred_user_id'] ?? json['referredId'] ?? '').toString(),
      referredUserName: (json['referredUserName'] ?? json['referred_user_name'] ?? json['referredName'] ?? 'Unknown').toString(),
      points: _toInt(json['points'] ?? json['rewardPoints'] ?? json['reward_points']),
      status: json['status'] as String,
      createdAt: DateTime.tryParse(createdAt?.toString() ?? '') ?? DateTime.now(),
    );
  }
}

class ReferralStatsModel extends ReferralStatsEntity {
  ReferralStatsModel({
    required super.totalReferrals,
    required super.completedReferrals,
    required super.totalPointsEarned,
    required super.referrals,
  });

  factory ReferralStatsModel.fromJson(Map<String, dynamic> json) {
    final referralsList = json['referrals'] as List<dynamic>? ?? [];
    return ReferralStatsModel(
      totalReferrals: _toInt(json['totalReferrals'] ?? json['total_referrals']),
      completedReferrals: _toInt(json['completedReferrals'] ?? json['completed_referrals']),
      totalPointsEarned: _toInt(json['totalPointsEarned'] ?? json['total_points_earned']),
      referrals: referralsList.map((r) => ReferralModel.fromJson(r)).toList(),
    );
  }
}
