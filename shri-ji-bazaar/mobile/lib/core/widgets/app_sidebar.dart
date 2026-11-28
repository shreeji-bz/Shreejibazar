import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:go_router/go_router.dart';
import 'package:shri_ji_bazaar/core/theme/app_colors.dart';
import 'package:shri_ji_bazaar/core/theme/app_text_styles.dart';
import 'package:shri_ji_bazaar/core/routes/route_names.dart';
import '../../features/authentication/presentation/controllers/auth_controller.dart';

class AppSidebar extends StatelessWidget {
  const AppSidebar({super.key});

  @override
  Widget build(BuildContext context) {
    final auth = Provider.of<AuthController>(context, listen: false);
    final user = auth.user;

    return Drawer(
      backgroundColor: AppColors.background,
      child: Column(
        children: [
          // Header — logo + user identity + close
          SafeArea(
            bottom: false,
            child: Container(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 18),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFF130D05), Color(0xFF382400), Color(0xFF130D05)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                border: Border(bottom: BorderSide(color: AppColors.gold, width: 1.2)),
              ),
              child: Column(
                children: [
                  Align(
                    alignment: Alignment.centerRight,
                    child: IconButton(
                      onPressed: () => Navigator.pop(context),
                      tooltip: 'Close menu',
                      icon: Icon(Icons.close_rounded, color: AppColors.goldLight, size: 24),
                    ),
                  ),
                  Container(
                    width: 112,
                    height: 112,
                    padding: const EdgeInsets.all(4),
                    decoration: BoxDecoration(
                      color: const Color(0xFF100B04),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: AppColors.gold, width: 1.2),
                      boxShadow: [
                        BoxShadow(
                          color: AppColors.gold.withValues(alpha: 0.2),
                          blurRadius: 14,
                          offset: const Offset(0, 4),
                        ),
                      ],
                    ),
                    child: Image.asset(
                      'assets/logos/logo.webp',
                      fit: BoxFit.contain,
                      errorBuilder: (context, error, stackTrace) => Icon(
                        Icons.auto_awesome_rounded,
                        color: AppColors.goldLight,
                        size: 48,
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  // User identity, centered under the logo
                  Column(
                    children: [
                      Text(
                        user?.name ?? 'USER',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: Colors.white),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        user?.mobile ?? '',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 13, color: Colors.white70),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),

          // Menu items — grouped: navigate, money, profile, more
          Expanded(
            child: ListView(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
              children: [
                _SectionLabel('MENU'),
                _SidebarTile(
                  label: 'Home',
                  icon: Icons.home_rounded,
                  onTap: () {
                    Navigator.pop(context);
                    context.go(RouteNames.home);
                  },
                ),
                _SidebarTile(
                  label: 'Results',
                  icon: Icons.show_chart_rounded,
                  onTap: () {
                    Navigator.pop(context);
                    context.go(RouteNames.results);
                  },
                ),
                _SidebarTile(
                  label: 'My Plays',
                  icon: Icons.history_rounded,
                  onTap: () {
                    Navigator.pop(context);
                    context.go(RouteNames.myPlays);
                  },
                ),
                _SidebarTile(
                  label: 'Points',
                  icon: Icons.stars_rounded,
                  onTap: () {
                    Navigator.pop(context);
                    context.go(RouteNames.points);
                  },
                ),
                _SectionLabel('MONETARY'),
                _SidebarTile(
                  label: 'Wallet',
                  icon: Icons.account_balance_wallet_rounded,
                  onTap: () {
                    Navigator.pop(context);
                    context.go(RouteNames.wallet);
                  },
                ),
                _SidebarTile(
                  label: 'Add Money',
                  icon: Icons.account_balance_wallet_rounded,
                  onTap: () {
                    Navigator.pop(context);
                    context.push(RouteNames.deposit);
                  },
                ),
                _SidebarTile(
                  label: 'Withdraw',
                  icon: Icons.swap_vert_rounded,
                  onTap: () {
                    Navigator.pop(context);
                    context.push(RouteNames.withdraw);
                  },
                ),
                _SidebarTile(
                  label: 'Transactions',
                  icon: Icons.receipt_long_rounded,
                  onTap: () {
                    Navigator.pop(context);
                    context.push(RouteNames.paymentHistory);
                  },
                ),
                _SidebarTile(
                  label: 'Withdrawal History',
                  icon: Icons.history_rounded,
                  onTap: () {
                    Navigator.pop(context);
                    context.push(RouteNames.withdrawalHistory);
                  },
                ),
                _SectionLabel('PROFILE'),
                _SidebarTile(
                  label: 'Profile',
                  icon: Icons.person_rounded,
                  onTap: () {
                    Navigator.pop(context);
                    context.go(RouteNames.profile);
                  },
                ),
                _SidebarTile(
                  label: 'Notifications',
                  icon: Icons.notifications_rounded,
                  onTap: () {
                    Navigator.pop(context);
                    context.go(RouteNames.notifications);
                  },
                ),
                _SidebarTile(
                  label: 'Referrals',
                  icon: Icons.groups_rounded,
                  onTap: () {
                    Navigator.pop(context);
                    context.go(RouteNames.referrals);
                  },
                ),
                _SidebarTile(
                  label: 'Bonuses',
                  icon: Icons.card_giftcard_rounded,
                  onTap: () {
                    Navigator.pop(context);
                    context.go(RouteNames.bonuses);
                  },
                ),
                _SidebarTile(
                  label: 'Settings',
                  icon: Icons.settings_rounded,
                  onTap: () {
                    Navigator.pop(context);
                    context.push(RouteNames.settings);
                  },
                ),
                _SectionLabel('MORE'),
                _SidebarTile(
                  label: 'Support',
                  icon: Icons.headset_mic_rounded,
                  onTap: () {
                    Navigator.pop(context);
                    context.push(RouteNames.support);
                  },
                ),
                _SidebarTile(
                  label: 'About',
                  icon: Icons.info_rounded,
                  onTap: () {
                    Navigator.pop(context);
                    context.go(RouteNames.about);
                  },
                ),
                _SidebarTile(
                  label: 'Share Now',
                  icon: Icons.share_rounded,
                  onTap: () async {
                    Navigator.pop(context);
                    await _shareApp(context);
                  },
                ),
              ],
            ),
          ),

          // Referral Code section
          Container(
            margin: const EdgeInsets.fromLTRB(12, 0, 12, 8),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: AppColors.card,
              border: Border.all(color: AppColors.gold.withValues(alpha: 0.55), width: 1.2),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'YOUR REFERRAL CODE',
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 1,
                          color: AppColors.goldText,
                        ),
                      ),
                      const SizedBox(height: 4),
                      FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: Alignment.centerLeft,
                        child: Text(
                          user?.referralCode ?? '------',
                          style: AppTextStyles.cardTitle.copyWith(color: AppColors.textPrimary),
                        ),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  onPressed: () {
                    final code = user?.referralCode ?? '';
                    if (code.isNotEmpty) {
                      Clipboard.setData(ClipboardData(text: code));
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: const Text('Referral code copied'), backgroundColor: AppColors.goldDark),
                      );
                    }
                  },
                  icon: Icon(Icons.copy_rounded, size: 18, color: AppColors.goldText),
                  tooltip: 'Copy referral code',
                ),
              ],
            ),
          ),

          // Logout — same padding as menu tiles, no extra gap
          InkWell(
            onTap: () async {
              Navigator.pop(context);
              await auth.logout();
              if (context.mounted) {
                context.go(RouteNames.login);
              }
            },
            child: Container(
              margin: const EdgeInsets.symmetric(horizontal: 8),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
              decoration: BoxDecoration(
                color: AppColors.error.withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: AppColors.error.withValues(alpha: 0.2)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.logout_rounded, color: Colors.redAccent, size: 22),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Text('Logout', style: AppTextStyles.body.copyWith(color: Colors.redAccent, fontWeight: FontWeight.w700)),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _shareApp(BuildContext context) async {
    final auth = Provider.of<AuthController>(context, listen: false);
    final code = auth.user?.referralCode ?? '';
    // Deep-link so the invite opens the app (install from the store when not
    // installed) instead of the web register page.
    final link = 'shrijibazaar://register?ref=$code';

    await SharePlus.instance.share(
      ShareParams(
        text: 'Join Shri Ji Bazaar using my referral code $code and earn bonus points!\n\nRegister here: $link',
        subject: 'Join Shri Ji Bazaar',
      ),
    );
  }
}

class _SectionLabel extends StatelessWidget {
  final String text;
  const _SectionLabel(this.text);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 16, 14, 6),
      child: Row(
        children: [
          Container(
            width: 3,
            height: 12,
            decoration: BoxDecoration(color: AppColors.gold, borderRadius: BorderRadius.circular(2)),
          ),
          const SizedBox(width: 8),
          Text(
            text,
            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: AppColors.goldText, letterSpacing: 1.2),
          ),
        ],
      ),
    );
  }
}

class _SidebarTile extends StatelessWidget {
  final String label;
  final IconData icon;
  final VoidCallback onTap;

  const _SidebarTile({required this.label, required this.icon, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final location = GoRouterState.of(context).matchedLocation;
    const routeByLabel = {
      'Home': RouteNames.home,
      'Results': RouteNames.results,
      'My Plays': RouteNames.myPlays,
      'Points': RouteNames.points,
      'Wallet': RouteNames.wallet,
      'Add Money': RouteNames.deposit,
      'Withdraw': RouteNames.withdraw,
      'Transactions': RouteNames.paymentHistory,
      'Withdrawal History': RouteNames.withdrawalHistory,
      'Profile': RouteNames.profile,
      'Notifications': RouteNames.notifications,
      'Referrals': RouteNames.referrals,
      'Bonuses': RouteNames.bonuses,
      'Settings': RouteNames.settings,
      'Support': RouteNames.support,
      'About': RouteNames.about,
    };
    final selected = location == routeByLabel[label] ||
        (label == 'Home' && location == RouteNames.playGame);

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        margin: const EdgeInsets.symmetric(vertical: 2),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        decoration: BoxDecoration(
          color: selected ? AppColors.gold.withValues(alpha: 0.12) : Colors.transparent,
          borderRadius: BorderRadius.circular(12),
          border: selected ? Border.all(color: AppColors.gold.withValues(alpha: 0.32)) : null,
        ),
        child: Row(
          children: [
            Icon(icon, size: 22, color: selected ? AppColors.goldText : AppColors.textSecondary),
            const SizedBox(width: 14),
            Expanded(
              child: Text(
                label,
                style: AppTextStyles.body.copyWith(
                  color: selected ? AppColors.goldText : AppColors.textPrimary,
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
            const SizedBox(width: 4),
            Icon(
              selected ? Icons.circle : Icons.chevron_right_rounded,
              color: selected ? AppColors.goldText : AppColors.textMuted,
              size: selected ? 8 : 20,
            ),
          ],
        ),
      ),
    );
  }
}
