import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../domain/entities/payment_entity.dart';
import '../controllers/payment_controller.dart';

class HistoryList extends StatefulWidget {
  final bool withdrawals;
  final Widget Function(BuildContext, PaymentEntity) itemBuilder;
  const HistoryList(
      {super.key, this.withdrawals = false, required this.itemBuilder});

  @override
  State<HistoryList> createState() => _HistoryListState();
}

class _HistoryListState extends State<HistoryList> {
  final _items = <PaymentEntity>[];
  int _page = 0;
  bool _busy = false, _more = true, _failed = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load({bool reset = false}) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _failed = false;
    });
    final next = reset ? 1 : _page + 1;
    try {
      final rows = await context.read<PaymentController>().getPaymentHistory(
            page: next,
            limit: 20,
            type: widget.withdrawals ? 'withdrawal' : null,
          );
      if (!mounted) return;
      if (reset) _items.clear();
      final ids = _items.map((item) => item.id).toSet();
      _items.addAll(rows.where((item) => ids.add(item.id)));
      _page = next;
      _more = rows.length == 20;
    } catch (_) {
      _failed = true;
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => SafeArea(
        child: RefreshIndicator(
          onRefresh: () => _load(reset: true),
          child: ListView.builder(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(16),
            itemCount: _items.length + 1,
            itemBuilder: (context, index) {
              if (index < _items.length)
                return widget.itemBuilder(context, _items[index]);
              if (_busy)
                return const Center(child: CircularProgressIndicator());
              if (_failed)
                return TextButton(
                    onPressed: () => _load(reset: true),
                    child: const Text('Could not load history. Retry'));
              if (_more)
                return TextButton(
                    onPressed: _load, child: const Text('Load more'));
              if (_items.isEmpty)
                return Center(
                    child: Text(widget.withdrawals
                        ? 'No withdrawals yet'
                        : 'No transactions yet'));
              return const SizedBox.shrink();
            },
          ),
        ),
      );
}
