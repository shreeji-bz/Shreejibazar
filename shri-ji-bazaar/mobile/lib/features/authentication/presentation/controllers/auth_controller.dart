import 'dart:async';
import 'package:shri_ji_bazaar/core/network/api_interceptors.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import '../../../../../core/network/api_client.dart';
import '../../../../../core/storage/secure_storage.dart';
import '../../domain/entities/user_entity.dart';
import '../../../notifications/data/push_registration.dart';

enum AuthStatus { initial, loading, authenticated, unauthenticated, error }

class AuthController extends ChangeNotifier {
  AuthStatus _status = AuthStatus.initial;
  UserEntity? _user;
  String? _errorMessage;

  AuthStatus get status => _status;
  UserEntity? get user => _user;
  String? get errorMessage => _errorMessage;
  bool get isAuthenticated => _status == AuthStatus.authenticated;

  @override
  void dispose() {
    if (AuthInterceptor.onSessionExpired == _silentLogout) {
      AuthInterceptor.onSessionExpired = null;
    }
    super.dispose();
  }

  AuthController() {
    AuthInterceptor.onSessionExpired = _silentLogout;
    _checkAuthStatus();
  }

  Future<void> _checkAuthStatus() async {
    String? token;
    try {
      token = await SecureStorage.readToken();
    } catch (_) {
      _status = AuthStatus.unauthenticated;
      notifyListeners();
      return;
    }
    if (token == null || token.isEmpty) {
      _status = AuthStatus.unauthenticated;
      notifyListeners();
      return;
    }

    _status = AuthStatus.loading;
    notifyListeners();

    final cachedUser = await _loadCachedUser();
    if (cachedUser != null) {
      _user = cachedUser;
      _status = AuthStatus.authenticated;
      notifyListeners();
      return;
    }

    try {
      await fetchCurrentUser();
    } catch (_) {
      final refreshed = await _tryRefresh();
      if (refreshed) {
        await fetchCurrentUser();
      } else {
        await _silentLogout();
      }
    }
  }

  Future<UserEntity?> _loadCachedUser() async {
    try {
      final raw = await SecureStorage.readUser();
      if (raw == null) return null;
      return UserEntity(
        id: raw['id'] as String,
        name: raw['name'] as String,
        mobile: raw['mobile'] as String,
        email: raw['email'] as String? ?? '',
        referralCode: raw['referralCode'] as String? ?? '',
        status: raw['status'] as String? ?? 'active',
        createdAt: raw['createdAt'] != null ? DateTime.tryParse(raw['createdAt'].toString()) ?? DateTime.now() : DateTime.now(),
        updatedAt: raw['updatedAt'] != null ? DateTime.tryParse(raw['updatedAt'].toString()) ?? DateTime.now() : DateTime.now(),
      );
    } catch (_) {
      return null;
    }
  }

  Future<void> _cacheUser(UserEntity user) async {
    await SecureStorage.writeUser({
      'id': user.id,
      'name': user.name,
      'mobile': user.mobile,
      'email': user.email,
      'referralCode': user.referralCode,
      'status': user.status,
      'createdAt': user.createdAt?.toIso8601String() ?? DateTime.now().toIso8601String(),
      'updatedAt': user.updatedAt?.toIso8601String() ?? DateTime.now().toIso8601String(),
    });
  }

  Future<void> _applyUserFromApi(Map<String, dynamic> data) async {
    _user = UserEntity(
      id: data['id'] as String,
      name: data['name'] as String,
      mobile: data['mobile'] as String,
      email: data['email'] as String? ?? '',
      referralCode: data['referral_code'] as String? ?? data['referralCode'] as String? ?? '',
      status: data['status'] as String? ?? 'active',
      createdAt: data['created_at'] != null ? DateTime.tryParse(data['created_at'].toString()) ?? DateTime.now() : DateTime.now(),
      updatedAt: data['updated_at'] != null ? DateTime.tryParse(data['updated_at'].toString()) ?? DateTime.now() : DateTime.now(),
    );
    await _cacheUser(_user!);
    _status = AuthStatus.authenticated;
    notifyListeners();
  }

  Future<bool> _tryRefresh() async {
    final refreshToken = await SecureStorage.readRefreshToken();
    if (refreshToken == null || refreshToken.isEmpty) return false;

    try {
      final response = await ApiClient().dio.post('/auth/refresh', data: { 'refreshToken': refreshToken });
      final data = response.data['data'];
      await SecureStorage.writeToken(data['accessToken']);
      await SecureStorage.writeRefreshToken(data['refreshToken']);
      return true;
    } catch (e) {
      if (kDebugMode) {
        print('AuthController: refresh failed - ${e.toString().replaceFirst('Exception: ', '')}');
      }
      return false;
    }
  }

  Future<void> _silentLogout() async {
    try {
      await SecureStorage.deleteAll();
    } catch (_) {
      // Clear in-memory auth state even if platform storage is unavailable.
    }
    _user = null;
    _status = AuthStatus.unauthenticated;
    _errorMessage = null;
    notifyListeners();
  }

  Future<void> register({
    required String name,
    required String mobile,
    required String password,
    String? referralCode,
  }) async {
    _status = AuthStatus.loading;
    _errorMessage = null;
    notifyListeners();

    final normalizedReferralCode = referralCode?.trim().toUpperCase();
    try {
      final response = await ApiClient().dio.post('/auth/register', data: {
        'name': name,
        'mobile': mobile,
        'password': password,
        'confirmPassword': password,
        if (normalizedReferralCode != null && normalizedReferralCode.isNotEmpty)
          'referralCode': normalizedReferralCode,
      });

      final data = response.data['data'];
      await SecureStorage.writeToken(data['accessToken']);
      await SecureStorage.writeRefreshToken(data['refreshToken']);

      // If a referral code was used, trigger referral bonus for the referrer
      if (normalizedReferralCode != null && normalizedReferralCode.isNotEmpty) {
        try {
          await ApiClient().dio.post('/referrals/apply', data: {
            'referralCode': normalizedReferralCode,
          });
        } catch (_) {
          // Non-blocking: referral bonus failure should not fail registration
        }
      }

      _user = UserEntity(
        id: data['user']['id'],
        name: data['user']['name'],
        mobile: data['user']['mobile'],
        email: data['user']['email'],
        referralCode: data['user']['referralCode'],
        status: data['user']['status'] ?? 'active',
        createdAt: data['user']['createdAt'] != null ? DateTime.tryParse(data['user']['createdAt'].toString()) ?? DateTime.now() : DateTime.now(),
        updatedAt: data['user']['updatedAt'] != null ? DateTime.tryParse(data['user']['updatedAt'].toString()) ?? DateTime.now() : DateTime.now(),
      );
      await _cacheUser(_user!);
      // Remember this login so an old user's next open pre-fills the form.
      await SecureStorage.saveCredential(mobile);
      _status = AuthStatus.authenticated;
      notifyListeners();
    } catch (e) {
      _errorMessage = _cleanError(e);
      _status = AuthStatus.error;
      notifyListeners();
    }
  }

  Future<void> login({required String mobile, required String password}) async {
    _status = AuthStatus.loading;
    _errorMessage = null;
    notifyListeners();

    try {
      final response = await ApiClient().dio.post('/auth/login', data: {
        'mobile': mobile,
        'password': password,
      });

      final data = response.data['data'];
      await SecureStorage.writeToken(data['accessToken']);
      await SecureStorage.writeRefreshToken(data['refreshToken']);

      _user = UserEntity(
        id: data['user']['id'],
        name: data['user']['name'],
        mobile: data['user']['mobile'],
        email: data['user']['email'],
        referralCode: data['user']['referralCode'],
        status: data['user']['status'] ?? 'active',
        createdAt: data['user']['createdAt'] != null ? DateTime.tryParse(data['user']['createdAt'].toString()) ?? DateTime.now() : DateTime.now(),
        updatedAt: data['user']['updatedAt'] != null ? DateTime.tryParse(data['user']['updatedAt'].toString()) ?? DateTime.now() : DateTime.now(),
      );
      await _cacheUser(_user!);
      // Remember this login so an old user's next open pre-fills the form.
      await SecureStorage.saveCredential(mobile);
      _status = AuthStatus.authenticated;
      notifyListeners();
    } catch (e) {
      _errorMessage = _cleanError(e);
      _status = AuthStatus.error;
      notifyListeners();
    }
  }

  Future<void> fetchCurrentUser() async {
    final response = await ApiClient().dio.get('/users/me');
    final data = response.data['data'];
    await _applyUserFromApi(data);
  }

  /// Dev-mode OTP (fast path): request generates the 6-digit code instantly
  /// and returns it — the app shows it on screen (no SMS delay, no provider).
  /// [identifier] is a mobile number OR email.
  Future<String> requestOtp({required String identifier}) async {
    final response = await ApiClient().dio.post('/auth/otp/request',
        data: {'mobile': identifier});
    final data = response.data['data'];
    final code = data['devCode']?.toString() ?? '';
    if (code.isEmpty) throw Exception('OTP service unavailable');
    return code;
  }

  /// Verify the OTP and log in instantly on success.
  Future<void> verifyOtp({required String identifier, required String otp}) async {
    _status = AuthStatus.loading;
    _errorMessage = null;
    notifyListeners();
    try {
      final response = await ApiClient().dio
          .post('/auth/otp/verify', data: {'mobile': identifier, 'otp': otp});
      final data = response.data['data'];
      await _completeAuth(data);
    } catch (e) {
      _errorMessage = _cleanError(e);
      _status = AuthStatus.error;
      notifyListeners();
    }
  }

  /// Shared token + user cache for login / register / OTP-verify.
  Future<void> _completeAuth(Map<String, dynamic> data) async {
    await SecureStorage.writeToken(data['accessToken']);
    await SecureStorage.writeRefreshToken(data['refreshToken']);
    _user = UserEntity(
      id: data['user']['id'],
      name: data['user']['name'],
      mobile: data['user']['mobile'],
      email: data['user']['email']?.toString() ?? '',
      referralCode: data['user']['referralCode']?.toString() ?? '',
      status: data['user']['status'] ?? 'active',
      createdAt: DateTime.now(),
      updatedAt: DateTime.now(),
    );
    await _cacheUser(_user!);
    _status = AuthStatus.authenticated;
    _errorMessage = null;
    notifyListeners();
  }

  String _cleanError(dynamic e) {
    // Connection-level failures: show a clear, actionable message instead
    // of the raw socket/Dio exception.
    try {
      if (e.toString().contains('SocketException') ||
          e.toString().contains('Connection refused')) {
        return "Can't reach the server. Check your internet/Wi-Fi connection and make sure the Shri Ji Bazaar server is running.";
      }
      final t = e.type?.toString() ?? '';
      if (t.contains('connectionError')) {
        return "Can't reach the server. Check your internet/Wi-Fi connection and make sure the Shri Ji Bazaar server is running.";
      }
      if (t.contains('timeout')) {
        return 'Server is taking too long to respond. Please try again.';
      }
    } catch (_) {}
    try {
      // Surface the backend's human-readable message when present.
      final msg = e.response?.data?['message'];
      if (msg != null && msg.isNotEmpty) return msg.toString();
    } catch (_) {}
    return 'Unable to complete the request. Please try again.';
  }

  Future<void> forgotPassword(String mobile) async {
    _status = AuthStatus.loading;
    _errorMessage = null;
    notifyListeners();

    try {
      await ApiClient().dio.post('/auth/forgot-password', data: { 'mobile': mobile });
      _status = AuthStatus.unauthenticated;
      notifyListeners();
    } catch (e) {
      _errorMessage = _cleanError(e);
      _status = AuthStatus.error;
      notifyListeners();
    }
  }

  Future<void> resetPassword({
    required String mobile,
    required String resetCode,
    required String newPassword,
  }) async {
    _status = AuthStatus.loading;
    _errorMessage = null;
    notifyListeners();

    try {
      await ApiClient().dio.post('/auth/reset-password', data: {
        'mobile': mobile,
        'resetCode': resetCode,
        'newPassword': newPassword,
      });
      _status = AuthStatus.unauthenticated;
      notifyListeners();
    } catch (e) {
      _errorMessage = _cleanError(e);
      _status = AuthStatus.error;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    String? token;
    try {
      token = await SecureStorage.readToken();
    } catch (_) {
      // Continue with local logout even if secure storage cannot be read.
    }
    final userId = _user?.id;

    await PushRegistration.instance.unregisterForUser(userId);

    // End the local session immediately; server revocation must not hold the
    // user on a loading/logout screen when the network is slow or unavailable.
    await _silentLogout();

    if (token != null && userId != null) {
      unawaited(_revokeServerSession(userId));
    }
  }

  Future<void> _revokeServerSession(String userId) async {
    try {
      await ApiClient()
          .dio
          .post(
            '/auth/logout',
            data: {'userId': userId},
            options: Options(
              connectTimeout: const Duration(seconds: 4),
              receiveTimeout: const Duration(seconds: 4),
              sendTimeout: const Duration(seconds: 4),
            ),
          );
    } catch (_) {
      // Local logout has already completed; server revocation is best effort.
    }
  }

  void clearError() {
    _errorMessage = null;
    notifyListeners();
  }
}
