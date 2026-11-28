import 'dart:async';

import 'package:app_links/app_links.dart';
import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';
import '../../features/authentication/presentation/controllers/auth_controller.dart';
import '../routes/app_routes.dart';
import '../routes/route_names.dart';

class DeepLinkService {
  static final DeepLinkService _instance = DeepLinkService._internal();
  factory DeepLinkService() => _instance;
  DeepLinkService._internal();

  final AppLinks _appLinks = AppLinks();
  StreamSubscription<Uri>? _subscription;
  bool _initialized = false;
  String? _pendingReferralCode;

  String? takePendingReferralCode() {
    final code = _pendingReferralCode;
    _pendingReferralCode = null;
    return code;
  }

  Future<void> init() async {
    if (_initialized) return;
    _initialized = true;

    _subscription = _appLinks.uriLinkStream.listen(
      _handleDeepLink,
      onError: (Object error) {
        debugPrint('Deep link listener error: $error');
      },
    );

    try {
      final initialUri = await _appLinks.getInitialLink();
      if (initialUri != null) _handleDeepLink(initialUri);
    } catch (error) {
      debugPrint('Could not read initial app link: $error');
    }
  }

  void _handleDeepLink(Uri uri) {
    final isCustomRegisterLink =
        uri.scheme == 'shrijibazaar' && uri.host.toLowerCase() == 'register';
    final isWebRegisterLink = uri.path.toLowerCase() == '/register';
    if (!isCustomRegisterLink && !isWebRegisterLink) return;

    final code = (uri.queryParameters['ref'] ?? '').trim().toUpperCase();
    if (code.isEmpty) return;

    _pendingReferralCode = code;
    final context = navigatorKey.currentContext;
    if (context == null || !context.mounted) return;

    final auth = Provider.of<AuthController>(context, listen: false);
    if (auth.isAuthenticated) {
      _pendingReferralCode = null;
      routerFor(context).go(RouteNames.home);
      return;
    }

    openReferralRegistration(code);
  }
}
