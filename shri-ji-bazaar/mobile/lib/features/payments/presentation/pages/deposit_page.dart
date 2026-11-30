import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';
import 'package:shri_ji_bazaar/core/routes/route_names.dart';
import 'package:shri_ji_bazaar/core/theme/app_colors.dart';
import 'package:shri_ji_bazaar/core/theme/app_text_styles.dart';
import 'package:shri_ji_bazaar/core/widgets/sidebar_toggle.dart';
import '../controllers/payment_controller.dart';


class DepositPage extends StatelessWidget {
  const DepositPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        leading: const SidebarToggle(),
        title: const Text('Add Money'),
        backgroundColor: AppColors.card,
        foregroundColor: AppColors.textPrimary,
        elevation: 0,
      ),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 560),
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
              child: const _RechargeForm(),
            ),
          ),
        ),
      ),
    );
  }
}

const _AMOUNT_CHIPS = [50, 100, 200, 300, 500, 1000, 5000, 10000];


class _RechargeForm extends StatefulWidget {
  const _RechargeForm();

  @override
  State<_RechargeForm> createState() => _RechargeFormState();
}

class _RechargeFormState extends State<_RechargeForm> {
  final _formKey = GlobalKey<FormState>();
  final _amountController = TextEditingController();
  int? _selectedChip;

  @override
  void dispose() {
    _amountController.dispose();
    super.dispose();
  }

  void _pickChip(int value) {
    setState(() {
      _selectedChip = value;
      _amountController.text = value.toString();
    });
  }


  @override
  Widget build(BuildContext context) {
    final amountText = _amountController.text.trim();
    final amount = double.tryParse(amountText);
    final valid = amount != null && amount >= 20 && amount == amount.roundToDouble();

    return Form(
      key: _formKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // ---- Amount ----
          Text('Enter Amount (Min 20)', style: AppTextStyles.bodySmall),
          const SizedBox(height: 8),
          TextFormField(
            controller: _amountController,
            keyboardType: TextInputType.number,
            decoration: const InputDecoration(
              hintText: 'Amount',
              border: OutlineInputBorder(),
              contentPadding: EdgeInsets.symmetric(horizontal: 14, vertical: 14),
            ),
            onChanged: (v) =>
                setState(() => _selectedChip = _AMOUNT_CHIPS
                    .firstWhere((c) => c.toString() == v.trim(), orElse: () => -1)),
            validator: (value) {
              if (value == null || value.isEmpty) return 'Enter amount';
              final a = double.tryParse(value);
              if (a == null || a <= 0) return 'Enter a valid amount';
              if (a < 20) return 'Minimum recharge is ₹20';
              return null;
            },
          ),
          const SizedBox(height: 12),
          // ---- Quick amount chips ----
          Column(
            children: [
              for (final row in [
                _AMOUNT_CHIPS.sublist(0, 4),
                _AMOUNT_CHIPS.sublist(4),
              ])
                Row(
                  children: [
                    for (final value in row) ...[
                      Expanded(
                        child: Padding(
                          padding: const EdgeInsets.all(4),
                          child: InkWell(
                            onTap: () => _pickChip(value),
                            borderRadius: BorderRadius.circular(8),
                            child: Container(
                              alignment: Alignment.center,
                              padding: const EdgeInsets.symmetric(vertical: 12),
                              decoration: BoxDecoration(
                                color: _selectedChip == value
                                    ? AppColors.goldDark
                                    : AppColors.cardSecondary,
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(
                                  color: _selectedChip == value
                                      ? AppColors.gold
                                      : AppColors.border,
                                ),
                              ),
                              child: Text(
                                '₹$value',
                                style: TextStyle(
                                  color: _selectedChip == value
                                      ? Colors.white
                                      : AppColors.textSecondary,
                                  fontWeight: FontWeight.w700,
                                  fontSize: 14,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
            ],
          ),
          const SizedBox(height: 16),
          // ---- Actions ----
          Consumer<PaymentController>(
            builder: (context, paymentController, _) {
              final isLoading = paymentController.isProcessing;
              final errorMessage = paymentController.error;
              return Column(
                children: [
                  if (errorMessage != null)
                    Container(
                      margin: const EdgeInsets.only(bottom: 16),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: AppColors.error.withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AppColors.error),
                      ),
                      child: Text(
                          errorMessage,
                          style: AppTextStyles.body.copyWith(color: AppColors.error)),
                    ),
                  // Primary: Live Payment via the IMB gateway (in-app WebView,
                  // real charge through the live gateway key).
                  SizedBox(
                    width: double.infinity,
                    height: 52,
                    child: ElevatedButton.icon(
                      onPressed: (valid && !isLoading)
                          ? () async {
                              if (!_formKey.currentState!.validate()) return;
                              final res =
                                  await paymentController.initiateImbPayment(amount);
                              if (res == null) return; // error already surfaced
                              if (!context.mounted) return;
                              context.push(RouteNames.imbPayment,
                                  extra: {
                                    'paymentUrl': res['paymentUrl'],
                                    'depositId': res['depositId'],
                                    'amount': amount,
                                  });
                            }
                          : null,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.goldDark,
                        shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10)),
                      ),
                      icon: const Icon(Icons.bolt_rounded, color: Colors.white),
                      label: const Text('Live Payment',
                          style: TextStyle(
                              fontSize: 16, fontWeight: FontWeight.w700)),
                    ),
                  ),
                ],
              );
            },
          ),
        ],
      ),
    );
  }
}
