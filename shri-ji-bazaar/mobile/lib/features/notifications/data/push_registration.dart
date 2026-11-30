import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import '../../../../core/network/api_service.dart';

class PushRegistration {
  PushRegistration._();

  static final PushRegistration instance = PushRegistration._();
  StreamSubscription<String>? _tokenSubscription;
  String? _registeredUserId;

  Future<void> registerForUser(String? userId) async {
    if (Firebase.apps.isEmpty || userId == null || userId.isEmpty || _registeredUserId == userId) return;
    _registeredUserId = userId;
    try {
      final messaging = FirebaseMessaging.instance;
      final permission = await messaging.requestPermission(alert: true, badge: true, sound: true);
      if (permission.authorizationStatus == AuthorizationStatus.denied) return;
      final token = await messaging.getToken();
      if (token != null && token.isNotEmpty) await _saveToken(token);
      await _tokenSubscription?.cancel();
      _tokenSubscription = messaging.onTokenRefresh.listen((value) {
        unawaited(_saveToken(value));
      });
    } catch (error) {
      debugPrint('Push notification setup failed: $error');
      _registeredUserId = null;
    }
  }

  Future<void> unregisterForUser(String? userId) async {
    if (Firebase.apps.isEmpty || userId == null || userId.isEmpty) return;
    try {
      final token = await FirebaseMessaging.instance.getToken();
      if (token != null && token.isNotEmpty) {
        await ApiService().delete('/notifications/devices', data: {'token': token});
      }
    } catch (error) {
      debugPrint('Could not unregister push token: $error');
    } finally {
      _registeredUserId = null;
      await _tokenSubscription?.cancel();
      _tokenSubscription = null;
    }
  }

  Future<void> _saveToken(String token) async {
    try {
      await ApiService().post('/notifications/devices', data: {'token': token});
    } catch (error) {
      debugPrint('Could not register push token: $error');
    }
  }
}
