import '../../../../core/network/api_service.dart';
import '../../domain/entities/activity_entity.dart';
import '../models/activity_model.dart';

class ActivityDatasource {
  final ApiService _api = ApiService();

  Future<List<ActivityEntity>> getUserActivities({int page = 1, int limit = 20}) async {
    // Submitted play entries are stored as wagers. The older /activities
    // endpoint only contains general audit events, so it cannot populate Bids.
    final data = await _api.get('/wagers', queryParameters: {'page': page, 'limit': limit});
    final list = data is List ? data : (data['data'] as List? ?? []);
    return list.map((e) => ActivityModel.fromJson(e)).toList();
  }
}
