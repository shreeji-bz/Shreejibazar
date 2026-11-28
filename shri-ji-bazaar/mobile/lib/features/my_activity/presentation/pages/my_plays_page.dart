import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shri_ji_bazaar/core/constants/app_strings.dart';
import 'package:shri_ji_bazaar/core/theme/app_colors.dart';
import 'package:shri_ji_bazaar/core/theme/app_text_styles.dart';
import 'package:shri_ji_bazaar/core/widgets/sidebar_toggle.dart';
import '../controllers/activity_controller.dart';

class MyPlaysPage extends StatefulWidget {
  const MyPlaysPage({super.key});

  @override
  State<MyPlaysPage> createState() => _MyPlaysPageState();
}

class _MyPlaysPageState extends State<MyPlaysPage> {
  Timer? _refreshTimer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<ActivityController>().loadActivities();
    });
    _refreshTimer = Timer.periodic(const Duration(seconds: 15), (_) {
      if (mounted) context.read<ActivityController>().loadActivities();
    });
  }

  @override
  void dispose() {
    _refreshTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        leading: const SidebarToggle(),
        title: const Text(AppStrings.myPlays),
        actions: [
          IconButton(
            tooltip: 'Refresh plays',
            onPressed: () => context.read<ActivityController>().loadActivities(),
            icon: const Icon(Icons.refresh_rounded),
          ),
        ],
      ),
      body: SafeArea(
        child: Consumer<ActivityController>(
          builder: (context, activityController, _) {
            final activities = activityController.activities;

            if (activityController.isLoading && activities.isEmpty) {
              return const Center(child: CircularProgressIndicator());
            }

            if (activityController.errorMessage != null && activities.isEmpty) {
              return Center(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.cloud_off_rounded, size: 48),
                      const SizedBox(height: 12),
                      Text(activityController.errorMessage!, textAlign: TextAlign.center),
                      const SizedBox(height: 12),
                      FilledButton(
                        onPressed: () => activityController.loadActivities(),
                        child: const Text('Try again'),
                      ),
                    ],
                  ),
                ),
              );
            }

            if (activities.isEmpty) {
              return Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(Icons.history_rounded, size: 64, color: Theme.of(context).colorScheme.primary.withValues(alpha: 0.3)),
                    const SizedBox(height: 16),
                    Text('No plays yet', style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 8),
                    Text('Start playing games to see your activity here.',
                        style: Theme.of(context).textTheme.bodySmall, textAlign: TextAlign.center),
                  ],
                ),
              );
            }

            return RefreshIndicator(
              onRefresh: () => activityController.loadActivities(),
              child: ListView.builder(
              padding: const EdgeInsets.all(16),
              itemCount: activities.length,
              itemBuilder: (context, index) {
                final activity = activities[index];
                final isPositive = activity.pointsChange >= 0;
                final changeColor = isPositive ? AppColors.goldText : AppColors.error;
                return Card(
                  margin: const EdgeInsets.only(bottom: 12),
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Row(
                      children: [
                        Container(
                          width: 44,
                          height: 44,
                          decoration: BoxDecoration(
                            color: changeColor.withValues(alpha: 0.15),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Icon(
                            isPositive ? Icons.trending_up_rounded : Icons.trending_down_rounded,
                            color: changeColor,
                          ),
                        ),
                        const SizedBox(width: 16),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                activity.gameName ?? activity.description,
                                style: AppTextStyles.cardTitle,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                              const SizedBox(height: 4),
                              Text(
                                '${(activity.playType ?? activity.activityType).toUpperCase()}  ·  ${activity.selection ?? ''}',
                                style: AppTextStyles.bodySmall,
                              ),
                              if (activity.roundNumber?.isNotEmpty == true) ...[
                                const SizedBox(height: 2),
                                Text('Round ${activity.roundNumber}', style: AppTextStyles.bodySmall),
                              ],
                              const SizedBox(height: 6),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                decoration: BoxDecoration(
                                  color: (activity.status == 'won' ? AppColors.success : activity.status == 'lost' ? AppColors.error : AppColors.goldText).withValues(alpha: 0.12),
                                  borderRadius: BorderRadius.circular(20),
                                ),
                                child: Text(
                                  (activity.status ?? 'active').toUpperCase(),
                                  style: TextStyle(
                                    color: activity.status == 'won' ? AppColors.success : activity.status == 'lost' ? AppColors.error : AppColors.goldText,
                                    fontSize: 10,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 8),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Text(
                              '₹${activity.stake ?? activity.pointsChange.abs()}',
                              style: AppTextStyles.points.copyWith(color: AppColors.textPrimary, fontSize: 15),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              activity.createdAt.toLocal().toString().substring(0, 16),
                              style: AppTextStyles.bodySmall.copyWith(fontSize: 10),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
            );
          },
        ),
      ),
    );
  }
}
