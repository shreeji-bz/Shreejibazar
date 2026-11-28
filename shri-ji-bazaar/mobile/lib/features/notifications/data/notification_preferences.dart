import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Stores whether notification items should be shown inside the app.
class NotificationPreferences {
  static const _enabledKey = 'in_app_notifications_enabled';
  static final ValueNotifier<bool> enabled = ValueNotifier<bool>(true);

  static Future<bool> getEnabled() async {
    final preferences = await SharedPreferences.getInstance();
    final value = preferences.getBool(_enabledKey) ?? true;
    enabled.value = value;
    return value;
  }

  static Future<void> setEnabled(bool enabled) async {
    final preferences = await SharedPreferences.getInstance();
    await preferences.setBool(_enabledKey, enabled);
    NotificationPreferences.enabled.value = enabled;
  }
}
