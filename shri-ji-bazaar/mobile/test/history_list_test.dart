import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:shri_ji_bazaar/features/payments/domain/entities/payment_entity.dart';
import 'package:shri_ji_bazaar/features/payments/domain/usecases/get_payment_history.dart';
import 'package:shri_ji_bazaar/features/payments/presentation/controllers/payment_controller.dart';
import 'package:shri_ji_bazaar/features/payments/presentation/pages/history_list.dart';

class _History implements GetPaymentHistory {
  final calls = <(int, String?)>[];
  bool fail = false;
  Completer<List<PaymentEntity>>? pending;

  @override
  Future<List<PaymentEntity>> call(
      {int page = 1, int limit = 20, String? type}) async {
    calls.add((page, type));
    if (fail) throw Exception('offline');
    if (pending != null) return pending!.future;
    return List.generate(
        page == 1 ? limit : 2,
        (i) => PaymentEntity(
              id: '${(page - 1) * (limit - 1) + i}',
              userId: 'test',
              amount: 10,
              currency: 'INR',
              method: 'upi',
              status: 'completed',
              type: type ?? 'deposit',
              createdAt: DateTime(2026),
            ));
  }
}

class _Controller extends ChangeNotifier implements PaymentController {
  @override
  final _History getPaymentHistory = _History();
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  late _Controller controller;
  setUp(() => controller = _Controller());
  Widget app(bool withdrawals) => ChangeNotifierProvider<PaymentController>.value(
        value: controller,
        child: MaterialApp(
            home: Scaffold(
                body: HistoryList(
          withdrawals: withdrawals,
          itemBuilder: (_, item) => Text('row ${item.id}'),
        ))),
      );

  testWidgets(
      'withdrawals filter on the server and deduplicate overlapping pages',
      (tester) async {
    await tester.pumpWidget(app(true));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Load more'));
    await tester.pumpAndSettle();
    expect(controller.getPaymentHistory.calls,
        [(1, 'withdrawal'), (2, 'withdrawal')]);
    expect(find.text('row 19'), findsOneWidget);
    expect(find.text('row 20'), findsOneWidget);
    expect(find.text('Load more'), findsNothing);
  });

  testWidgets('payment history loads directly and offers retry on failure',
      (tester) async {
    controller.getPaymentHistory.fail = true;
    await tester.pumpWidget(app(false));
    await tester.pumpAndSettle();
    expect(find.text('No transactions yet'), findsNothing);
    controller.getPaymentHistory.fail = false;
    await tester.tap(find.textContaining('Retry'));
    await tester.pumpAndSettle();
    expect(controller.getPaymentHistory.calls, [(1, null), (1, null)]);
    expect(find.text('row 0'), findsOneWidget);
  });

  testWidgets('leaving before a response does not update a disposed page',
      (tester) async {
    final response = Completer<List<PaymentEntity>>();
    controller.getPaymentHistory.pending = response;
    await tester.pumpWidget(app(true));
    await tester.pumpWidget(const SizedBox());
    response.complete([]);
    await tester.pump();
    expect(tester.takeException(), isNull);
  });
}
