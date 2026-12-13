import 'dart:convert';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class SecureStorage {
  static const FlutterSecureStorage _storage = FlutterSecureStorage(
    aOptions: AndroidOptions(
      encryptedSharedPreferences: true,
    ),
  );

  static const String _keyToken = 'auth_token';
  static const String _keyRefreshToken = 'refresh_token';
  static const String _keyUser = 'cached_user';
  static const String _keyCredentials = 'login_credentials';

  // Serialize reads of the same key so concurrent requests recover once.
  static final _reads = <String, Future<String?>>{};

  static Future<String?> _read(String key) => _reads.putIfAbsent(
        key,
        () => _readOnce(key).whenComplete(() {
          _reads.remove(key);
        }),
      );

  static Future<String?> _readOnce(String key) async {
    try {
      return await _storage.read(key: key);
    } on PlatformException catch (error) {
      final details = '${error.code} ${error.message} ${error.details}';
      if (!RegExp(
              'BAD_DECRYPT|BadPaddingException|AEADBadTagException|InvalidKeyException|KeyPermanentlyInvalidatedException',
              caseSensitive: false)
          .hasMatch(details)) rethrow;
      // Never erase other preferences or payment data on a failed read.
      await _storage.delete(key: key);
      return null;
    }
  }

  static Future<void> writeToken(String token) async {
    await _storage.write(key: _keyToken, value: token);
  }

  static Future<String?> readToken() async {
    return await _read(_keyToken);
  }

  static Future<void> writeRefreshToken(String token) async {
    await _storage.write(key: _keyRefreshToken, value: token);
  }

  static Future<String?> readRefreshToken() async {
    return await _read(_keyRefreshToken);
  }

  static Future<void> writeUser(Map<String, dynamic> user) async {
    await _storage.write(key: _keyUser, value: jsonEncode(user));
  }

  static Future<Map<String, dynamic>?> readUser() async {
    final raw = await _read(_keyUser);
    if (raw == null) return null;
    try {
      return Map<String, dynamic>.from(jsonDecode(raw));
    } catch (_) {
      return null;
    }
  }

  static Future<void> deleteToken() async {
    await _storage.delete(key: _keyToken);
  }

  static Future<void> deleteRefreshToken() async {
    await _storage.delete(key: _keyRefreshToken);
  }

  /// Save the last-used login identifier so an old user's next open
  /// pre-fills the login form (they keep access without re-typing).
  static Future<void> saveCredential(String identifier) async {
    await _storage.write(key: _keyCredentials, value: identifier);
  }

  static Future<String?> readCredential() async {
    return await _read(_keyCredentials);
  }

  static Future<void> deleteAll() async {
    await _storage.deleteAll();
  }
}
