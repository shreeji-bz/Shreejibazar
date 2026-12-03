import 'dart:async';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:shri_ji_bazaar/features/notifications/data/notification_preferences.dart';
import 'package:shri_ji_bazaar/features/settings/presentation/controllers/settings_controller.dart';
import 'package:shri_ji_bazaar/features/settings/data/datasources/settings_datasource.dart';
import 'package:shri_ji_bazaar/features/settings/data/repositories/settings_repository.dart';
import 'package:shri_ji_bazaar/features/settings/domain/usecases/get_settings.dart';
import 'package:shri_ji_bazaar/core/theme/app_colors.dart';
import 'package:shri_ji_bazaar/core/theme/app_text_styles.dart';
import 'package:shri_ji_bazaar/core/theme/theme_controller.dart';
import 'package:shri_ji_bazaar/core/widgets/sidebar_toggle.dart';
import 'package:shri_ji_bazaar/core/routes/route_names.dart';

class SettingsPage extends StatelessWidget {
  const SettingsPage({super.key});

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider(
      create: (_) => SettingsController(
        GetSettings(SettingsRepository(SettingsDatasource())),
        SettingsDatasource(),
      )..loadContact(),
      child: const _SettingsContent(),
    );
  }
}

class _SettingsContent extends StatefulWidget {
  const _SettingsContent();

  @override
  State<_SettingsContent> createState() => _SettingsContentState();
}

class _SettingsContentState extends State<_SettingsContent> {
  @override
  void initState() {
    super.initState();
    unawaited(NotificationPreferences.getEnabled());
  }

  Future<void> _setNotificationsEnabled(bool enabled) async {
    await NotificationPreferences.setEnabled(enabled);
  }

  Future<void> _openLegalLink(BuildContext context, String url, String title) async {
    final normalized = url.trim();
    final uri = Uri.tryParse(normalized);
    if (uri == null || !uri.hasScheme || (uri.scheme != 'https' && uri.scheme != 'http')) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('$title link is not configured. Contact support.'), backgroundColor: AppColors.error),
      );
      return;
    }
    if (!await launchUrl(uri, mode: LaunchMode.externalApplication) && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not open $title.'), backgroundColor: AppColors.error),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        leading: const SidebarToggle(),
        title: const Text('Settings'),
      ),
      body: SafeArea(
        child: Consumer2<ThemeController, SettingsController>(
          builder: (context, themeController, settings, _) {
            return ListView(
              padding: const EdgeInsets.all(16),
              children: [
                const _SettingsGroupLabel('PREFERENCES'),
                _SettingsTile(
                  icon: Icons.language_rounded,
                  title: 'Language',
                  subtitle: 'English (currently supported)',
                ),
                _SettingsTile(
                  icon: Icons.notifications_rounded,
                  title: 'In-app notifications',
                  trailing: ValueListenableBuilder<bool>(
                    valueListenable: NotificationPreferences.enabled,
                    builder: (context, enabled, _) => Switch(
                      value: enabled,
                      activeColor: AppColors.goldText,
                      onChanged: _setNotificationsEnabled,
                    ),
                  ),
                ),
                _SettingsTile(
                  icon: Icons.dark_mode_rounded,
                  title: 'Dark Theme',
                  subtitle: themeController.isDark ? 'On' : 'Off (light mode)',
                  trailing: Switch(
                    value: themeController.isDark,
                    activeColor: AppColors.goldText,
                    onChanged: themeController.setDark,
                  ),
                ),
                const SizedBox(height: 16),
                const _SettingsGroupLabel('INFORMATION'),
                _SettingsTile(
                  icon: Icons.info_outline_rounded,
                  title: 'About',
                  onTap: () => context.push(RouteNames.about),
                ),
                _SettingsTile(
                  icon: Icons.description_rounded,
                  title: 'Terms & Conditions',
                  onTap: () => _openLegalLink(context, settings.termsUrl, 'Terms & Conditions'),
                ),
                _SettingsTile(
                  icon: Icons.privacy_tip_rounded,
                  title: 'Privacy Policy',
                  onTap: () => _openLegalLink(context, settings.privacyUrl, 'Privacy Policy'),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _SettingsTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? subtitle;
  final Widget? trailing;
  final VoidCallback? onTap;

  const _SettingsTile({required this.icon, required this.title, this.subtitle, this.trailing, this.onTap});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      decoration: BoxDecoration(
        color: AppColors.card,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.border),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: AppColors.isDark ? 0.16 : 0.035),
            blurRadius: 8,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
        leading: Container(
          width: 52,
          height: 52,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                AppColors.gold.withValues(alpha: 0.28),
                AppColors.gold.withValues(alpha: 0.10),
              ],
            ),
            border: Border.all(color: AppColors.gold.withValues(alpha: 0.42)),
            boxShadow: [
              BoxShadow(
                color: AppColors.gold.withValues(alpha: 0.12),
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
                color: AppColors.gold.withValues(alpha: 0.18),
              ),
              child: Icon(icon, color: AppColors.goldText, size: 21),
            ),
          ),
        ),
        title: Text(title, style: AppTextStyles.cardTitle),
        subtitle: subtitle != null ? Text(subtitle!, style: AppTextStyles.bodySmall) : null,
        trailing: trailing ?? (onTap != null ? Icon(Icons.chevron_right_rounded, color: AppColors.goldText) : null),
        onTap: onTap,
      ),
    );
  }
}

class _SettingsGroupLabel extends StatelessWidget {
  final String label;

  const _SettingsGroupLabel(this.label);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 8, 4, 10),
      child: Text(
        label,
        style: TextStyle(
          color: AppColors.goldText,
          fontSize: 11,
          fontWeight: FontWeight.w800,
          letterSpacing: 1.2,
        ),
      ),
    );
  }
}
