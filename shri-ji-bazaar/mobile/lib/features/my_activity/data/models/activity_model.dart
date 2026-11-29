import '../../domain/entities/activity_entity.dart';

class ActivityModel extends ActivityEntity {
  ActivityModel({
    required super.id,
    required super.userId,
    required super.activityType,
    required super.description,
    required super.pointsChange,
    super.metadata,
    super.gameName,
    super.roundNumber,
    super.playType,
    super.selection,
    super.status,
    super.stake,
    super.potentialPayout,
    super.palti,
    required super.createdAt,
  });

  factory ActivityModel.fromJson(Map<String, dynamic> json) {
    final game = json['games'] as Map<String, dynamic>?;
    final round = json['rounds'] as Map<String, dynamic>?;
    final stake = ((json['pointsStaked'] ?? json['points_staked'] ?? json['stake']) as num?)?.toInt();
    final playType = (json['playType'] ?? json['play_type'] ?? json['activityType'] ?? json['activity_type'])?.toString() ?? 'play';
    final selection = (json['selection'] ?? json['description'])?.toString() ?? '';
    return ActivityModel(
      id: json['id']?.toString() ?? '',
      userId: (json['userId'] ?? json['user_id'])?.toString() ?? '',
      activityType: playType,
      description: (json['description'] ?? '$playType · $selection').toString(),
      pointsChange: ((json['pointsChange'] ?? json['points_change']) as num?)?.toInt() ?? -(stake ?? 0),
      metadata: json['metadata'] as Map<String, dynamic>? ?? {},
      gameName: (json['gameName'] ?? game?['name'])?.toString(),
      roundNumber: (json['roundNumber'] ?? round?['round_number'])?.toString(),
      playType: playType,
      selection: selection,
      status: json['status']?.toString(),
      stake: stake,
      potentialPayout: ((json['potentialPayout'] ?? json['potential_payout']) as num?)?.toInt(),
      palti: json['palti'] == true,
      createdAt: DateTime.tryParse((json['createdAt'] ?? json['created_at'] ?? '').toString()) ?? DateTime.now(),
    );
  }
}
