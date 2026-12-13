import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';
import '../../../../core/routes/route_names.dart';
import '../../../../core/storage/secure_storage.dart';
import '../../../../core/theme/app_colors.dart';
import '../controllers/auth_controller.dart';

class LoginPage extends StatelessWidget {
  const LoginPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final compact = constraints.maxHeight < 680 || constraints.maxWidth < 360;
            return SingleChildScrollView(
              padding: EdgeInsets.symmetric(
                horizontal: constraints.maxWidth < 360 ? 16 : 24,
                vertical: compact ? 16 : 28,
              ),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 440),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      SizedBox(height: compact ? 12 : 28),
                      _BrandBanner(compact: compact),
                      const SizedBox(height: 16),
                      Text(
                        'Login to your account',
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          color: AppColors.textSecondary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      SizedBox(height: compact ? 20 : 28),
                      // Login Form
                      Container(
                        padding: EdgeInsets.all(compact ? 16 : 22),
                        decoration: BoxDecoration(
                          color: AppColors.card,
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(color: AppColors.border),
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withValues(alpha: 0.06),
                              blurRadius: 20,
                              offset: const Offset(0, 8),
                            ),
                          ],
                        ),
                        child: Column(
                          children: [
                            Text(
                              'Sign in',
                              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                                color: AppColors.textPrimary,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              'Continue to your account',
                              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                                color: AppColors.textMuted,
                              ),
                            ),
                            const SizedBox(height: 20),
                            Consumer<AuthController>(
                              builder: (context, auth, _) {
                                if (auth.status == AuthStatus.error) {
                                  return Padding(
                                    padding: const EdgeInsets.only(bottom: 16),
                                    child: Container(
                                      padding: const EdgeInsets.all(12),
                                      decoration: BoxDecoration(
                                        color: Colors.red[50],
                                        borderRadius: BorderRadius.circular(8),
                                        border: Border.all(color: Colors.red[200]!),
                                      ),
                                      child: Text(
                                        auth.errorMessage ?? 'Login failed',
                                        style: TextStyle(color: Colors.red[700]),
                                      ),
                                    ),
                                  );
                                }
                                return const SizedBox.shrink();
                              },
                            ),
                            const _LoginForm(),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),
                      // Register link
                      Wrap(
                        alignment: WrapAlignment.center,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          Text(
                            "Don't have an account? ",
                            style: Theme.of(context).textTheme.bodyMedium,
                          ),
                          TextButton(
                            onPressed: () => context.push(RouteNames.register),
                            child: const Text('Register'),
                          ),
                        ],
                      ),
                      // Forgot password link
                      TextButton(
                        onPressed: () => context.push(RouteNames.forgotPassword),
                        child: const Text('Forgot Password?'),
                      ),
                    ],
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}

class _BrandBanner extends StatelessWidget {
  const _BrandBanner({required this.compact});

  final bool compact;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: compact ? 152 : 176,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: AppColors.gold, width: 1.5),
        gradient: const LinearGradient(
          colors: [Color(0xFF130D05), Color(0xFF382400), Color(0xFF130D05)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        boxShadow: [
          BoxShadow(
            color: AppColors.gold.withValues(alpha: 0.18),
            blurRadius: 22,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(22),
        child: Stack(
          children: [
            Positioned(
              left: -28,
              top: -54,
              child: _BannerGlow(size: compact ? 136 : 164),
            ),
            Positioned(
              right: -40,
              bottom: -66,
              child: _BannerGlow(size: compact ? 154 : 184),
            ),
            Positioned(
              left: 15,
              top: 18,
              child: _CoinMark(label: '₹', compact: compact),
            ),
            Positioned(
              right: 15,
              bottom: 16,
              child: _CoinMark(label: '7', compact: compact),
            ),
            Positioned.fill(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 48),
                child: Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.auto_awesome, size: 13, color: AppColors.goldLight),
                          const SizedBox(width: 8),
                          Text(
                            'श्री',
                            style: TextStyle(
                              color: AppColors.goldLight,
                              fontSize: compact ? 20 : 22,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Icon(Icons.auto_awesome, size: 13, color: AppColors.goldLight),
                        ],
                      ),
                      const SizedBox(height: 8),
                      FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Text(
                          'SHREE JI\nBAZAR',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontFamily: 'serif',
                            fontSize: compact ? 26 : 30,
                            height: 0.98,
                            letterSpacing: compact ? 1.4 : 2,
                            fontWeight: FontWeight.w700,
                            color: AppColors.goldLight,
                            shadows: const [
                              Shadow(color: Color(0xAA000000), blurRadius: 8, offset: Offset(0, 2)),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 9),
                      Container(
                        width: compact ? 118 : 142,
                        height: 1,
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            colors: [Colors.transparent, AppColors.gold, Colors.transparent],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _BannerGlow extends StatelessWidget {
  const _BannerGlow({required this.size});

  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: RadialGradient(
          colors: [AppColors.gold.withValues(alpha: 0.22), Colors.transparent],
        ),
      ),
    );
  }
}

class _CoinMark extends StatelessWidget {
  const _CoinMark({required this.label, required this.compact});

  final String label;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final size = compact ? 29.0 : 34.0;
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: const Color(0xFF211605),
        border: Border.all(color: AppColors.gold, width: 1.2),
        boxShadow: [
          BoxShadow(color: AppColors.gold.withValues(alpha: 0.18), blurRadius: 8),
        ],
      ),
      child: Text(
        label,
        style: TextStyle(
          color: AppColors.goldLight,
          fontSize: compact ? 15 : 17,
          fontWeight: FontWeight.w800,
        ),
      ),
    );
  }
}

class _LoginForm extends StatefulWidget {
  const _LoginForm();

  @override
  State<_LoginForm> createState() => _LoginFormState();
}

class _LoginFormState extends State<_LoginForm> {
  final _formKey = GlobalKey<FormState>();
  final _identifierController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _obscurePassword = true;

  @override
  void initState() {
    super.initState();
    // Old users keep access: pre-fill the identifier they last used so they
    // don't have to re-type it. (New users register instead.)
    SecureStorage.readCredential().catchError((_) => null).then((saved) {
      if (!mounted) return;
      if (saved != null && saved.isNotEmpty && _identifierController.text.isEmpty) {
        _identifierController.text = saved;
      }
    });
  }

  @override
  void dispose() {
    _identifierController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  void _submit(BuildContext context) {
    if (_formKey.currentState!.validate()) {
      final auth = Provider.of<AuthController>(context, listen: false);
      // Unified identifier: 10-digit mobile OR email address.
      auth.login(
        mobile: _identifierController.text.trim(),
        password: _passwordController.text,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Form(
      key: _formKey,
      child: Column(
        children: [
          // Mobile / Email
          TextFormField(
            controller: _identifierController,
            keyboardType: TextInputType.text,
            decoration: const InputDecoration(
              labelText: 'Mobile Number / Email',
              hintText: '10-digit mobile or email address',
              prefixIcon: Icon(Icons.person_outline_rounded),
            ),
            validator: (value) {
              if (value == null || value.isEmpty) return 'Please enter mobile or email';
              final v = value.trim();
              final isEmail = v.contains('@') && v.contains('.');
              final isMobile = RegExp(r'^[6-9]\d{9}$').hasMatch(v);
              if (!isEmail && !isMobile) {
                return 'Enter a valid mobile number or email';
              }
              return null;
            },
          ),
          const SizedBox(height: 16),
          // Password
          TextFormField(
            controller: _passwordController,
            obscureText: _obscurePassword,
            decoration: InputDecoration(
              labelText: 'Password',
              hintText: 'Enter your password',
              prefixIcon: const Icon(Icons.lock_rounded),
              suffixIcon: IconButton(
                icon: Icon(
                  _obscurePassword ? Icons.visibility_off : Icons.visibility,
                ),
                onPressed: () {
                  setState(() => _obscurePassword = !_obscurePassword);
                },
              ),
            ),
            validator: (value) {
              if (value == null || value.isEmpty) {
                return 'Please enter password';
              }
              if (value.length < 6) {
                return 'Password must be at least 6 characters';
              }
              return null;
            },
          ),
          const SizedBox(height: 24),
          // Login Button
          Consumer<AuthController>(
            builder: (context, auth, _) {
              final isLoading = auth.status == AuthStatus.loading;
              return SizedBox(
                width: double.infinity,
                height: 50,
                child: ElevatedButton(
                  onPressed: isLoading ? null : () => _submit(context),
                  child: isLoading
                      ? const SizedBox(
                          height: 20,
                          width: 20,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.white,
                          ),
                        )
                      : const Text(
                          'Login',
                          style: TextStyle(fontSize: 16),
                        ),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}
