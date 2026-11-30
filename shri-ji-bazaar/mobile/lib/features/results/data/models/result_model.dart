import '../../domain/entities/result_entity.dart';

class ResultModel extends ResultEntity {
  ResultModel({
    required super.id,
    required super.gameId,
    required super.gameName,
    required super.roundId,
    required super.roundNumber,
    required super.result,
    required super.resultTime,
    required super.createdAt,
  });

  factory ResultModel.fromJson(Map<String, dynamic> json) {
    final resultDate = json['resultTime'] ?? json['start_time'] ?? json['result_time'] ?? json['declaredAt'] ?? json['updated_at'];
    final createdDate = json['createdAt'] ?? json['created_at'] ?? resultDate;
    final gameJoin = json['games'];
    return ResultModel(
      id: (json['id'] ?? json['roundId'] ?? json['round_id']).toString(),
      gameId: (json['gameId'] ?? json['game_id'] ?? '').toString(),
      gameName: (json['gameName'] ?? json['game_name'] ?? (gameJoin is Map ? gameJoin['name'] : null) ?? 'Unknown').toString(),
      roundId: (json['roundId'] ?? json['round_id'] ?? json['id']).toString(),
      roundNumber: (json['roundNumber'] ?? json['round_number'] ?? '').toString(),
      result: (json['result'] ?? '').toString(),
      resultTime: DateTime.parse(resultDate.toString()).toLocal(),
      createdAt: DateTime.parse(createdDate.toString()).toLocal(),
    );
  }
}
