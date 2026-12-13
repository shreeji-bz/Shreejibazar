import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';
import 'package:shri_ji_bazaar/core/theme/app_colors.dart';
import 'package:shri_ji_bazaar/core/theme/app_text_styles.dart';
import 'package:shri_ji_bazaar/core/routes/route_names.dart';
import 'package:shri_ji_bazaar/core/widgets/sidebar_toggle.dart';
import '../../../authentication/presentation/controllers/auth_controller.dart';
import '../controllers/profile_controller.dart';
import '../../../payments/presentation/controllers/payment_controller.dart';

class ProfilePage extends StatefulWidget {
  const ProfilePage({super.key});

  @override
  State<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends State<ProfilePage> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) context.read<PaymentController>().loadBalance();
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final controller = Provider.of<ProfileController>(context, listen: false);
    if (controller.status == ProfileStatus.initial && controller.profile == null) {
      controller.loadProfile();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        leading: const SidebarToggle(),
        title: const Text('Profile'),
        actions: [
          IconButton(
            onPressed: () => context.push(RouteNames.settings),
            icon: const Icon(Icons.settings_rounded),
            tooltip: 'Settings',
          ),
        ],
      ),
      body: SafeArea(
        child: Consumer<ProfileController>(
          builder: (context, profileController, _) {
            final name = profileController.displayName;
            final mobile = profileController.displayMobile;
            final email = profileController.displayEmail;
            final referralCode = profileController.displayReferralCode;
            final wallet = context.watch<PaymentController>();
            final points = wallet.availableBalance.toStringAsFixed(0);

            if (profileController.status == ProfileStatus.loading && profileController.profile == null) {
              return const Center(child: CircularProgressIndicator());
            }

            return SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  Container(
                    width: 96,
                    height: 96,
                    decoration: BoxDecoration(
                      color: AppColors.cardSecondary,
                      shape: BoxShape.circle,
                      border: Border.all(color: AppColors.gold, width: 2),
                      boxShadow: [
                        BoxShadow(
                          color: AppColors.gold.withValues(alpha: 0.16),
                          blurRadius: 16,
                          offset: const Offset(0, 5),
                        ),
                      ],
                    ),
                    child: Icon(Icons.person_rounded, size: 48, color: AppColors.goldText),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    name,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.headlineMedium?.copyWith(color: AppColors.textPrimary),
                  ),
                  const SizedBox(height: 4),
                  Text(mobile.isNotEmpty ? mobile : 'Player', style: Theme.of(context).textTheme.bodyMedium),
                  const SizedBox(height: 24),
                  Card(
                    child: Column(
                      children: [
                        _ProfileTile(icon: Icons.phone_rounded, label: 'Mobile', value: mobile.isNotEmpty ? mobile : '-'),
                        const Divider(height: 1),
                        _ProfileTile(icon: Icons.email_rounded, label: 'Email', value: email.isNotEmpty ? email : '-'),
                        const Divider(height: 1),
                        _ProfileTile(icon: Icons.card_membership_rounded, label: 'Referral Code', value: referralCode.isNotEmpty ? referralCode : '-'),
                        const Divider(height: 1),
                        _ProfileTile(icon: Icons.account_balance_wallet_rounded, label: 'Available Balance', value: '₹$points'),
                        if (wallet.pendingWithdrawal > 0)
                          _ProfileTile(icon: Icons.schedule, label: 'Processing Withdrawal', value: '₹${wallet.pendingWithdrawal.toStringAsFixed(0)}'),
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: () => context.push(RouteNames.settings),
                      icon: const Icon(Icons.edit_rounded),
                      label: const Text('Edit Profile'),
                    ),
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      onPressed: () async {
                        final confirmed = await showDialog<bool>(
                          context: context,
                          builder: (context) => AlertDialog(
                            title: const Text('Logout'),
                            content: const Text('Are you sure you want to logout?'),
                            actions: [
                              TextButton(onPressed: () => context.pop(false), child: const Text('Cancel')),
                              TextButton(onPressed: () => context.pop(true), child: const Text('Logout')),
                            ],
                          ),
                        );
                        if (confirmed == true && context.mounted) {
                          await context.read<AuthController>().logout();
                          context.go(RouteNames.login);
                        }
                      },
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AppColors.error,
                        side: BorderSide(color: AppColors.error.withValues(alpha: 0.6)),
                      ),
                      icon: const Icon(Icons.logout_rounded),
                      label: const Text('Logout'),
                    ),
                  ),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}

class _ProfileTile extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;

  const _ProfileTile({required this.icon, required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return ListTile(
      leading: Icon(icon, size: 22, color: AppColors.goldText),
      title: Text(label, style: AppTextStyles.caption),
      subtitle: Text(
        value,
        maxLines: 2,
        overflow: TextOverflow.ellipsis,
        style: AppTextStyles.body.copyWith(
          color: label == 'Points' ? AppColors.goldText : AppColors.textPrimary,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}
