import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:shri_ji_bazaar/core/constants/app_constants.dart';
import 'package:shri_ji_bazaar/core/routes/route_names.dart';
import 'package:shri_ji_bazaar/core/storage/secure_storage.dart';

class ApiTimingInterceptor extends Interceptor {
  static const _startedAtKey = 'apiTimingStopwatch';

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    options.extra[_startedAtKey] = Stopwatch()..start();
    handler.next(options);
  }

  @override
  void onResponse(Response response, ResponseInterceptorHandler handler) {
    _log(response.requestOptions, response.statusCode);
    handler.next(response);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) {
    _log(err.requestOptions, err.response?.statusCode);
    handler.next(err);
  }

  void _log(RequestOptions options, int? statusCode) {
    if (!kDebugMode) return;
    final timer = options.extra[_startedAtKey];
    if (timer is Stopwatch) {
      timer.stop();
      debugPrint(
        '[API timing] ${options.method} ${options.uri.path} '
        '${statusCode ?? 'network-error'} ${timer.elapsedMilliseconds}ms',
      );
    }
  }
}

class AuthInterceptor extends Interceptor {
  final GlobalKey<NavigatorState> navigatorKey;

  AuthInterceptor(this.navigatorKey);

  // Both API clients must share a refresh because the server rotates tokens.
  static final _pending = <String, Future<String?>>{};
  static Future<void> Function()? onSessionExpired;

  static Future<String?> _refresh(String token) async {
    final dio = Dio(BaseOptions(
      baseUrl: AppConstants.apiBaseUrl,
      connectTimeout: const Duration(seconds: 8),
      receiveTimeout: const Duration(seconds: 8),
    ));
    try {
      final response =
          await dio.post('/auth/refresh', data: {'refreshToken': token});
      if (await SecureStorage.readRefreshToken() != token) return null;
      final data = response.data['data'];
      final access = data['accessToken'] as String;
      final rotated = data['refreshToken'] as String;
      await SecureStorage.writeRefreshToken(rotated);
      await SecureStorage.writeToken(access);
      return access;
    } on DioException catch (e) {
      if (e.response?.statusCode == 401 &&
          await SecureStorage.readRefreshToken() == token) {
        await onSessionExpired?.call();
      }
      rethrow;
    } finally {
      dio.close();
    }
  }

  @override
  void onRequest(
      RequestOptions options, RequestInterceptorHandler handler) async {
    if (const {
      '/auth/login',
      '/auth/register',
      '/auth/refresh',
      '/auth/otp/request',
      '/auth/otp/verify',
      '/auth/forgot-password',
      '/auth/reset-password',
    }.contains(options.path)) {
      handler.next(options);
      return;
    }
    String? token;
    try {
      token = await SecureStorage.readToken();
    } catch (_) {
      handler.reject(DioException(
          requestOptions: options,
          message:
              'Unable to access your saved session. Please sign in again.'));
      return;
    }
    if (token != null && token.isNotEmpty) {
      options.headers['Authorization'] = 'Bearer $token';
    }
    handler.next(options);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) async {
    final path = err.requestOptions.path.toLowerCase();
    final isAuthEndpoint = path.contains('/auth/');

    if (err.response?.statusCode == 401 && !isAuthEndpoint) {
      try {
        final opts = err.requestOptions;
        final access = await SecureStorage.readToken();
        final token = await SecureStorage.readRefreshToken();
        if (access != null &&
            opts.headers['Authorization'] == 'Bearer $access') {
          if (token == null || token.isEmpty) {
            await onSessionExpired?.call();
          } else {
            final renewed = await _pending.putIfAbsent(
                token,
                () => _refresh(token).whenComplete(() {
                      _pending.remove(token);
                    }));
            if (renewed != null && await SecureStorage.readToken() == renewed) {
              opts.headers['Authorization'] = 'Bearer $renewed';
              final retry = await Dio().fetch(opts);
              handler.resolve(retry);
              return;
            }
          }
        }
      } catch (_) {
        // A network or replay failure must not erase a valid session.
      }
    }

    if (err.response?.statusCode == 503) {
      final data = err.response?.data;
      if (data is Map && data['code'] == 'MAINTENANCE_MODE') {
        navigatorKey.currentState
            ?.pushNamedAndRemoveUntil(RouteNames.maintenance, (route) => false);
      }
    }

    handler.next(err);
  }
}
