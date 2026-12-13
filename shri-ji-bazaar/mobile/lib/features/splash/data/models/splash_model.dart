import '../../domain/entities/splash_entity.dart';

class SplashModel extends SplashEntity {
  SplashModel({
    required super.maintenanceMode,
    super.maintenanceMessage,
    required super.latestVersion,
    required super.forceUpdate,
    super.apkUrl,
    super.apkChangelog,
  });

  factory SplashModel.fromJson(Map<String, dynamic> json) {
    final url = Uri.tryParse(json['apk_url']?.toString().trim() ?? '');
    return SplashModel(
      maintenanceMode: json['maintenance_mode'] as bool? ?? false,
      maintenanceMessage: json['maintenance_message'] as String?,
      latestVersion: json['latest_version'] as String? ?? '1.0.0',
      forceUpdate: json['force_update'] as bool? ?? false,
      apkUrl: url != null && url.scheme == 'https' && url.host.isNotEmpty && url.userInfo.isEmpty
          ? url.toString() : null,
      apkChangelog: json['apk_changelog'] as String?,
    );
  }
}
