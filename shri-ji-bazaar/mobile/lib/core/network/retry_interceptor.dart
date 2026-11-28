import 'dart:async';
import 'package:dio/dio.dart';

class RetryInterceptor extends Interceptor {
  RetryInterceptor({
    this.retries = 1,
    this.retryDelays = const [Duration(milliseconds: 500)],
  });

  final int retries;
  final List<Duration> retryDelays;

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) async {
    if (!_shouldRetry(err)) {
      handler.next(err);
      return;
    }

    // Never replay writes such as login, wagers, payments, or wallet changes.
    // A timed-out POST may already have reached the server, and retrying it
    // makes a slow connection feel like a two-minute hang.
    if (err.requestOptions.method.toUpperCase() != 'GET') {
      handler.next(err);
      return;
    }

    final attempts = retries < retryDelays.length ? retries : retryDelays.length;
    for (var i = 0; i < attempts; i++) {
      final delay = retryDelays[i];
      await Future.delayed(delay);
      try {
        final retryOptions = err.requestOptions.copyWith(
          connectTimeout: const Duration(seconds: 8),
          receiveTimeout: const Duration(seconds: 8),
          sendTimeout: const Duration(seconds: 8),
        );
        final response = await Dio().fetch(retryOptions);
        handler.resolve(response);
        return;
      } catch (_) {
        // fall through and retry or fail
      }
    }
    handler.next(err);
  }

  bool _shouldRetry(DioException err) {
    if (err.type == DioExceptionType.connectionError) return true;
    if (err.type == DioExceptionType.connectionTimeout) return true;
    if (err.type == DioExceptionType.receiveTimeout) return true;
    if (err.response?.statusCode == 502) return true;
    if (err.response?.statusCode == 503) {
      final data = err.response?.data;
      if (data is Map && data['code'] == 'MAINTENANCE_MODE') {
        return false;
      }
      return true;
    }
    return false;
  }
}
