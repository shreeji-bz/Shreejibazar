import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';
import 'package:shri_ji_bazaar/core/theme/app_colors.dart';
import 'package:shri_ji_bazaar/core/theme/app_text_styles.dart';
import 'package:shri_ji_bazaar/core/utils/formatters.dart';
import 'package:shri_ji_bazaar/core/routes/route_names.dart';
import '../../../../core/widgets/sidebar_toggle.dart';
import '../controllers/payment_controller.dart';

class WalletPage extends StatefulWidget {
  const WalletPage({super.key});

  @override
  State<WalletPage> createState() => _WalletPageState();
}

class _WalletPageState extends State<WalletPage> {
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadData();
    });
  }

  Future<void> _loadData() async {
    if (!mounted) return;
    setState(() => _isLoading = true);
    try {
      final controller = context.read<PaymentController>();
      await controller.loadHistory();
    } catch (e) {
      debugPrint('WalletPage load error: $e');
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: Consumer<PaymentController>(
        builder: (context, paymentController, _) {
          final available = paymentController.availableBalance;
          final pending = paymentController.pendingWithdrawal;
          final total = paymentController.totalBalance;
          final history = paymentController.history;

          return SafeArea(
            child: _isLoading
                ? const Center(child: CircularProgressIndicator())
                : SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Top bar
                  Row(
                    children: [
                      const SidebarToggle(),
                      const Spacer(),
                      Text(
                        'SHREE JI BAZAR',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                          color: AppColors.goldText,
                          letterSpacing: 1.2,
                        ),
                      ),
                      const Spacer(),
                      Text(
                        '₹ ${available.toStringAsFixed(0)}',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                          color: AppColors.goldText,
                        ),
                      ),
                    ],
                  ),

                  const SizedBox(height: 20),

                  // Spendable balance
                  Center(
                    child: Column(
                      children: [
                        Text('Available Balance', style: AppTextStyles.body.copyWith(color: AppColors.textSecondary)),
                        const SizedBox(height: 8),
                        Text('₹ ${available.toStringAsFixed(0)}', style: AppTextStyles.heading.copyWith(fontSize: 32, color: AppColors.goldText)),
                      ],
                    ),
                  ),

                  const SizedBox(height: 24),

                  // Available / Pending-Withdrawal cards.
                  //  Available  = spendable/withdrawable now.
                  //  Pending    = reserved for open withdrawal requests.
                  Row(
                    children: [
                      Expanded(
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
                          decoration: BoxDecoration(
                            color: AppColors.gold.withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(color: AppColors.gold.withValues(alpha: 0.35)),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('Total incl. reserved', style: AppTextStyles.bodySmall.copyWith(color: AppColors.goldText, fontWeight: FontWeight.w600)),
                              const SizedBox(height: 8),
                              Text('₹ ${total.toStringAsFixed(0)}', style: AppTextStyles.cardTitle.copyWith(color: AppColors.goldText)),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
                          decoration: BoxDecoration(
                            color: (pending > 0 ? AppColors.gold : AppColors.textMuted).withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(color: (pending > 0 ? AppColors.gold : AppColors.border).withValues(alpha: 0.4)),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('Processing Withdrawal', style: AppTextStyles.bodySmall.copyWith(color: pending > 0 ? AppColors.goldText : AppColors.textMuted, fontWeight: FontWeight.w600)),
                              const SizedBox(height: 8),
                              Text('₹ ${pending.toStringAsFixed(0)}', style: AppTextStyles.cardTitle.copyWith(color: pending > 0 ? AppColors.goldText : AppColors.textMuted)),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),

                  const SizedBox(height: 24),

                  // Operation buttons
                  Text('Operation', style: AppTextStyles.heading.copyWith(fontSize: 18)),
                  const SizedBox(height: 12),
                  GridView.count(
                    crossAxisCount: 2,
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    crossAxisSpacing: 12,
                    mainAxisSpacing: 12,
                    childAspectRatio: 1.75,
                    children: [
                      _WalletAction(
                        label: 'Add Money',
                        icon: Icons.account_balance_wallet_rounded,
                        onTap: () => context.push(RouteNames.deposit),
                      ),
                      _WalletAction(
                        label: 'Withdraw',
                        icon: Icons.payments_rounded,
                        onTap: () => context.push(RouteNames.withdraw),
                      ),
                      _WalletAction(
                        label: 'Withdrawal History',
                        icon: Icons.history_rounded,
                        onTap: () => context.push(RouteNames.withdrawalHistory),
                      ),
                      _WalletAction(
                        label: 'All Transactions',
                        icon: Icons.receipt_long_rounded,
                        onTap: () => context.push(RouteNames.paymentHistory),
                      ),
                    ],
                  ),

                  const SizedBox(height: 24),

                  // Transaction History
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('Transaction History', style: AppTextStyles.heading.copyWith(fontSize: 18)),
                      TextButton(onPressed: () => context.push(RouteNames.paymentHistory), child: Text('See All', style: AppTextStyles.bodySmall.copyWith(color: AppColors.goldText))),
                    ],
                  ),
                  const SizedBox(height: 12),

                  if (history.isEmpty)
                    Container(
                      padding: const EdgeInsets.all(32),
                      decoration: BoxDecoration(
                        color: AppColors.cardSecondary,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: AppColors.border),
                      ),
                      child: Center(child: Text('No transactions yet', style: AppTextStyles.body.copyWith(color: AppColors.textSecondary))),
                    )
                  else
                    ...history.map((tx) => _TransactionTile(tx: tx)),

                  const SizedBox(height: 80),
                ],
              ),
            ),
          );
        },
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: () {
          context.read<PaymentController>().loadHistory();
        },
        backgroundColor: AppColors.goldDark,
        shape: const CircleBorder(),
        child: const Icon(Icons.refresh_rounded, color: Colors.white, size: 22),
      ),
    );
  }
}

class _WalletAction extends StatelessWidget {
  final String label;
  final IconData icon;
  final VoidCallback onTap;

  const _WalletAction({required this.label, required this.icon, required this.onTap});

  @override
  Widget build(BuildContext context) => InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
          decoration: BoxDecoration(
            color: AppColors.cardSecondary,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.border),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 30, color: AppColors.goldText),
              const SizedBox(height: 8),
              Text(label, textAlign: TextAlign.center, maxLines: 2, overflow: TextOverflow.ellipsis,
                  style: AppTextStyles.body.copyWith(fontWeight: FontWeight.w600, color: AppColors.textPrimary)),
            ],
          ),
        ),
      );
}

class _TransactionTile extends StatelessWidget {
  final dynamic tx;
  const _TransactionTile({required this.tx});

  @override
  Widget build(BuildContext context) {
    final isDeposit = tx.type == 'deposit';
    final amount = (tx.amount as num?)?.toDouble() ?? 0.0;
    final transactionColor = isDeposit ? AppColors.goldText : AppColors.error;
    final displayDate = isDeposit
        ? (tx.completedAt ?? tx.approvedAt ?? tx.createdAt)
        : (tx.updatedAt ?? tx.completedAt ?? tx.createdAt);

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.cardSecondary,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.border),
      ),
      child: Row(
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
                  transactionColor.withValues(alpha: 0.28),
                  transactionColor.withValues(alpha: 0.10),
                ],
              ),
              border: Border.all(
                color: transactionColor.withValues(alpha: 0.42),
                width: 1,
              ),
              boxShadow: [
                BoxShadow(
                  color: transactionColor.withValues(alpha: 0.12),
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
                  color: transactionColor.withValues(alpha: 0.18),
                ),
                child: Icon(
                  isDeposit
                      ? Icons.south_rounded
                      : Icons.north_rounded,
                  color: transactionColor,
                  size: 23,
                ),
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  tx.type?.toString().toUpperCase() ?? 'TRANSACTION',
                  style: AppTextStyles.cardTitle.copyWith(fontSize: 14),
                ),
                const SizedBox(height: 4),
                Text(_formatDate(displayDate), style: AppTextStyles.bodySmall),
              ],
            ),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                '₹ ${amount.toStringAsFixed(2)}',
                style: AppTextStyles.points.copyWith(
                  color: transactionColor,
                  fontSize: 15,
                ),
              ),
              const SizedBox(height: 4),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: transactionColor.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(
                  '${isDeposit ? '+' : '−'} ₹ ${amount.toStringAsFixed(2)}',
                  style: AppTextStyles.bodySmall.copyWith(color: transactionColor, fontWeight: FontWeight.w600),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  String _formatDate(DateTime date) {
    final indiaDate = Formatters.indiaTime(date);
    final month = _monthName(indiaDate.month);
    final hour = indiaDate.hour > 12 ? indiaDate.hour - 12 : (indiaDate.hour == 0 ? 12 : indiaDate.hour);
    final minute = indiaDate.minute.toString().padLeft(2, '0');
    final period = indiaDate.hour >= 12 ? 'PM' : 'AM';
    return '$month ${indiaDate.day}, $hour:$minute $period';
  }

  String _monthName(int month) {
    const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return names[month - 1];
  }
}
