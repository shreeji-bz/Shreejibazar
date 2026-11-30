import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shri_ji_bazaar/core/theme/app_colors.dart';
import 'package:shri_ji_bazaar/core/theme/app_text_styles.dart';
import 'package:shri_ji_bazaar/core/widgets/sidebar_toggle.dart';
import '../controllers/result_controller.dart';
import '../../domain/entities/result_entity.dart';

class ChartPage extends StatefulWidget {
  const ChartPage({super.key});

  @override
  State<ChartPage> createState() => _ChartPageState();
}

class _ChartPageState extends State<ChartPage> {
  static DateTime _marketTime(DateTime instant) =>
      instant.toUtc().add(const Duration(hours: 5, minutes: 30));

  DateTime _selectedDate = _marketTime(DateTime.now());

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(_loadResults());
    });
  }

  Future<void> _loadResults() async {
    final controller = Provider.of<ResultController>(context, listen: false);
    final from = DateTime(_selectedDate.year, _selectedDate.month, 1);
    final to = DateTime(_selectedDate.year, _selectedDate.month + 1, 0);
    await controller.loadResults(from: _dateKey(from), to: _dateKey(to));
  }

  String _dateKey(DateTime date) =>
      '${date.year.toString().padLeft(4, '0')}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}';

  String _getMonthName(DateTime date) {
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return months[date.month - 1];
  }

  Future<void> _selectMonth(BuildContext context) async {
    final now = _marketTime(DateTime.now());
    final initialDate = DateTime(_selectedDate.year, _selectedDate.month);
    final picked = await showDatePicker(
      context: context,
      initialDate: initialDate,
      firstDate: DateTime(2020),
      lastDate: now,
      helpText: 'Select Month',
      builder: (context, child) {
        return Theme(
          data: Theme.of(context).copyWith(
            colorScheme: Theme.of(context).colorScheme.copyWith(
              primary: AppColors.goldDark,
              surface: AppColors.card,
              onSurface: AppColors.textPrimary,
            ),
          ),
          child: child!,
        );
      },
    );

    if (picked != null && mounted) {
      setState(() {
        _selectedDate = DateTime(picked.year, picked.month);
      });
      unawaited(_loadResults());
    }
  }

  Map<int, Map<String, String>> _buildChartData(List<ResultEntity> results) {
    final data = <int, Map<String, String>>{};
    for (final result in results) {
      final resultDate = _marketTime(result.resultTime);
      if (resultDate.year != _selectedDate.year || resultDate.month != _selectedDate.month) continue;

      final day = resultDate.day;
      final market = result.gameName;

      if (!data.containsKey(day)) {
        data[day] = {};
      }

      // Keep the last result for each market on each day
      data[day]![market] = result.result;
    }

    return data;
  }

  @override
  Widget build(BuildContext context) {
    final daysInMonth = DateTime(_selectedDate.year, _selectedDate.month + 1, 0).day;

    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        top: true,
        bottom: false,
        child: Column(
          children: [
          // Header
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            decoration: BoxDecoration(
              color: AppColors.card,
              border: Border(bottom: BorderSide(color: AppColors.border)),
            ),
            child: Row(
              children: [
                const SidebarToggle(),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Chart',
                    style: AppTextStyles.heading.copyWith(fontSize: 22),
                  ),
                ),
                Text(
                  'MARKET RESULTS',
                  style: AppTextStyles.caption.copyWith(
                    color: AppColors.goldText,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.8,
                  ),
                ),
              ],
            ),
          ),

          // Month/Year selector with search
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
            decoration: BoxDecoration(
              color: AppColors.card,
              border: Border(bottom: BorderSide(color: AppColors.border)),
            ),
            child: Row(
              children: [
                Expanded(
                  child: InkWell(
                    onTap: () => _selectMonth(context),
                    borderRadius: BorderRadius.circular(8),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                      decoration: BoxDecoration(
                        border: Border.all(color: AppColors.border),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text(
                              _getMonthName(_selectedDate),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: AppTextStyles.body.copyWith(fontWeight: FontWeight.w600),
                            ),
                          ),
                          Icon(Icons.arrow_drop_down_rounded, color: AppColors.textSecondary),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: InkWell(
                    onTap: () => _selectMonth(context),
                    borderRadius: BorderRadius.circular(8),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                      decoration: BoxDecoration(
                        border: Border.all(color: AppColors.border),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text(
                              '${_selectedDate.year}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: AppTextStyles.body.copyWith(fontWeight: FontWeight.w600),
                            ),
                          ),
                          Icon(Icons.arrow_drop_down_rounded, color: AppColors.textSecondary),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Container(
                  width: 48,
                  height: 48,
                  decoration: BoxDecoration(
                    color: AppColors.cardSecondary,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: AppColors.border),
                  ),
                  child: IconButton(
                    onPressed: _loadResults,
                    icon: Icon(Icons.search_rounded, color: AppColors.textPrimary, size: 22),
                  ),
                ),
              ],
            ),
          ),

          // Chart title
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 10),
            child: Row(
              children: [
                Icon(Icons.calendar_month_rounded, color: AppColors.goldText, size: 20),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    '${_getMonthName(_selectedDate)} ${_selectedDate.year}',
                    style: AppTextStyles.sectionHeading,
                  ),
                ),
                if (MediaQuery.of(context).size.width >= 380)
                  Text('Swipe to view markets', style: AppTextStyles.caption.copyWith(color: AppColors.textMuted)),
                if (MediaQuery.of(context).size.width < 380)
                  Icon(Icons.swipe_rounded, size: 18, color: AppColors.textMuted),
              ],
            ),
          ),

          // Chart table
          Expanded(
            child: Consumer<ResultController>(
              builder: (context, controller, _) {
                if (controller.isLoading && controller.results.isEmpty) {
                  return Center(child: CircularProgressIndicator(color: AppColors.goldDark));
                }
                if (controller.errorMessage != null && controller.results.isEmpty) {
                  return Center(child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Text(controller.errorMessage!, textAlign: TextAlign.center, style: TextStyle(color: AppColors.textSecondary)),
                  ));
                }
                final chartData = _buildChartData(controller.results);
                final markets = chartData.values
                    .expand((day) => day.keys)
                    .toSet()
                    .toList()
                  ..sort();
                return LayoutBuilder(
                  builder: (context, constraints) {
                    const dateColumnWidth = 52.0;
                    final availableTableWidth = constraints.maxWidth - 16;
                    final minimumWidth = dateColumnWidth + 80.0 * markets.length;
                    final tableWidth = availableTableWidth < minimumWidth ? minimumWidth : availableTableWidth;
                    final marketColumnWidth = markets.isEmpty ? 64.0 : (tableWidth - dateColumnWidth) / markets.length;

                    return Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  child: SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: SizedBox(
                      width: tableWidth,
                      child: SingleChildScrollView(
                        child: Column(
                    children: [
                      // Header row
                      Container(
                        decoration: BoxDecoration(
                          color: AppColors.cardSecondary,
                          border: Border.all(color: AppColors.border),
                          borderRadius: const BorderRadius.vertical(top: Radius.circular(10)),
                        ),
                        child: Row(
                          children: [
                            Container(
                              width: dateColumnWidth,
                              padding: const EdgeInsets.symmetric(vertical: 12),
                              alignment: Alignment.center,
                              decoration: BoxDecoration(
                                border: Border(right: BorderSide(color: AppColors.border)),
                              ),
                              child: Text('DATE', style: AppTextStyles.caption.copyWith(color: AppColors.goldText, fontWeight: FontWeight.w800, fontSize: 10, letterSpacing: 0.4), textAlign: TextAlign.center),
                            ),
                            ...markets.map((market) {
                              return Container(
                                width: marketColumnWidth,
                                padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 2),
                                alignment: Alignment.center,
                                decoration: BoxDecoration(
                                  border: Border(right: BorderSide(color: AppColors.border.withValues(alpha: 0.55))),
                                ),
                                child: Text(market, style: AppTextStyles.caption.copyWith(color: AppColors.textPrimary, fontWeight: FontWeight.w800, fontSize: 10), textAlign: TextAlign.center),
                              );
                            }),
                          ],
                        ),
                      ),

                      // Data rows
                      ListView.builder(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        itemCount: daysInMonth,
                        itemBuilder: (context, index) {
                          final day = index + 1;
                          final dayData = chartData[day] ?? {};

                          return Container(
                            decoration: BoxDecoration(
                              color: day.isEven ? AppColors.card.withValues(alpha: 0.45) : AppColors.background,
                              border: Border(
                                left: BorderSide(color: AppColors.border.withValues(alpha: 0.55)),
                                right: BorderSide(color: AppColors.border.withValues(alpha: 0.55)),
                                bottom: BorderSide(color: AppColors.border.withValues(alpha: 0.55), width: 0.5),
                              ),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: dateColumnWidth,
                                  padding: const EdgeInsets.symmetric(vertical: 10),
                                  alignment: Alignment.center,
                                  decoration: BoxDecoration(
                                    color: AppColors.cardSecondary,
                                    border: Border(right: BorderSide(color: AppColors.border.withValues(alpha: 0.65))),
                                  ),
                                  child: Text(day.toString().padLeft(2, '0'), style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: AppColors.textPrimary), textAlign: TextAlign.center),
                                ),
                                ...markets.map((market) {
                                  final value = dayData[market];
                                  final bgColor = value != null
                                      ? AppColors.gold.withValues(alpha: AppColors.isDark ? 0.22 : 0.14)
                                      : Colors.transparent;
                                  final textColor = value != null
                                      ? AppColors.goldText
                                      : AppColors.textSecondary;

                                  return Container(
                                    width: marketColumnWidth,
                                    padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 2),
                                    alignment: Alignment.center,
                                    decoration: BoxDecoration(
                                      border: Border(right: BorderSide(color: AppColors.border.withValues(alpha: 0.45), width: 0.5)),
                                      color: bgColor,
                                    ),
                                    child: Text(value ?? '--', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontWeight: value == null ? FontWeight.w500 : FontWeight.w800, fontSize: 13, color: textColor), textAlign: TextAlign.center),
                                  );
                                }),
                              ],
                            ),
                          );
                        },
                      ),
                    ],
                        ),
                      ),
                    ),
                  ),
                );
                  },
                );
              },
            ),
          ),
          ],
        ),
      ),
    );
  }
}
