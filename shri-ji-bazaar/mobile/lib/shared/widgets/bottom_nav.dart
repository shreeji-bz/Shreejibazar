import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:shri_ji_bazaar/core/routes/route_names.dart';
import 'package:shri_ji_bazaar/core/constants/app_strings.dart';
import 'package:shri_ji_bazaar/core/theme/app_colors.dart';

class BottomNav extends StatelessWidget {
  final int currentIndex;

  const BottomNav({super.key, required this.currentIndex});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: AppColors.card,
        border: Border(top: BorderSide(color: AppColors.gold.withValues(alpha: 0.35))),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: AppColors.isDark ? 0.24 : 0.06),
            blurRadius: 12,
            offset: const Offset(0, -3),
          ),
        ],
      ),
      child: BottomNavigationBar(
        backgroundColor: AppColors.card,
        type: BottomNavigationBarType.fixed,
        elevation: 0,
        selectedItemColor: AppColors.goldText,
        unselectedItemColor: AppColors.textMuted,
        selectedLabelStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 11),
        unselectedLabelStyle: const TextStyle(fontWeight: FontWeight.w500, fontSize: 10),
        currentIndex: currentIndex,
        onTap: (index) {
          switch (index) {
            case 0:
              context.go(RouteNames.myPlays);
              break;
            case 1:
              context.go(RouteNames.wallet);
              break;
            case 2:
              context.go(RouteNames.home);
              break;
            case 3:
              context.go(RouteNames.results);
              break;
            case 4:
              context.go(RouteNames.referrals);
              break;
          }
        },
        items: [
          BottomNavigationBarItem(
            icon: Icon(Icons.history_rounded, color: AppColors.textSecondary),
            activeIcon: Icon(Icons.history, color: AppColors.goldText),
            label: AppStrings.myPlays,
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.account_balance_wallet_outlined, color: AppColors.textSecondary),
            activeIcon: Icon(Icons.account_balance_wallet, color: AppColors.goldText),
            label: 'Wallet',
          ),
          BottomNavigationBarItem(
            icon: _PlayIcon(isActive: false),
            activeIcon: _PlayIcon(isActive: true),
            label: 'Play',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.show_chart_rounded, color: AppColors.textSecondary),
            activeIcon: Icon(Icons.show_chart, color: AppColors.goldText),
            label: 'Chart',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.share_rounded, color: AppColors.textSecondary),
            activeIcon: Icon(Icons.share, color: AppColors.goldText),
            label: 'Refer & Earn',
          ),
        ],
      ),
    );
  }
}

class _PlayIcon extends StatelessWidget {
  final bool isActive;

  const _PlayIcon({required this.isActive});

  @override
  Widget build(BuildContext context) {
    final size = isActive ? 48.0 : 42.0;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: isActive ? AppColors.goldGradient : null,
        color: isActive ? null : AppColors.cardSecondary,
        border: isActive ? null : Border.all(color: AppColors.goldText.withValues(alpha: 0.65)),
        boxShadow: [
          BoxShadow(
            color: AppColors.gold.withValues(alpha: isActive ? 0.32 : 0.14),
            blurRadius: isActive ? 14 : 8,
            spreadRadius: isActive ? 2 : 0,
          ),
        ],
      ),
      child: Icon(
        Icons.play_arrow_rounded,
        color: isActive ? Colors.white : AppColors.goldText,
        size: isActive ? 34 : 28,
      ),
    );
  }
}
