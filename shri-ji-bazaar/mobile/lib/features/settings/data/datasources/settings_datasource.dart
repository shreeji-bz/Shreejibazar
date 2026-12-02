import '../../../../core/network/api_service.dart';
import '../../domain/entities/settings_entity.dart';
import '../models/settings_model.dart';

class SettingsDatasource {
  final ApiService _api = ApiService();

  Future<SettingsEntity> getSettings() async {
    final data = await _api.get('/settings');
    return SettingsModel.fromJson(data);
  }

  Future<Map<String, dynamic>> getPublicContact() async {
    try {
      final publicValues = _normalizeSettings(
        await _api.get('/settings/public/contact'),
      );
      final hasContactValue = [
        'contact.whatsapp',
        'contact.telegram',
        'contact.email',
        'contact.support_url',
      ].any((key) => publicValues[key]?.toString().trim().isNotEmpty ?? false);
      if (hasContactValue) return publicValues;
    } catch (_) {
      // Older deployed backends may not expose the public contact endpoint
      // yet. Fall through to the signed-in settings endpoint below.
    }

    // Some existing installations may return empty public contact values
    // even though the admin has saved the settings. Read the same stored rows
    // through the authenticated settings endpoint as a compatibility fallback.
    return _normalizeSettings(await _api.get('/settings'));
  }

  Map<String, dynamic> _normalizeSettings(dynamic response) {
    dynamic data = response;
    if (data is Map && data['data'] != null) data = data['data'];

    if (data is List) {
      final values = <String, dynamic>{};
      for (final row in data) {
        if (row is Map && row['key'] != null) {
          values[row['key'].toString()] = row['value'] ?? '';
        }
      }
      return values;
    }

    if (data is Map) return Map<String, dynamic>.from(data);
    return <String, dynamic>{};
  }
}
