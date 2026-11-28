import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import 'package:shri_ji_bazaar/core/theme/app_colors.dart';
import 'package:shri_ji_bazaar/core/theme/app_text_styles.dart';
import 'package:shri_ji_bazaar/core/widgets/sidebar_toggle.dart';
import '../controllers/referral_controller.dart';

class ReferralsPage extends StatefulWidget {
  const ReferralsPage({super.key});

  @override
  State<ReferralsPage> createState() => _ReferralsPageState();
}

class _ReferralsPageState extends State<ReferralsPage> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        context.read<ReferralController>().loadReferralData();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        leading: const SidebarToggle(),
        title: const Text('Referrals'),
      ),
      body: SafeArea(
        child: Consumer<ReferralController>(
          builder: (context, referralController, _) {
            final referralCode = referralController.referralCode ??
                (referralController.loading ? 'Loading…' : 'Unavailable');

            return SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 600),
                  child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(
                        colors: [Color(0xFF130D05), Color(0xFF382400), Color(0xFF130D05)],
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: AppColors.gold, width: 1.2),
                      boxShadow: [
                        BoxShadow(
                          color: AppColors.gold.withValues(alpha: 0.16),
                          blurRadius: 18,
                          offset: const Offset(0, 7),
                        ),
                      ],
                    ),
                    child: Column(
                      children: [
                        Text('Your Referral Code', style: AppTextStyles.body.copyWith(color: AppColors.goldLight, fontWeight: FontWeight.w600)),
                        const SizedBox(height: 12),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
                          decoration: BoxDecoration(
                            color: Colors.black.withValues(alpha: 0.3),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: AppColors.gold.withValues(alpha: 0.5)),
                          ),
                          child: FittedBox(
                            fit: BoxFit.scaleDown,
                            child: Text(
                              referralCode,
                              style: AppTextStyles.display.copyWith(color: AppColors.goldLight, letterSpacing: 4),
                            ),
                          ),
                        ),
                        const SizedBox(height: 16),
                        LayoutBuilder(
                          builder: (context, constraints) {
                            final buttons = [
                              ElevatedButton.icon(
                                onPressed: referralController.referralCode == null
                                    ? null
                                    : () {
                                  final code = referralController.referralCode;
                                  if (code != null && code.isNotEmpty) {
                                    Clipboard.setData(ClipboardData(text: code));
                                    if (mounted) {
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        SnackBar(content: const Text('Referral code copied!'), backgroundColor: AppColors.goldDark),
                                      );
                                    }
                                  }
                                },
                                icon: const Icon(Icons.copy_rounded, size: 18),
                                label: const Text('Copy Code'),
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: AppColors.card,
                                  foregroundColor: AppColors.goldText,
                                  elevation: 0,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(10),
                                    side: BorderSide(color: AppColors.gold.withValues(alpha: 0.4)),
                                  ),
                                ),
                              ),
                              ElevatedButton.icon(
                                onPressed: referralController.referralCode == null
                                    ? null
                                    : referralController.shareReferralLink,
                                icon: const Icon(Icons.share_rounded, size: 18),
                                label: const Text('Share'),
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: AppColors.card,
                                  foregroundColor: AppColors.goldText,
                                  elevation: 0,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(10),
                                    side: BorderSide(color: AppColors.gold.withValues(alpha: 0.4)),
                                  ),
                                ),
                              ),
                            ];

                            if (constraints.maxWidth < 320) {
                              return Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [buttons[0], const SizedBox(height: 10), buttons[1]],
                              );
                            }
                            return Row(
                              children: [
                                Expanded(child: buttons[0]),
                                const SizedBox(width: 10),
                                Expanded(child: buttons[1]),
                              ],
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),
                  LayoutBuilder(
                    builder: (context, constraints) {
                      final referralCard = _StatCard(
                        icon: Icons.people_rounded,
                        label: 'Referrals',
                        value: '${referralController.totalReferrals}',
                      );
                      final pointsCard = _StatCard(
                        icon: Icons.stars_rounded,
                        label: 'Points Earned',
                        value: '${referralController.totalPointsEarned}',
                      );
                      if (constraints.maxWidth < 300) {
                        return Column(
                          children: [referralCard, const SizedBox(height: 10), pointsCard],
                        );
                      }
                      final cardWidth = (constraints.maxWidth - 12) / 2;
                      return Wrap(
                        spacing: 12,
                        runSpacing: 12,
                        children: [
                          SizedBox(width: cardWidth, child: referralCard),
                          SizedBox(width: cardWidth, child: pointsCard),
                        ],
                      );
                    },
                  ),
                  const SizedBox(height: 24),
                  Text('How It Works', style: AppTextStyles.sectionHeading),
                  const SizedBox(height: 12),
                  _StepItem(step: 1, title: 'Share your code', desc: 'Send your referral code to friends.'),
                  _StepItem(step: 2, title: 'Friend registers', desc: 'Your friend signs up using your code.'),
                  _StepItem(step: 3, title: 'Earn bonus points', desc: 'Both of you get bonus points instantly.'),
                ],
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;

  const _StatCard({required this.icon, required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 16),
        child: Column(
          children: [
            Icon(icon, size: 28, color: AppColors.goldText),
            const SizedBox(height: 8),
            Text(value, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppTextStyles.points),
            Text(label, textAlign: TextAlign.center, maxLines: 2, style: AppTextStyles.caption),
          ],
        ),
      ),
    );
  }
}

class _StepItem extends StatelessWidget {
  final int step;
  final String title;
  final String desc;

  const _StepItem({required this.step, required this.title, required this.desc});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.cardSecondary,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.border),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 32,
            height: 32,
            decoration: BoxDecoration(
              color: AppColors.gold.withValues(alpha: 0.14),
              border: Border.all(color: AppColors.gold.withValues(alpha: 0.35)),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Center(child: Text('$step', style: AppTextStyles.sectionHeading.copyWith(fontSize: 14))),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: AppTextStyles.cardTitle),
                Text(desc, style: AppTextStyles.bodySmall),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
