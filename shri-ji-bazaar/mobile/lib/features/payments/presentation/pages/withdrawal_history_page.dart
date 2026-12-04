import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shri_ji_bazaar/core/theme/app_colors.dart';
import 'package:shri_ji_bazaar/core/theme/app_text_styles.dart';
import 'package:shri_ji_bazaar/core/utils/formatters.dart';
import 'package:shri_ji_bazaar/core/widgets/sidebar_toggle.dart';
import '../../domain/entities/payment_entity.dart';
import '../controllers/payment_controller.dart';

/// Withdrawal history — the user's withdrawal requests with their
/// lifecycle status: Pending / Approved / Rejected / Expired.
///
/// Reads `PaymentController.history` filtered to withdrawals (the server
/// returns the request rows; statuses mirror the payments table).
class WithdrawalHistoryPage extends StatefulWidget {
  const WithdrawalHistoryPage({super.key});

  @override
  State<WithdrawalHistoryPage> createState() => _WithdrawalHistoryPageState();
}

class _WithdrawalHistoryPageState extends State<WithdrawalHistoryPage> {
  bool _loading = false;

  /// Withdrawal rows only, most recent first.
  List<PaymentEntity> _withdrawals = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final history = await context.read<PaymentController>().getWithdrawalHistory();
      setState(() => _withdrawals = history.where((p) => p.type == 'withdrawal').toList());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        leading: const SidebarToggle(),
        title: const Text('Withdrawal History'),
        actions: [
          IconButton(onPressed: _loading ? null : _load, icon: const Icon(Icons.refresh_rounded)),
        ],
      ),
      body: _loading && _withdrawals.isEmpty
          ? const Center(child: CircularProgressIndicator())
          : _withdrawals.isEmpty
              ? _empty(context)
              : ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: _withdrawals.length,
                  itemBuilder: (context, index) => _Tile(
                    payment: _withdrawals[index],
                    onRefresh: _load,
                  ),
                ),
    );
  }

  Widget _empty(BuildContext context) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.account_balance_wallet_outlined, size: 56, color: AppColors.textMuted.withValues(alpha: 0.4)),
          const SizedBox(height: 14),
          Text('No withdrawals yet', style: AppTextStyles.heading.copyWith(fontSize: 20)),
          const SizedBox(height: 6),
          Text('Your withdrawal requests will appear here.', style: AppTextStyles.bodySmall),
        ],
      ),
    );
  }
}

class _Tile extends StatefulWidget {
  final PaymentEntity payment;
  final VoidCallback onRefresh;
  const _Tile({required this.payment, required this.onRefresh});

  @override
  State<_Tile> createState() => _TileState();
}

class _TileState extends State<_Tile> {
  // Status chip styles per lifecycle state.
  Color _statusColor(String status) {
    switch (status) {
      case 'pending': return AppColors.warning;
      case 'completed': return AppColors.success;
      case 'approved': return AppColors.warning;
      case 'rejected':
      case 'expired': return AppColors.error;
      default: return AppColors.textMuted;
    }
  }

  String _label(String status) => switch (status) {
        'pending' || 'approved' => 'PROCESSING',
        'completed' => 'COMPLETED',
        _ => status.toUpperCase(),
      };

  String _subline(PaymentEntity p) {
    final bits = <String>[];
    if (p.method.isNotEmpty) bits.add(p.method.toLowerCase());
    final ref = p.accountNumber ?? p.ifscCode ?? p.referenceId;
    if (ref != null && ref.isNotEmpty) bits.add(ref);
    // For completed/expired/rejected requests, show when the decision happened;
    // pending requests still show when the user submitted the request.
    final eventDate = switch (p.status) {
      'approved' || 'completed' || 'rejected' || 'expired' =>
        p.updatedAt ?? p.completedAt ?? p.createdAt,
      _ => p.createdAt,
    };
    bits.add(_format(eventDate));
    return bits.join(' · ');
  }

  String _format(DateTime d) {
    final indiaDate = Formatters.indiaTime(d);
    return '${indiaDate.day}/${indiaDate.month}/${indiaDate.year} ${indiaDate.hour.toString().padLeft(2, '0')}:${indiaDate.minute.toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.payment;
    final color = _statusColor(p.status);
    final isPending = p.status == 'pending';
    // After 3-4s of pending, the user sees the "money is safe" note.
    final showPendingNotice = isPending && DateTime.now().difference(p.createdAt) < const Duration(minutes: 30);

    // Rejection/decision reason (admin note or rejection reason).
    final reason = p.rejectionReason ?? p.adminNotes;
    final showReason = p.status == 'rejected' || p.status == 'expired';

    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      color: AppColors.card,
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 52,
                  height: 52,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [
                        color.withValues(alpha: 0.28),
                        color.withValues(alpha: 0.10),
                      ],
                    ),
                    border: Border.all(
                      color: color.withValues(alpha: 0.42),
                      width: 1,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: color.withValues(alpha: 0.12),
                        blurRadius: 10,
                        offset: const Offset(0, 3),
                      ),
                    ],
                  ),
                  child: Center(
                    child: Container(
                      width: 34,
                      height: 34,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: color.withValues(alpha: 0.18),
                      ),
                      child: Icon(
                        p.status == 'completed'
                            ? Icons.check_rounded
                            : isPending || p.status == 'approved'
                                ? Icons.hourglass_top_rounded
                                : Icons.close_rounded,
                        color: color,
                        size: 22,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Withdrawal', style: AppTextStyles.cardTitle),
                      const SizedBox(height: 2),
                      Text(_subline(p), style: AppTextStyles.bodySmall.copyWith(color: AppColors.textMuted)),
                    ],
                  ),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text('-₹${p.amount.toStringAsFixed(0)}',
                        style: AppTextStyles.points.copyWith(color: color, fontSize: 15)),
                    const SizedBox(height: 4),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      decoration: BoxDecoration(color: color.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(6)),
                      child: Text(_label(p.status),
                          style: AppTextStyles.caption.copyWith(color: color, fontSize: 10)),
                    ),
                  ],
                ),
              ],
            ),
            // Status-specific helper lines.
            if (showPendingNotice || p.status == 'approved')
              Padding(
                padding: const EdgeInsets.only(top: 10),
                child: Text(
                    p.status == 'approved'
                        ? 'Approved and awaiting payout.'
                        : 'Pending admin approval. Your money is safe in your wallet.',
                    style: AppTextStyles.bodySmall.copyWith(color: AppColors.warning)),
              ),
            if (showReason && reason != null && reason.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 10),
                child: Text('Reason: $reason',
                    style: AppTextStyles.bodySmall.copyWith(color: AppColors.error)),
              ),
          ],
        ),
      ),
    );
  }
}
