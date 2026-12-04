import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shri_ji_bazaar/core/theme/app_colors.dart';
import 'package:shri_ji_bazaar/core/theme/app_text_styles.dart';
import 'package:shri_ji_bazaar/core/utils/formatters.dart';
import 'package:shri_ji_bazaar/core/widgets/sidebar_toggle.dart';
import '../controllers/payment_controller.dart';

class PaymentHistoryPage extends StatelessWidget {
  const PaymentHistoryPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        leading: const SidebarToggle(),
        title: const Text('Payment History'),
      ),
      body: SafeArea(
        child: Consumer<PaymentController>(
          builder: (context, paymentController, _) {
            final transactions = paymentController.history;

            if (transactions.isEmpty) {
              return Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(Icons.receipt_long_rounded, size: 64, color: Theme.of(context).colorScheme.primary.withValues(alpha: 0.3)),
                    const SizedBox(height: 16),
                    Text('No transactions yet', style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 8),
                    Text('Your payment history will appear here.', style: Theme.of(context).textTheme.bodySmall, textAlign: TextAlign.center),
                  ],
                ),
              );
            }

            return ListView.builder(
              padding: const EdgeInsets.all(16),
              itemCount: transactions.length,
              itemBuilder: (context, index) {
                final tx = transactions[index];
                final isDeposit = tx.type == 'deposit';
                final iconColor = isDeposit ? AppColors.goldText : AppColors.error;
                final isCompleted = tx.status == 'success' || tx.status == 'completed';
                final statusLabel = switch (tx.status) {
                  'pending' || 'approved' => 'PROCESSING',
                  'success' || 'completed' => 'COMPLETED',
                  _ => tx.status.toUpperCase(),
                };
                final displayDate = isDeposit
                    ? (tx.completedAt ?? tx.approvedAt ?? tx.createdAt)
                    : (tx.updatedAt ?? tx.completedAt ?? tx.createdAt);
                return Card(
                  margin: const EdgeInsets.only(bottom: 10),
                  child: ListTile(
                    contentPadding: const EdgeInsets.all(14),
                    leading: Container(
                      width: 52,
                      height: 52,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        gradient: LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [
                            iconColor.withValues(alpha: 0.28),
                            iconColor.withValues(alpha: 0.10),
                          ],
                        ),
                        border: Border.all(
                          color: iconColor.withValues(alpha: 0.42),
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: iconColor.withValues(alpha: 0.12),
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
                            color: iconColor.withValues(alpha: 0.18),
                          ),
                          child: Icon(
                            isDeposit ? Icons.south_rounded : Icons.north_rounded,
                            color: iconColor,
                            size: 23,
                          ),
                        ),
                      ),
                    ),
                    title: Text(isDeposit ? 'Deposit' : 'Withdrawal', style: AppTextStyles.cardTitle),
                    subtitle: Text('${tx.method} - ${_formatDate(displayDate)}', style: AppTextStyles.bodySmall),
                    trailing: Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(
                          '${isDeposit ? '+' : ''}₹${tx.amount.toStringAsFixed(2)}',
                          style: AppTextStyles.points.copyWith(
                            color: isDeposit ? AppColors.success : AppColors.error,
                            fontSize: 15,
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                          decoration: BoxDecoration(
                            color: (isCompleted ? AppColors.success : AppColors.warning).withValues(alpha: 0.1),
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            statusLabel,
                            style: AppTextStyles.caption.copyWith(
                              color: isCompleted ? AppColors.success : AppColors.warning,
                              fontSize: 10,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              },
            );
          },
        ),
      ),
    );
  }

  String _formatDate(DateTime date) {
    final indiaDate = Formatters.indiaTime(date);
    final day = indiaDate.day.toString().padLeft(2, '0');
    final month = indiaDate.month.toString().padLeft(2, '0');
    return '$day/$month/${indiaDate.year}';
  }
}
