import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import '../../../../core/network/api_service.dart';

class PushRegistration {
  PushRegistration._();

  static final PushRegistration instance = PushRegistration._();
  StreamSubscription<String>? _subscription;
  String? _userId;
  String? _installationId;
  int _generation = 0;
  Future<void> _uploads = Future.value();

  Future<void> registerForUser(String? userId) async {
    if (Firebase.apps.isEmpty ||
        userId == null ||
        userId.isEmpty ||
        _userId == userId) return;
    final generation = ++_generation;
    _userId = userId;
    try {
      await _subscription?.cancel();
      if (generation != _generation) return;
      final messaging = FirebaseMessaging.instance;
      final permission = await messaging.requestPermission(
          alert: true, badge: true, sound: true);
      if (generation != _generation) return;
      if (permission.authorizationStatus == AuthorizationStatus.denied) {
        _userId = null;
        return;
      }

      // Subscribe before registering. Firebase may emit the ID immediately.
      _subscription = messaging.onRegistered.listen((id) {
        if (generation != _generation || id.isEmpty) return;
        _installationId = id;
        _uploads = _uploads.then((_) async {
          if (generation != _generation) return;
          try {
            // The server accepts both installation IDs and older FCM tokens.
            await ApiService()
                .post('/notifications/devices', data: {'token': id});
            if (generation == _generation) _userId = userId;
          } catch (_) {
            if (generation == _generation) _userId = null;
            debugPrint('Could not save push registration.');
          }
        });
      }, onError: (Object error) {
        if (generation == _generation) _userId = null;
        debugPrint('Firebase registration stream failed.');
      });
      await messaging.register();
    } catch (_) {
      if (generation == _generation) {
        _userId = null;
        await _subscription?.cancel();
      }
      debugPrint('Push notification setup failed.');
    }
  }

  Future<void> unregisterForUser(String? userId) async {
    if (Firebase.apps.isEmpty || userId == null || userId.isEmpty) return;
    if (_userId != null && _userId != userId) return;
    ++_generation;
    _userId = null;
    final previous = _installationId;
    _installationId = null;
    await _subscription?.cancel();
    _subscription = null;
    final messaging = FirebaseMessaging.instance;
    final removed = Completer<String>();
    final listener = messaging.onUnregistered.listen((id) {
      if (id.isNotEmpty && !removed.isCompleted) removed.complete(id);
    }, onError: (Object error) {
      if (!removed.isCompleted) removed.complete('');
    });
    try {
      await messaging.unregister().timeout(const Duration(seconds: 5));
    } catch (_) {
      debugPrint('Could not unregister from Firebase.');
    } finally {
      final id = previous ??
          await removed.future
              .timeout(const Duration(seconds: 2), onTimeout: () => '');
      await listener.cancel();
      if (id.isNotEmpty) {
        try {
          await _uploads;
          await ApiService()
              .delete('/notifications/devices', data: {'token': id});
        } catch (_) {
          debugPrint('Could not remove push registration.');
        }
      }
    }
  }
}
