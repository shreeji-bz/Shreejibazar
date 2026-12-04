import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:provider/provider.dart';
import 'package:shri_ji_bazaar/features/home/presentation/controllers/home_controller.dart';
import 'package:shri_ji_bazaar/features/points/data/datasources/points_datasource.dart';
import 'package:shri_ji_bazaar/features/points/data/repositories/points_repository.dart';
import 'package:shri_ji_bazaar/features/points/domain/usecases/get_wallet.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/theme_controller.dart';
import 'core/routes/app_routes.dart';
import 'core/config/supabase_config.dart';
import 'features/authentication/presentation/controllers/auth_controller.dart';
import 'features/my_activity/presentation/controllers/activity_controller.dart';
import 'features/my_activity/domain/usecases/get_user_activities.dart';
import 'features/my_activity/data/repositories/activity_repository.dart';
import 'features/my_activity/data/datasources/activity_datasource.dart';
import 'features/bonuses/presentation/controllers/bonus_controller.dart';
import 'features/bonuses/domain/usecases/get_bonuses.dart';
import 'features/bonuses/data/repositories/bonus_repository.dart';
import 'features/bonuses/data/datasources/bonus_datasource.dart';
import 'features/referrals/presentation/controllers/referral_controller.dart';
import 'features/referrals/domain/usecases/get_referral_stats.dart';
import 'features/referrals/domain/usecases/get_referral_list.dart';
import 'features/referrals/data/repositories/referral_repository.dart';
import 'features/referrals/data/datasources/referral_datasource.dart';
import 'features/notifications/presentation/controllers/notification_controller.dart';
import 'features/notifications/domain/usecases/get_notifications.dart';
import 'features/notifications/data/repositories/notification_repository.dart';
import 'features/notifications/data/datasources/notification_datasource.dart';
import 'features/notifications/data/firebase_push_config.dart';
import 'features/notifications/data/push_registration.dart';
import 'features/results/presentation/controllers/result_controller.dart';
import 'features/results/domain/usecases/get_results.dart';
import 'features/results/data/repositories/result_repository.dart';
import 'features/results/data/datasources/result_datasource.dart';
import 'features/settings/presentation/controllers/settings_controller.dart';
import 'features/settings/domain/usecases/get_settings.dart';
import 'features/settings/data/repositories/settings_repository.dart';
import 'features/settings/data/datasources/settings_datasource.dart';
import 'features/splash/presentation/controllers/splash_controller.dart';
import 'features/splash/domain/usecases/check_app_update.dart';
import 'features/splash/data/repositories/splash_repository.dart';
import 'features/splash/data/datasources/splash_datasource.dart';
import 'features/support/presentation/controllers/support_controller.dart';
import 'features/support/domain/usecases/get_tickets.dart';
import 'features/support/domain/usecases/create_ticket.dart';
import 'features/support/data/repositories/support_repository.dart';
import 'features/support/data/datasources/support_datasource.dart';
import 'features/profile/presentation/controllers/profile_controller.dart';
import 'features/profile/domain/usecases/get_profile.dart';
import 'features/profile/data/repositories/profile_repository.dart';
import 'features/profile/data/datasources/profile_datasource.dart';
import 'features/payments/presentation/controllers/payment_controller.dart';
import 'features/payments/domain/usecases/create_deposit.dart';
import 'features/payments/domain/usecases/create_withdrawal.dart';
import 'features/payments/domain/usecases/get_payment_history.dart';
import 'features/payments/domain/usecases/create_imb_order.dart';
import 'features/payments/domain/usecases/get_withdrawal_config.dart';
import 'features/payments/data/repositories/payment_repository.dart';
import 'features/payments/data/datasources/payment_datasource.dart';
import 'features/payments/data/repositories/imb_payment_repository.dart';
import 'features/payments/data/datasources/imb_payment_datasource.dart';

final navigatorKey = GlobalKey<NavigatorState>();

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final firebaseOptions = FirebasePushConfig.currentPlatform;
  // Android reads its Firebase options from android/app/google-services.json
  // through the Google Services Gradle plugin. Keep dart-define options as a
  // fallback for builds that intentionally provide them.
  if (firebaseOptions != null || defaultTargetPlatform == TargetPlatform.android) {
    try {
      if (firebaseOptions != null) {
        await Firebase.initializeApp(options: firebaseOptions);
      } else {
        await Firebase.initializeApp();
      }
    } catch (error) {
      debugPrint('Firebase notifications are unavailable: $error');
    }
  }
  // The mobile app uses its backend API for data. Only initialize Supabase
  // when real build-time credentials are supplied; placeholder values should
  // never hold up the first frame or prevent the app from opening.
  if (SupabaseConfig.isConfigured) {
    await SupabaseConfig.initialize();
  }
  // Restore the persisted light/dark choice before the first frame so the
  // user isn't flashed with the wrong palette. Light is the default.
  final themeController = await ThemeController.init();
  SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(statusBarColor: Colors.transparent));
  runApp(ShriJiBazaarApp(themeController: themeController));
}

class ShriJiBazaarApp extends StatelessWidget {
  final ThemeController themeController;

  const ShriJiBazaarApp({super.key, required this.themeController});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        // Exposed to the whole tree so Settings (and any page) can read or
        // toggle the theme. The notifier itself carries the choice.
        ChangeNotifierProvider<ThemeController>.value(value: themeController),
        ChangeNotifierProvider(create: (_) => AuthController()),
        ChangeNotifierProvider(
          create: (_) => SplashController(
            CheckAppUpdate(SplashRepository(SplashDatasource())),
          ),
        ),
        ChangeNotifierProvider(
          create: (_) => HomeController(
            GetWallet(PointsRepository(PointsDatasource())),
          ),
        ),
        ChangeNotifierProvider(
          create: (_) => ActivityController(
            GetUserActivities(ActivityRepository(ActivityDatasource())),
          ),
        ),
        ChangeNotifierProvider(
          create: (_) => BonusController(
            GetBonuses(BonusRepository(BonusDatasource())),
          ),
        ),
        ChangeNotifierProvider(
          create: (_) => ReferralController(
            getReferralStats: GetReferralStats(ReferralRepository(ReferralDatasource())),
            getReferralList: GetReferralList(ReferralRepository(ReferralDatasource())),
            getProfile: GetProfileUseCase(ProfileRepository(ProfileDatasource())),
          ),
        ),
        ChangeNotifierProvider(
          create: (_) => NotificationController(
            GetNotifications(NotificationRepository(NotificationDatasource())),
          ),
        ),
        ChangeNotifierProvider(
          create: (_) => ResultController(
            GetResults(ResultRepository(ResultDatasource())),
          ),
        ),
        ChangeNotifierProvider(
          create: (_) => SettingsController(
            GetSettings(SettingsRepository(SettingsDatasource())),
            SettingsDatasource(),
          ),
        ),
        ChangeNotifierProvider(
          create: (_) => SupportController(
            GetTickets(SupportRepository(SupportDatasource())),
            CreateTicket(SupportRepository(SupportDatasource())),
          ),
        ),
        ChangeNotifierProvider(
          create: (_) => PaymentController(
            createDeposit: CreateDeposit(PaymentRepository(PaymentDatasource())),
            createWithdrawal: CreateWithdrawal(PaymentRepository(PaymentDatasource())),
            getPaymentHistory: GetPaymentHistory(PaymentRepository(PaymentDatasource())),
            createImbOrder: CreateImbOrder(ImbPaymentRepository(ImbPaymentDatasource())),
            getWallet: GetWallet(PointsRepository(PointsDatasource())),
            getWithdrawalConfig: GetWithdrawalConfig(PaymentRepository(PaymentDatasource())),
          ),
        ),
        ChangeNotifierProvider(
          create: (_) => ProfileController(
            GetProfileUseCase(ProfileRepository(ProfileDatasource())),
            UpdateProfileUseCase(ProfileRepository(ProfileDatasource())),
          ),
        ),
      ],
      child: Consumer2<AuthController, ThemeController>(
        builder: (context, auth, themeCtrl, _) {
          if (auth.isAuthenticated) {
            unawaited(PushRegistration.instance.registerForUser(auth.user?.id));
          }
          return MaterialApp.router(
            title: 'Shri Ji Bazaar',
            debugShowCheckedModeBanner: false,
            // Both read AppColors, so flipping AppColors.isDark re-skins the
            // whole app; themeMode routes Material's fallbacks to the right set.
            theme: AppTheme.current,
            darkTheme: AppTheme.current,
            themeMode: themeCtrl.isDark ? ThemeMode.dark : ThemeMode.light,
            routerConfig: routerFor(context),
          );
        },
      ),
    );
  }
}
