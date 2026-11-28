class ActivityEntity {
  final String id;
  final String userId;
  final String activityType;
  final String description;
  final int pointsChange;
  final String? gameName;
  final String? roundNumber;
  final String? playType;
  final String? selection;
  final String? status;
  final int? stake;
  final int? potentialPayout;
  final Map<String, dynamic> metadata;
  final DateTime createdAt;

  ActivityEntity({
    required this.id,
    required this.userId,
    required this.activityType,
    required this.description,
    required this.pointsChange,
    this.gameName,
    this.roundNumber,
    this.playType,
    this.selection,
    this.status,
    this.stake,
    this.potentialPayout,
    this.metadata = const {},
    required this.createdAt,
  });
}
