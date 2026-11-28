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

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) async {
    final token = await SecureStorage.readToken();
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
      final refreshToken = await SecureStorage.readRefreshToken();
      if (refreshToken != null && refreshToken.isNotEmpty) {
        try {
          final dio = Dio(BaseOptions(
            baseUrl: AppConstants.apiBaseUrl,
            connectTimeout: const Duration(seconds: 8),
            receiveTimeout: const Duration(seconds: 8),
            headers: {'Content-Type': 'application/json'},
          ));
          final response = await dio.post('/auth/refresh', data: { 'refreshToken': refreshToken });
          final newAccessToken = response.data['data']['accessToken'] as String;
          await SecureStorage.writeToken(newAccessToken);

          final opts = err.requestOptions;
          opts.headers['Authorization'] = 'Bearer $newAccessToken';
          final retry = await Dio().fetch(opts);
          handler.resolve(retry);
          return;
        } catch (e) {
          await SecureStorage.deleteAll();
          navigatorKey.currentState?.pushNamedAndRemoveUntil('/login', (route) => false);
        }
      }
    }

    if (err.response?.statusCode == 503) {
      final data = err.response?.data;
      if (data is Map && data['code'] == 'MAINTENANCE_MODE') {
        navigatorKey.currentState?.pushNamedAndRemoveUntil(RouteNames.maintenance, (route) => false);
      }
    }

    handler.next(err);
  }
}
