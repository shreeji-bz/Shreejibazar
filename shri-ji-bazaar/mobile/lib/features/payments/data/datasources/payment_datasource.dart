import '../../../../../core/network/api_service.dart';
import '../../domain/entities/payment_entity.dart';
import '../models/payment_model.dart';
import 'dart:io';

class PaymentDatasource {
  final ApiService _api = ApiService();

  Future<PaymentEntity> createDeposit(Map<String, dynamic> data) async {
    final result = await _api.post('/payments/deposit', data: data);
    return PaymentModel.fromJson(result as Map<String, dynamic>);
  }

  Future<PaymentEntity> createWithdrawal(Map<String, dynamic> data, {File? qrImage}) async {
    if (qrImage != null && qrImage.existsSync()) {
      final fields = Map<String, dynamic>.from(data);
      fields['method'] = data['method'] ?? '';
      if (data['upiId'] != null) fields['upiId'] = data['upiId'] as String;
      final result = await _api.upload('/payments/withdrawal', qrImage, fieldName: 'qr_image', fields: fields);
      return PaymentModel.fromJson(result as Map<String, dynamic>);
    }
    final result = await _api.post('/payments/withdrawal', data: data);
    return PaymentModel.fromJson(result as Map<String, dynamic>);
  }

  Future<List<PaymentEntity>> getPaymentHistory({int page = 1, int limit = 20, String? type}) async {
    final result = await _api.get(
      '/payments/history',
      queryParameters: {'page': page, 'limit': limit, if (type != null) 'type': type},
    );
    final List<dynamic> list = result is List ? result : (result['items'] ?? result['data'] ?? []);
    return list.map((item) => PaymentModel.fromJson(item as Map<String, dynamic>)).toList();
  }

  Future<List<PaymentEntity>> getPendingDeposits() async {
    final result = await _api.get('/payments/pending/deposits');
    final List<dynamic> list = result is List ? result : (result['items'] ?? result['data'] ?? []);
    return list.map((item) => PaymentModel.fromJson(item as Map<String, dynamic>)).toList();
  }

  Future<List<PaymentEntity>> getPendingWithdrawals() async {
    final result = await _api.get('/payments/pending/withdrawals');
    final List<dynamic> list = result is List ? result : (result['items'] ?? result['data'] ?? []);
    return list.map((item) => PaymentModel.fromJson(item as Map<String, dynamic>)).toList();
  }

  /// Admin-approved withdrawal config (min amount, admin timeout, notice
  /// delay, and the four user-facing message templates). From settings.
  Future<Map<String, dynamic>> getWithdrawalConfig() async {
    final result = await _api.get('/payments/withdrawal-config');
    final data = result['data'] ?? result;
    return (data is Map<String, dynamic>) ? data : <String, dynamic>{};
  }

  /// Withdrawal history only (all statuses, most recent first).
  Future<List<PaymentEntity>> getWithdrawalHistory({int limit = 50}) async {
    final result = await _api.get(
      '/payments/history',
      queryParameters: {'type': 'withdrawal', 'limit': limit},
    );
    final List<dynamic> list = result is List ? result : (result['items'] ?? result['data'] ?? []);
    return list.map((item) => PaymentModel.fromJson(item as Map<String, dynamic>)).toList();
  }
}
