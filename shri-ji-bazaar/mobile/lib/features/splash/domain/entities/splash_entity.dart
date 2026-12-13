class SplashEntity {
  final bool maintenanceMode;
  final String? maintenanceMessage;
  final String latestVersion;
  final bool forceUpdate;
  /// The public APK download URL (admin-managed via Apk Manager).
  final String? apkUrl;
  final String? apkChangelog;

  SplashEntity({
    required this.maintenanceMode,
    this.maintenanceMessage,
    required this.latestVersion,
    required this.forceUpdate,
    this.apkUrl,
    this.apkChangelog,
  });
  /// Semver-ish comparison: a > b per dotted part (missing parts = 0).
  bool offersUpdate(String current) {
    final candidate = latestVersion;
    if (apkUrl == null || !RegExp(r'^\d+\.\d+\.\d+$').hasMatch(candidate)) return false;
    List<int> parse(String v) =>
        v.split('.').map((p) => int.tryParse(p.trim()) ?? 0).toList();
    final a = parse(candidate);
    final b = parse(current);
    for (int i = 0; i < 3; i++) {
      final x = i < a.length ? a[i] : 0;
      final y = i < b.length ? b[i] : 0;
      if (x != y) return x > y;
    }
    return false;
  }

}
