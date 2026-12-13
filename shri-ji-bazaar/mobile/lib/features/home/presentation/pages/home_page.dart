import 'dart:async';
import '../../../settings/presentation/controllers/settings_controller.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:shri_ji_bazaar/core/theme/app_colors.dart';
import 'package:shri_ji_bazaar/core/theme/app_text_styles.dart';
import 'package:shri_ji_bazaar/core/routes/route_names.dart';
import '../../../../core/widgets/sidebar_toggle.dart';
import '../../../../core/network/api_service.dart';
import '../../domain/entities/banner_entity.dart';
import '../../domain/entities/game_entity.dart';
import '../../../payments/presentation/controllers/payment_controller.dart';

class HomePage extends StatefulWidget {
  const HomePage({super.key});

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  int _currentBanner = 0;
  Timer? _refreshTimer;

  final ApiService _api = ApiService();
  List<GameEntity> _allGames = [];
  List<dynamic> _bannerRaw = []; // direct /banners fetch (hero fallback)
  bool _loading = true;
  bool _loadFailed = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _loadData();
    });
    _startTimer();
  }

  @override
  void dispose() {
    _refreshTimer?.cancel();
    super.dispose();
  }

  Future<void> _loadData() async {
    final controller = Provider.of<PaymentController>(context, listen: false);
    // Load wallet/header data alongside the games and banners instead of
    // waiting for one network group before starting the next.
    await Future.wait([
      controller.loadBalance(),
      _loadAllData(),
    ]);
  }

  void _startTimer() {
    _refreshTimer = Timer.periodic(const Duration(seconds: 30), (_) {
      if (mounted) setState(() {});
    });
  }

  Future<void> _loadAllData() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        _api.get('/games'),
        _api.get('/banners', queryParameters: {'status': 'active'}).catchError((_) => <dynamic>[]),
      ]);

      final gamesData = results[0] as List<dynamic>? ?? <dynamic>[];

      // Focus: the 8 playable markets. Inactive games (admin-deactivated or
      // leftover test rows) stay out of the player app entirely — admins
      // manage them in the admin panel.
      final games = gamesData
          .where((g) => (g['status'] ?? 'active').toString() == 'active')
          .map((g) {
            final m = g as Map;
            final lastResult = m['last_result'] ?? m['lastResult'];
            final lastResultAt = m['last_result_at'] ?? m['lastResultAt'];
            final playConfig = m['play_config'] ?? m['playConfig'];
            return GameEntity(
              id: m['id'] as String,
              name: m['name'] as String,
              slug: m['slug'] as String,
              description: m['description'] as String? ?? '',
              image: m['image'] as String? ?? '',
              // The games API maps database snake_case columns to the
              // GameEntity camelCase fields (openingTime/closingTime).
              // Accept both shapes so schedule values reach the cards.
              openingTime: (m['opening_time'] ?? m['openingTime'] ?? '').toString(),
              closingTime: (m['closing_time'] ?? m['closingTime'] ?? '').toString(),
              resultTime: (m['result_time'] ?? m['resultTime'] ?? '').toString(),
              status: m['status'] as String? ?? 'active',
              isPopular: m['is_popular'] as bool? ?? false,
              sortOrder: m['sort_order'] as int? ?? 0,
              createdAt: m['created_at'] is String ? DateTime.parse(m['created_at'] as String) : DateTime.now(),
              updatedAt: m['updated_at'] is String ? DateTime.parse(m['updated_at'] as String) : DateTime.now(),
              lastResult: lastResult == null ? null : lastResult.toString(),
              lastResultAt: lastResultAt == null ? null : lastResultAt.toString(),
              playConfig: playConfig is Map ? Map<String, dynamic>.from(playConfig) : null,
            );
          })
          .toList()
        ..sort((a, b) => a.sortOrder.compareTo(b.sortOrder));

      if (mounted) {
        setState(() {
          _bannerRaw = results[1] as List<dynamic>;
          _allGames = games;
          _loading = false;
          _loadFailed = false;
        });
      }
    } catch (e) {
      // Backend unreachable (offline / dropped USB tunnel): stop the spinner
      // and surface a retry banner instead of an empty, silent page.
      if (mounted) {
        setState(() {
          _loading = false;
          _loadFailed = true;
        });
      }
    }
  }

  Future<void> _openContact(bool whatsapp) async {
    final settings = context.read<SettingsController>();
    try {
      await settings.loadContact();
      if (!mounted) return;
      final value = (whatsapp ? settings.whatsApp : settings.telegram).trim();
      final target = whatsapp
          ? value.replaceAll(RegExp(r'[^0-9]'), '')
          : value.replaceFirst(RegExp(r'^(@|https?://t.me/)'), '');
      if (target.isNotEmpty) {
        final uri = Uri.parse(whatsapp ? 'https://wa.me/$target' : 'https://t.me/$target');
        if (await launchUrl(uri, mode: LaunchMode.externalApplication)) return;
      }
    } catch (_) {
      // Show a retryable error below.
    }
    if (mounted) ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Contact unavailable. Please try again later.')),
    );
  }

  Future<void> _openBanner(BannerEntity banner) async {
    final action = banner.action.trim().toLowerCase();
    final value = banner.actionValue.trim();
    if (action.isEmpty || value.isEmpty) return;

    if (action == 'game' || action == 'play_game') {
      final game = _allGames.where((item) => item.id == value || item.slug == value).firstOrNull;
      if (game == null) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('This game is unavailable.')));
      } else {
        _onPlayGame(game.id, game.name);
      }
      return;
    }

    if (action == 'web' || action == 'url' || action == 'external_url' || action == 'link') {
      final candidate = Uri.tryParse(value.contains('://') ? value : 'https://$value');
      if (candidate == null || !{'http', 'https'}.contains(candidate.scheme)) return;
      if (await canLaunchUrl(candidate)) {
        await launchUrl(candidate, mode: LaunchMode.externalApplication);
      }
      return;
    }

    if (action == 'deep_link' || action == 'deeplink' || action == 'internal') {
      final target = Uri.tryParse(value.startsWith('/') ? value : '/$value');
      if (target == null) return;
      const allowedPaths = {
        RouteNames.home, RouteNames.playGame, RouteNames.results, RouteNames.myPlays,
        RouteNames.wallet, RouteNames.deposit, RouteNames.withdraw, RouteNames.paymentHistory,
        RouteNames.withdrawalHistory, RouteNames.bonuses, RouteNames.referrals,
        RouteNames.notifications, RouteNames.profile, RouteNames.support, RouteNames.settings,
        RouteNames.about,
      };
      if (!allowedPaths.contains(target.path)) return;
      if (target.path == RouteNames.playGame) {
        final gameId = target.queryParameters['gameId'];
        if (gameId == null || gameId.isEmpty) return;
        context.push(RouteNames.playGame, extra: {'gameId': gameId});
      } else {
        context.push(target.toString());
      }
    }
  }

  /// "05:50 PM" style clock from an HH:MM(:SS) time-of-day string.
  String _formatClock(String? timeStr) {
    if (timeStr == null || timeStr.isEmpty) return '';
    final minutes = _minutesSinceMidnight(timeStr);
    if (minutes == null) return timeStr;
    final hour = minutes ~/ 60;
    final minute = minutes % 60;
    final period = hour >= 12 ? 'PM' : 'AM';
    final hour12 = hour % 12 == 0 ? 12 : hour % 12;
    return '$hour12:${minute.toString().padLeft(2, '0')} $period';
  }

  /// Returns Upcoming, Closed, or null when the game can be played.
  /// Supports schedules that continue past midnight (for example 10 PM–1 AM).
  String? _scheduleMessage(GameEntity game, DateTime now) {
    final opening = _minutesSinceMidnight(game.openingTime);
    final closing = _minutesSinceMidnight(game.closingTime);
    // Fail closed if a schedule is missing or malformed. An unparseable time
    // must never make a game playable all day by accident.
    if (opening == null || closing == null || opening == closing) return 'Upcoming';

    final current = now.hour * 60 + now.minute;
    final isOpen = opening < closing
        ? current >= opening && current < closing
        : current >= opening || current < closing;
    if (isOpen) return null;

    // For overnight windows, the time between closing and the next opening
    // is Closed; the time before today's opening is Upcoming.
    final isUpcoming = opening < closing
        ? current < opening
        : current >= closing && current < opening;
    return isUpcoming ? 'Upcoming' : 'Closed';
  }

  int? _minutesSinceMidnight(String value) {
    final match = RegExp(r'^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$', caseSensitive: false).firstMatch(value.trim());
    if (match == null) return null;
    final hour = int.tryParse(match.group(1)!);
    final minute = int.tryParse(match.group(2)!);
    final period = match.group(3)?.toUpperCase();
    if (hour == null || minute == null || minute > 59) return null;
    if (period != null) {
      if (hour < 1 || hour > 12) return null;
      final hour24 = (hour % 12) + (period == 'PM' ? 12 : 0);
      return hour24 * 60 + minute;
    }
    if (hour > 23) return null;
    return hour * 60 + minute;
  }

  void _onPlayGame(String gameId, String gameName) {
    // Open the full Play Game screen for this specific game.
    context.push(RouteNames.playGame, extra: {'gameId': gameId, 'gameName': gameName});
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Consumer<PaymentController>(
          builder: (context, wallet, _) {
            return RefreshIndicator(
              onRefresh: _loadData,
              child: ListView(
                padding: EdgeInsets.zero,
                children: [
                  _buildHeader(context, wallet),
                  const SizedBox(height: 12),
                  if (_loading) const LinearProgressIndicator(),
                  if (_loadFailed)
                    _UnreachableBanner(onRetry: _loadData),
                  _buildBannerCarousel(_bannerEntities()),
                  const SizedBox(height: 16),
                  _buildActionButtons(),
                  const SizedBox(height: 16),
                  _buildGamesSection(),
                  const SizedBox(height: 80),
                ],
              ),
            );
          },
        ),
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: _loadData,
        backgroundColor: AppColors.goldDark,
        shape: const CircleBorder(),
        child: const Icon(Icons.refresh_rounded, color: Colors.white, size: 22),
      ),
    );
  }

  Widget _buildHeader(BuildContext context, PaymentController controller) {
    final points = controller.availableBalance.toStringAsFixed(0);
    final compact = MediaQuery.sizeOf(context).width < 380;
    return Container(
      padding: EdgeInsets.symmetric(horizontal: compact ? 8 : 12, vertical: 10),
      decoration: BoxDecoration(
        color: AppColors.card,
        border: Border(bottom: BorderSide(color: AppColors.border)),
      ),
      child: Row(
        children: [
          const SidebarToggle(),
          const SizedBox(width: 8),
          // App logo in the top bar
          ClipRRect(
            borderRadius: BorderRadius.circular(8),
            child: Image.asset(
              'assets/logos/logo.webp',
              width: 36,
              height: 36,
              fit: BoxFit.cover,
              // New asset registration won't show until a rebuild; this keeps
              // the top bar usable (gold circle) instead of a pink error box.
              errorBuilder: (context, error, stackTrace) => Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(color: AppColors.gold, borderRadius: BorderRadius.circular(8)),
                child: Icon(Icons.shield_rounded, color: Colors.white, size: 18),
              ),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              'SHREE JI BAZAR',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: AppTextStyles.appName.copyWith(
                color: AppColors.goldText,
                fontSize: compact ? 14 : 17,
                letterSpacing: compact ? 1 : 1.6,
              ),
            ),
          ),
          const SizedBox(width: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
            decoration: BoxDecoration(
              color: AppColors.gold.withValues(alpha: 0.15),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: AppColors.gold.withValues(alpha: 0.3)),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text('₹ ', style: TextStyle(color: AppColors.gold, fontSize: 16, fontWeight: FontWeight.bold)),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 72),
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(
                      '$points',
                      style: TextStyle(color: AppColors.textPrimary, fontSize: 15, fontWeight: FontWeight.bold),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  /// Map the direct /banners response to the display model.
  List<BannerEntity> _bannerEntities() {
    final local = <BannerEntity>[
      for (final raw in _bannerRaw)
        if (raw is Map)
          BannerEntity(
            id: (raw['id'] ?? '').toString(),
            title: (raw['title'] ?? '').toString(),
            image: (raw['image'] ?? '').toString(),
            description: (raw['description'] ?? '').toString(),
            action: (raw['action'] ?? '').toString(),
            actionValue: (raw['action_value'] ?? raw['actionValue'] ?? '').toString(),
            sortOrder: (raw['sort_order'] ?? raw['sortOrder'] ?? 0) as int? ?? 0,
          ),
    ]..sort((a, b) => a.sortOrder.compareTo(b.sortOrder));
    return local;
  }

  Widget _buildBannerCarousel(List<BannerEntity> banners) {
    final bannerHeight = ((MediaQuery.sizeOf(context).width - 24) / 2.2)
        .clamp(132.0, 180.0)
        .toDouble();
    if (banners.isEmpty) {
      return Container(
        margin: const EdgeInsets.symmetric(horizontal: 12),
        height: bannerHeight,
        decoration: BoxDecoration(
          color: AppColors.card,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.border),
        ),
        child: Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(Icons.image_outlined, size: 48, color: AppColors.gold.withValues(alpha: 0.3)),
              const SizedBox(height: 8),
              Text('No banners available', style: TextStyle(color: AppColors.textMuted, fontSize: 14)),
            ],
          ),
        ),
      );
    }

    return Column(
      children: [
        SizedBox(
          height: bannerHeight,
          child: PageView.builder(
            itemCount: banners.length,
            onPageChanged: (index) {
              setState(() => _currentBanner = index);
            },
            itemBuilder: (context, index) {
              final banner = banners[index];
              final hasImage = banner.image.isNotEmpty;
              return Container(
                margin: const EdgeInsets.symmetric(horizontal: 12),
                decoration: BoxDecoration(
                  color: AppColors.card,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: AppColors.border),
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(16),
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () => _openBanner(banner),
                    child: hasImage
                        ? Image.network(
                            banner.image,
                            height: bannerHeight,
                            width: double.infinity,
                            fit: BoxFit.contain,
                            errorBuilder: (context, error, stack) => _buildBannerFallback(banner),
                          )
                        : _buildBannerFallback(banner),
                  ),
                ),
              );
            },
          ),
        ),
        if (banners.length > 1)
          Padding(
            padding: const EdgeInsets.only(top: 12, bottom: 4),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: List.generate(banners.length, (index) {
                return AnimatedContainer(
                  duration: const Duration(milliseconds: 300),
                  margin: const EdgeInsets.symmetric(horizontal: 4),
                  width: _currentBanner == index ? 20 : 8,
                  height: 8,
                  decoration: BoxDecoration(
                    color: _currentBanner == index ? AppColors.gold : AppColors.border,
                    borderRadius: BorderRadius.circular(4),
                  ),
                );
              }),
            ),
          ),
      ],
    );
  }

  Widget _buildActionButtons() {
    return Column(
      children: [
        Row(
          children: [
            Expanded(
              child: _ActionButton(
                label: 'Customer support',
                backgroundColor: AppColors.goldDark,
                textColor: Colors.white,
                icon: Icons.message_rounded,
                onTap: () => _openContact(true),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: _ActionButton(
                label: 'Telegram',
                backgroundColor: AppColors.cardTertiary,
                textColor: AppColors.goldText,
                icon: Icons.telegram_rounded,
                onTap: () => _openContact(false),
              ),
            ),
          ],
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(
              child: _ActionButton(
                label: 'Withdraw',
                backgroundColor: AppColors.cardTertiary,
                textColor: AppColors.goldText,
                icon: Icons.arrow_upward_rounded,
                onTap: () => context.push(RouteNames.withdraw),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: _ActionButton(
                label: 'Add Money',
                backgroundColor: AppColors.goldDark,
                textColor: Colors.white,
                icon: Icons.account_balance_wallet_rounded,
                onTap: () => context.push(RouteNames.deposit),
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildGamesSection() {
    if (_allGames.isEmpty) {
      return _buildEmptyMarketCard('No Games Available', 'COMING SOON', AppColors.warning);
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Text('GAMES & SCHEDULE', style: AppTextStyles.sectionHeading),
        ),
        const SizedBox(height: 10),
        ...List.generate(_allGames.length, (index) {
          final game = _allGames[index];
          return _buildGameCard(game);
        }),
      ],
    );
  }

  Widget _buildGameCard(GameEntity game) {
    final fallbackIcon = Icon(_gameIcon(game.name), color: Colors.white, size: 24);
    final imageUrl = game.image.trim();
    final isActive = game.status.toLowerCase() == 'active';
    final scheduleMessage = _scheduleMessage(game, DateTime.now());
    final canPlay = isActive && scheduleMessage == null;
    final playLabel = !isActive ? 'Soon' : (scheduleMessage ?? 'Play');
    final openTime = _formatClock(game.openingTime);
    final closeTime = _formatClock(game.closingTime);
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: AppColors.card,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        children: [
          ListTile(
            leading: Container(
              width: 48,
              height: 48,
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  colors: [Color(0xFF8A5A00), Color(0xFFD89B18)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.all(Radius.circular(12)),
              ),
              clipBehavior: Clip.antiAlias,
              child: imageUrl.isEmpty
                  ? fallbackIcon
                  : Image.network(
                      imageUrl,
                      fit: BoxFit.contain,
                      excludeFromSemantics: true,
                      errorBuilder: (_, __, ___) => fallbackIcon,
                    ),
            ),
            title: Text(game.name.toUpperCase(), style: AppTextStyles.cardTitle),
            subtitle: Row(
              children: [
                Container(
                  width: 8,
                  height: 8,
                  decoration: BoxDecoration(
                    color: AppColors.goldText,
                    shape: BoxShape.circle,
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  game.status.toUpperCase(),
                  style: AppTextStyles.bodySmall.copyWith(
                    color: AppColors.goldText,
                  ),
                ),
              ],
            ),
            trailing: ElevatedButton(
              onPressed: canPlay ? () => _onPlayGame(game.id, game.name) : null,
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.goldDark,
                disabledBackgroundColor: AppColors.border,
                disabledForegroundColor: AppColors.textSecondary,
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              ),
              child: Text(playLabel, style: const TextStyle(fontSize: 13)),
            ),
          ),
          Container(
            margin: const EdgeInsets.fromLTRB(14, 0, 14, 14),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: AppColors.gold.withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.gold.withValues(alpha: 0.2)),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'OPENS',
                        style: AppTextStyles.caption.copyWith(color: AppColors.goldText, fontWeight: FontWeight.w700, letterSpacing: 0.8),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        openTime.isEmpty ? '--' : openTime,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTextStyles.body.copyWith(color: AppColors.textPrimary, fontWeight: FontWeight.w700),
                      ),
                    ],
                  ),
                ),
                Container(width: 1, height: 32, color: AppColors.gold.withValues(alpha: 0.3)),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text(
                        'CLOSES',
                        style: AppTextStyles.caption.copyWith(color: AppColors.goldText, fontWeight: FontWeight.w700, letterSpacing: 0.8),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        closeTime.isEmpty ? '--' : closeTime,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        textAlign: TextAlign.end,
                        style: AppTextStyles.body.copyWith(color: AppColors.textPrimary, fontWeight: FontWeight.w700),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBannerFallback(BannerEntity banner) {
    return Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          colors: [Color(0xFF130D05), Color(0xFF382400), Color(0xFF130D05)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
      ),
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            banner.title,
            style: AppTextStyles.bannerTitle.copyWith(color: AppColors.goldLight),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          if (banner.description.isNotEmpty)
            Text(
              banner.description,
              style: AppTextStyles.body.copyWith(color: Colors.white70, fontSize: 13),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
        ],
      ),
    );
  }

  Widget _buildEmptyMarketCard(String label, String status, Color statusColor) {
    return Container(
      height: 120,
      width: double.infinity,
      decoration: BoxDecoration(gradient: AppColors.goldGradient),
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            label,
            style: AppTextStyles.bannerTitle,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          if (status.isNotEmpty)
            Text(
              status,
              style: AppTextStyles.body.copyWith(color: Colors.white70, fontSize: 13),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
        ],
      ),
    );
  }

  IconData _gameIcon(String name) {
    switch (name.toLowerCase()) {
      case 'lucky 7':
        return Icons.casino_rounded;
      case 'golden wheel':
        return Icons.circle_rounded;
      case 'diamond rush':
        return Icons.diamond_rounded;
      case 'royal flush':
        return Icons.emoji_events_rounded;
      case 'mega draw':
        return Icons.star_rounded;
      case 'lucky star':
        return Icons.auto_awesome_rounded;
      default:
        return Icons.casino_rounded;
    }
  }
}

/// Shown at the top of the home page when the last data load failed (e.g. the
/// backend is unreachable / USB tunnel dropped). Gives the user an explicit
/// reason + a retry action instead of a silent empty page.
class _UnreachableBanner extends StatelessWidget {
  final VoidCallback onRetry;
  const _UnreachableBanner({required this.onRetry});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.error.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.error.withValues(alpha: 0.4)),
      ),
      child: Row(
        children: [
          Icon(Icons.cloud_off_rounded, color: AppColors.error, size: 22),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Can’t reach the server',
                  style: TextStyle(color: AppColors.error, fontSize: 13, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 2),
                Text(
                  'Check your connection and try again.',
                  style: TextStyle(color: AppColors.textSecondary, fontSize: 12),
                ),
              ],
            ),
          ),
          TextButton(
            onPressed: onRetry,
            style: TextButton.styleFrom(
              foregroundColor: AppColors.error,
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              minimumSize: const Size(44, 36),
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            ),
            child: const Text('Retry', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
          ),
        ],
      ),
    );
  }
}

class _ActionButton extends StatelessWidget {
  final String label;
  final Color backgroundColor;
  final Color textColor;
  final IconData icon;
  final VoidCallback onTap;

  const _ActionButton({
    required this.label,
    required this.backgroundColor,
    required this.textColor,
    required this.icon,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 12),
        decoration: BoxDecoration(
          color: backgroundColor,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, color: textColor, size: 18),
            const SizedBox(width: 6),
            Flexible(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  label,
                  maxLines: 1,
                  style: TextStyle(color: textColor, fontWeight: FontWeight.w700, fontSize: 14),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
