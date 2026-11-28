import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';
import 'package:shri_ji_bazaar/core/theme/app_colors.dart';
import 'package:shri_ji_bazaar/core/theme/app_text_styles.dart';
import 'package:shri_ji_bazaar/core/theme/theme_controller.dart';
import 'package:shri_ji_bazaar/core/widgets/sidebar_toggle.dart';
import 'package:shri_ji_bazaar/core/routes/route_names.dart';

class SettingsPage extends StatelessWidget {
  const SettingsPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        leading: const SidebarToggle(),
        title: const Text('Settings'),
      ),
      body: SafeArea(
        child: Consumer<ThemeController>(
          builder: (context, themeController, _) {
            final language = 'English';
            final notificationsEnabled = true;

            return ListView(
              padding: const EdgeInsets.all(16),
              children: [
                const _SettingsGroupLabel('PREFERENCES'),
                _SettingsTile(
                  icon: Icons.language_rounded,
                  title: 'Language',
                  subtitle: language,
                  onTap: () => _showLanguageDialog(context),
                ),
                _SettingsTile(
                  icon: Icons.notifications_rounded,
                  title: 'Notifications',
                  trailing: Switch(
                    value: notificationsEnabled,
                    activeColor: AppColors.goldText,
                    onChanged: (value) {},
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
                  onTap: () => _showPrivacyDialog(context),
                ),
                _SettingsTile(
                  icon: Icons.privacy_tip_rounded,
                  title: 'Privacy Policy',
                  onTap: () => _showPrivacyDialog(context),
                ),
              ],
            );
          },
        ),
      ),
    );
  }

  void _showLanguageDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) {
        return AlertDialog(
          title: const Text('Select Language'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: ['English', 'Hindi', 'Gujarati'].map((lang) {
              return RadioListTile<String>(
                title: Text(lang),
                value: lang,
                groupValue: lang == 'English' ? lang : null,
                onChanged: (value) {
                  if (value != null) context.pop();
                },
              );
            }).toList(),
          ),
        );
      },
    );
  }

  void _showPrivacyDialog(BuildContext context) {
    showAboutDialog(
      context: context,
      applicationName: 'Shri Ji Bazaar',
      applicationVersion: '1.0.0',
      applicationIcon: Icon(Icons.casino_rounded, color: AppColors.goldText, size: 48),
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
          width: 40,
          height: 40,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: AppColors.gold.withValues(alpha: 0.12),
            borderRadius: BorderRadius.circular(11),
            border: Border.all(color: AppColors.gold.withValues(alpha: 0.25)),
          ),
          child: Icon(icon, color: AppColors.goldText, size: 21),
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
