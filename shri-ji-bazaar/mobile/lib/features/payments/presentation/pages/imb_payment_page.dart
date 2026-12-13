import 'dart:async';
import 'package:url_launcher/url_launcher.dart';
import 'package:flutter/material.dart';
import '../../../../core/network/api_service.dart';
import 'package:fluttertoast/fluttertoast.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';
import 'package:shri_ji_bazaar/features/payments/presentation/controllers/payment_controller.dart';
import 'package:webview_flutter/webview_flutter.dart';
import '../../../../core/widgets/sidebar_toggle.dart';

class ImbPaymentPage extends StatefulWidget {
  final String paymentUrl;
  final String depositId;
  final double amount;

  const ImbPaymentPage({
    super.key,
    required this.paymentUrl,
    required this.depositId,
    required this.amount,
  });

  @override
  State<ImbPaymentPage> createState() => _ImbPaymentPageState();
}

class _ImbPaymentPageState extends State<ImbPaymentPage> with WidgetsBindingObserver {
  late final WebViewController _webViewController;
  bool _isLoading = true;
  bool _isProcessing = false;
  String? _error;
  Timer? _pollTimer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _webViewController = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setNavigationDelegate(
        NavigationDelegate(
          onNavigationRequest: (request) async {
            final uri = Uri.tryParse(request.url);
            if (uri == null) return NavigationDecision.prevent;
            if (const {'upi', 'phonepe', 'paytmmp', 'tez', 'gpay'}.contains(uri.scheme)) {
              try {
                if (await launchUrl(uri, mode: LaunchMode.externalApplication)) {
                  return NavigationDecision.prevent;
                }
              } catch (_) {
                // Keep checkout open so another payment method can be chosen.
              }
              if (mounted) Fluttertoast.showToast(msg: 'Could not open this UPI app.');
              return NavigationDecision.prevent;
            }
            return NavigationDecision.navigate;
          },
          onPageStarted: (_) {
            if (mounted) {
              setState(() => _isLoading = true);
            }
          },
          onPageFinished: (_) {
            if (mounted) {
              setState(() => _isLoading = false);
            }
            _startPollingForResult();
          },
          onWebResourceError: (error) {
            if (mounted && _isLoading) {
              setState(() {
                _isLoading = false;
                _error = 'Failed to load payment page. Please check your internet connection.';
              });
            }
          },
        ),
      )
      ..loadRequest(Uri.parse(widget.paymentUrl));
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && !_isProcessing && _error == null) {
      _checkDeposit();
    }
  }

  void _startPollingForResult() {
    if (!mounted || _isProcessing || _error != null) return;
    _pollTimer ??= Timer.periodic(const Duration(seconds: 12), (_) => _checkDeposit());
  }

  bool _checking = false;
  Future<void> _checkDeposit() async {
    if (!mounted || _checking || _isProcessing) return;
    _checking = true;
    try {
      final data = await ApiService().post('/payments/imb/${widget.depositId}/verify');
      if (!mounted) return;
      if (data['status'] == 'completed') {
        _pollTimer?.cancel();
        setState(() => _isProcessing = true);
        await context.read<PaymentController>().loadHistory();
        if (!mounted) return;
        Fluttertoast.showToast(msg: 'Payment received. Your wallet has been credited.');
        if (ModalRoute.of(context)?.isCurrent == true) context.pop(true);
      } else if (['failed', 'rejected', 'cancelled'].contains(data['status'])) {
        _pollTimer?.cancel();
        _handlePaymentFailed();
      }
    } catch (_) {
      // Retry transient network failures on the next poll.
    } finally {
      _checking = false;
    }
  }

  void _handlePaymentFailed() {
    if (!mounted) return;

    setState(() {
      _isProcessing = false;
      _error = 'Payment failed or was cancelled. Please try again.';
    });

    Fluttertoast.showToast(
      msg: 'Payment failed',
      toastLength: Toast.LENGTH_SHORT,
      backgroundColor: const Color(0xFFE53935),
      textColor: Colors.white,
    );
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        leading: const SidebarToggle(),
        title: const Text('Pay via IMPS'),
        automaticallyImplyLeading: false,
        actions: [
          if (!_isProcessing)
            IconButton(
              onPressed: () => context.pop(),
              icon: const Icon(Icons.close_rounded),
              tooltip: 'Cancel',
            ),
        ],
      ),
      body: Stack(
        children: [
          WebViewWidget(controller: _webViewController),
          if (_isLoading)
            const Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  CircularProgressIndicator(),
                  SizedBox(height: 16),
                  Text('Loading secure payment page...'),
                ],
              ),
            ),
          if (_error != null && !_isProcessing)
            Positioned(
              top: 0,
              left: 0,
              right: 0,
              child: Container(
                margin: const EdgeInsets.all(16),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: const Color(0xFFE53935).withValues(alpha: 0.95),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.error_outline_rounded, color: Colors.white),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        _error!,
                        style: const TextStyle(color: Colors.white, fontSize: 13),
                      ),
                    ),
                    IconButton(
                      onPressed: () => setState(() => _error = null),
                      icon: const Icon(Icons.close_rounded, color: Colors.white, size: 18),
                    ),
                  ],
                ),
              ),
            ),
          if (_isProcessing)
            Positioned.fill(
              child: Container(
                color: const Color(0xFF120C05).withValues(alpha: 0.85),
                child: const Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      CircularProgressIndicator(color: Color(0xFFD89B18)),
                      SizedBox(height: 20),
                      Text(
                        'Verifying payment...',
                        style: TextStyle(fontSize: 16, color: Colors.white),
                      ),
                      SizedBox(height: 8),
                      Text(
                        'Do not close this page',
                        style: TextStyle(fontSize: 13, color: Colors.grey),
                      ),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
