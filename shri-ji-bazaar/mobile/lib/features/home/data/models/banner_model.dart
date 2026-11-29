import '../../domain/entities/banner_entity.dart';

class BannerModel extends BannerEntity {
  BannerModel({
    required super.id,
    required super.title,
    required super.image,
    required super.description,
    required super.action,
    required super.actionValue,
    required super.sortOrder,
    super.startDate,
    super.endDate,
  });

  factory BannerModel.fromJson(Map<String, dynamic> json) {
    final sortOrder = json['sort_order'] ?? json['sortOrder'];
    final startDate = json['start_date'] ?? json['startDate'];
    final endDate = json['end_date'] ?? json['endDate'];
    return BannerModel(
      id: (json['id'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      image: (json['image'] ?? '').toString(),
      description: (json['description'] ?? '').toString(),
      action: (json['action'] ?? '').toString(),
      actionValue: (json['action_value'] ?? json['actionValue'] ?? '').toString(),
      sortOrder: sortOrder is num ? sortOrder.toInt() : int.tryParse(sortOrder?.toString() ?? '') ?? 0,
      startDate: startDate == null ? null : DateTime.tryParse(startDate.toString()),
      endDate: endDate == null ? null : DateTime.tryParse(endDate.toString()),
    );
  }
}
