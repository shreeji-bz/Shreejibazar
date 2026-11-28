import 'package:flutter/material.dart';
import '../theme/app_colors.dart';
import 'main_shell.dart';

class SidebarToggle extends StatelessWidget {
  const SidebarToggle({super.key});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: () => MainShell.toggleDrawer(context),
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.all(8),
        child: Icon(Icons.menu_rounded, color: AppColors.goldText, size: 26),
      ),
    );
  }
}
