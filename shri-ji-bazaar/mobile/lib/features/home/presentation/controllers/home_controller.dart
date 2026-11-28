import 'package:flutter/foundation.dart';
import '../../../points/domain/usecases/get_wallet.dart';
import '../../../points/domain/entities/points_entity.dart';

class HomeController extends ChangeNotifier {
  final GetWallet getWallet;

  PointsEntity? _points;
  bool _isLoading = false;
  String? _errorMessage;

  PointsEntity? get points => _points;
  bool get isLoading => _isLoading;
  String? get errorMessage => _errorMessage;

  HomeController(this.getWallet);

  Future<void> loadWallet() async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      _points = await getWallet();
      _errorMessage = null;
    } catch (e) {
      _errorMessage = e.toString().replaceFirst('Exception: ', '');
      debugPrint('Wallet fetch failed: $_errorMessage');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> refresh() async {
    await loadWallet();
  }

  void clearError() {
    _errorMessage = null;
    notifyListeners();
  }
}
