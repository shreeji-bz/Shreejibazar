import 'package:flutter/material.dart';
import 'package:shri_ji_bazaar/core/theme/app_colors.dart';
import 'package:shri_ji_bazaar/core/theme/app_text_styles.dart';
import 'package:shri_ji_bazaar/core/utils/formatters.dart';
import 'package:shri_ji_bazaar/core/widgets/sidebar_toggle.dart';
import '../../domain/entities/payment_entity.dart';
import 'history_list.dart';

class WithdrawalHistoryPage extends StatelessWidget {
  const WithdrawalHistoryPage({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(
            leading: const SidebarToggle(),
            title: const Text('Withdrawal History')),
        body: HistoryList(
          withdrawals: true,
          itemBuilder: (_, payment) => _Tile(payment: payment),
        ),
      );
}

class _Tile extends StatefulWidget {
  final PaymentEntity payment;

  const _Tile({required this.payment});

  @override
  State<_Tile> createState() => _TileState();
}

class _TileState extends State<_Tile> {
  // Status chip styles per lifecycle state.
  Color _statusColor(String status) {
    switch (status) {
      case 'pending':
        return AppColors.warning;
      case 'completed':
        return AppColors.success;
      case 'approved':
        return AppColors.warning;
      case 'rejected':
      case 'expired':
        return AppColors.error;
      default:
        return AppColors.textMuted;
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
      'approved' ||
      'completed' ||
      'rejected' ||
      'expired' =>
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
    final showPendingNotice = isPending &&
        DateTime.now().difference(p.createdAt) < const Duration(minutes: 30);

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
                      Text(_subline(p),
                          style: AppTextStyles.bodySmall
                              .copyWith(color: AppColors.textMuted)),
                    ],
                  ),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text('-₹${p.amount.toStringAsFixed(0)}',
                        style: AppTextStyles.points
                            .copyWith(color: color, fontSize: 15)),
                    const SizedBox(height: 4),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 8, vertical: 2),
                      decoration: BoxDecoration(
                          color: color.withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(6)),
                      child: Text(_label(p.status),
                          style: AppTextStyles.caption
                              .copyWith(color: color, fontSize: 10)),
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
                    style: AppTextStyles.bodySmall
                        .copyWith(color: AppColors.warning)),
              ),
            if (showReason && reason != null && reason.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 10),
                child: Text('Reason: $reason',
                    style: AppTextStyles.bodySmall
                        .copyWith(color: AppColors.error)),
              ),
          ],
        ),
      ),
    );
  }
}
