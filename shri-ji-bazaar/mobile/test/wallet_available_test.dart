import 'package:flutter_test/flutter_test.dart';
import 'package:shri_ji_bazaar/features/points/data/models/points_model.dart';

void main() {
  test('available balance excludes holds and does not double debit payout', () {
    PointsModel wallet(int balance, int held) => PointsModel.fromJson({
      'id': 'wallet', 'balance': balance, 'pendingWithdrawal': held,
    });
    expect(wallet(1000, 500).available, 500);
    expect(wallet(500, 0).available, 500);
    expect(wallet(1000, 0).available, 1000);
  });
}
