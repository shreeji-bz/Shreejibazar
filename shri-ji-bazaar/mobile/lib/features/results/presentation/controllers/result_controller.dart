import 'dart:async';
import 'package:flutter/foundation.dart';
import '../../domain/usecases/get_results.dart';
import '../../domain/entities/result_entity.dart';

class ResultController extends ChangeNotifier {
  final GetResults getResults;

  List<ResultEntity> _results = [];
  bool _isLoading = false;
  String? _errorMessage;
  int _loadRequest = 0;

  ResultController(this.getResults);

  List<ResultEntity> get results => List.unmodifiable(_results);
  bool get isLoading => _isLoading;
  String? get errorMessage => _errorMessage;

  Future<void> loadResults({String? from, String? to}) async {
    final request = ++_loadRequest;
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final results = await getResults(limit: 1000, from: from, to: to);
      if (request == _loadRequest) {
        _results = results;
        _errorMessage = null;
      }
    } catch (e) {
      if (request == _loadRequest) {
        _results = [];
        _errorMessage = e.toString().replaceFirst('Exception: ', '');
        debugPrint('Failed to load results: $_errorMessage');
      }
    } finally {
      if (request == _loadRequest) {
        _isLoading = false;
        notifyListeners();
      }
    }
  }
}
