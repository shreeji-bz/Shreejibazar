import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';
import '../../features/authentication/presentation/controllers/auth_controller.dart';
import '../../features/splash/presentation/pages/splash_page.dart';
import '../../features/splash/presentation/pages/maintenance_page.dart';
import '../../features/authentication/presentation/pages/login_page.dart';
import '../../features/authentication/presentation/pages/register_page.dart';
import '../../features/authentication/presentation/pages/forgot_password_page.dart';
import '../../features/home/presentation/pages/home_page.dart';
import '../../features/results/presentation/pages/chart_page.dart';
import '../../features/my_activity/presentation/pages/my_plays_page.dart';
import '../../features/payments/presentation/pages/wallet_page.dart';
import '../../features/payments/presentation/pages/deposit_page.dart';
import '../../features/payments/presentation/pages/withdraw_page.dart';
import '../../features/payments/presentation/pages/payment_history_page.dart';
import '../../features/payments/presentation/pages/withdrawal_history_page.dart';
import '../../features/payments/presentation/pages/imb_payment_page.dart';
import '../../features/bonuses/presentation/pages/bonuses_page.dart';
import '../../features/games/presentation/pages/play_game_page.dart';
import '../../features/referrals/presentation/pages/referrals_page.dart';
import '../../features/notifications/presentation/pages/notifications_page.dart';
import '../../features/profile/presentation/pages/profile_page.dart';
import '../../features/support/presentation/pages/support_page.dart';
import '../../features/settings/presentation/pages/settings_page.dart';
import '../../features/settings/presentation/pages/about_page.dart';
import '../routes/route_names.dart';
import '../widgets/main_shell.dart';

final GlobalKey<NavigatorState> navigatorKey = GlobalKey<NavigatorState>(debugLabel: 'shriJiNavigator');
GoRouter? _appRouter;

GoRouter routerFor(BuildContext context) => _appRouter ??= createRouter(context);

void openReferralRegistration(String referralCode) {
  final encodedCode = Uri.encodeQueryComponent(referralCode);
  _appRouter?.go('${RouteNames.register}?ref=$encodedCode');
}

class AppRouter extends ChangeNotifier {
  final GoRouter _router;

  AppRouter(this._router);

  GoRouter get value => _router;
}

GoRouter createRouter(BuildContext context) {
  final authController = Provider.of<AuthController>(context, listen: false);
  return GoRouter(
    initialLocation: RouteNames.splash,
    navigatorKey: navigatorKey,
    // Re-run redirects immediately when login/logout changes auth state.
    refreshListenable: authController,
    redirect: (context, state) {
      if (state.matchedLocation == RouteNames.maintenance) return null;
      final isLoggedIn = authController.isAuthenticated;
      final isAuthRoute = state.matchedLocation == RouteNames.login ||
          state.matchedLocation == RouteNames.register ||
          state.matchedLocation == RouteNames.forgotPassword ||
          state.matchedLocation == RouteNames.splash;

      if (!isLoggedIn && !isAuthRoute) return RouteNames.login;
      if (isLoggedIn && isAuthRoute && state.matchedLocation != RouteNames.splash) return RouteNames.home;
      return null;
    },
    routes: [
      GoRoute(path: RouteNames.splash, builder: (_, __) => const SplashPage()),
      GoRoute(path: RouteNames.maintenance, builder: (_, __) => const MaintenancePage()),
      GoRoute(path: RouteNames.login, builder: (_, __) => const LoginPage()),
      GoRoute(
        path: RouteNames.register,
        builder: (_, state) => RegisterPage(
          initialReferralCode: state.uri.queryParameters['ref'],
        ),
      ),
      GoRoute(path: RouteNames.forgotPassword, builder: (_, __) => const ForgotPasswordPage()),
      ShellRoute(
        builder: (context, state, child) => MainShell(child: child),
        routes: [
          GoRoute(path: RouteNames.home, builder: (_, __) => const HomePage()),
          GoRoute(
            path: RouteNames.playGame,
            builder: (context, state) {
              final extra = state.extra as Map<String, dynamic>? ?? {};
              final gameId = extra['gameId'] as String? ?? '';
              return PlayGamePage(gameId: gameId);
            },
          ),
          GoRoute(path: RouteNames.results, builder: (_, __) => const ChartPage()),
          GoRoute(path: RouteNames.myPlays, builder: (_, __) => const MyPlaysPage()),
          GoRoute(path: RouteNames.wallet, builder: (_, __) => const WalletPage()),
          GoRoute(path: RouteNames.deposit, builder: (_, __) => const DepositPage()),
          GoRoute(path: RouteNames.withdraw, builder: (_, __) => const WithdrawPage()),
          GoRoute(path: RouteNames.paymentHistory, builder: (_, __) => const PaymentHistoryPage()),
          GoRoute(path: RouteNames.withdrawalHistory, builder: (_, __) => const WithdrawalHistoryPage()),
          GoRoute(path: RouteNames.bonuses, builder: (_, __) => const BonusesPage()),
          GoRoute(path: RouteNames.referrals, builder: (_, __) => const ReferralsPage()),
          GoRoute(path: RouteNames.notifications, builder: (_, __) => const NotificationsPage()),
          GoRoute(path: RouteNames.profile, builder: (_, __) => const ProfilePage()),
          GoRoute(path: RouteNames.support, builder: (_, __) => const SupportPage()),
          GoRoute(path: RouteNames.settings, builder: (_, __) => const SettingsPage()),
          GoRoute(path: RouteNames.about, builder: (_, __) => const AboutPage()),
        ],
      ),
      GoRoute(
        path: RouteNames.imbPayment,
        builder: (context, state) {
          final extra = state.extra as Map<String, dynamic>? ?? {};
          final paymentUrl = extra['paymentUrl'] as String? ?? '';
          final depositId = extra['depositId'] as String? ?? '';
          final amount = (extra['amount'] as num?)?.toDouble() ?? 0.0;

          if (paymentUrl.isEmpty || depositId.isEmpty) {
            return Scaffold(
              appBar: AppBar(title: const Text('Payment')),
              body: const Center(child: Text('Invalid payment request')),
            );
          }

          return ImbPaymentPage(paymentUrl: paymentUrl, depositId: depositId, amount: amount);
        },
      ),
    ],
  );
}
