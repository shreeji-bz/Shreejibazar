import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shri_ji_bazaar/core/network/api_interceptors.dart';
import 'package:shri_ji_bazaar/core/storage/secure_storage.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const channel = MethodChannel('plugins.it_nomads.com/flutter_secure_storage');
  final messenger =
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
  final calls = <String>[];
  setUp(() {
    calls.clear();
    messenger.setMockMethodCallHandler(channel, (call) async {
      calls.add('${call.method}:${call.arguments["key"]}');
      if (call.method == 'read')
        throw PlatformException(
            code: 'Exception encountered',
            message: 'read',
            details: 'BAD_DECRYPT');
      return null;
    });
  });
  tearDown(() => messenger.setMockMethodCallHandler(channel, null));

  test('concurrent reads remove only the damaged token once', () async {
    expect(
        await Future.wait(
            [SecureStorage.readToken(), SecureStorage.readToken()]),
        [null, null]);
    expect(calls, ['read:auth_token', 'delete:auth_token']);
  });
  test('login never depends on decrypting a previous session', () async {
    final dio = Dio()
      ..interceptors.add(AuthInterceptor(GlobalKey<NavigatorState>()));
    dio.interceptors.add(InterceptorsWrapper(onRequest: (request, handler) {
      handler.resolve(Response(requestOptions: request, statusCode: 200));
    }));
    await dio.post('/auth/login');
    expect(calls, isEmpty);
  });
  test('temporary storage errors preserve credentials', () async {
    messenger.setMockMethodCallHandler(channel, (call) async {
      calls.add(call.method);
      throw PlatformException(code: 'busy');
    });
    await expectLater(
        SecureStorage.readToken(), throwsA(isA<PlatformException>()));
    expect(calls, ['read']);
  });
}
