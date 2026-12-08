import 'package:flutter/material.dart';
import '../state/vault_controller.dart';
import '../theme/aurum_theme.dart';
import '../widgets/aurum_widgets.dart';

class AuthScreen extends StatefulWidget {
  final VaultController controller;

  const AuthScreen({super.key, required this.controller});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

enum _AuthMode { signin, signup, forgot, resetWithToken }

class _AuthScreenState extends State<AuthScreen> {
  _AuthMode _mode = _AuthMode.signin;
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final _tokenCtrl = TextEditingController();
  final _confirmCtrl = TextEditingController();

  bool _showPassword = false;
  bool _loading = false;
  String? _error;
  String? _notice;

  @override
  void initState() {
    super.initState();
    widget.controller.api.health().catchError((_) {});
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    _tokenCtrl.dispose();
    _confirmCtrl.dispose();
    super.dispose();
  }

  void _switchMode(_AuthMode next) {
    setState(() {
      _mode = next;
      _error = null;
      _notice = null;
      _passwordCtrl.clear();
      _confirmCtrl.clear();
    });
  }

  Future<void> _submit() async {
    setState(() {
      _error = null;
      _notice = null;
      _loading = true;
    });

    try {
      if (_mode == _AuthMode.forgot) {
        final msg =
            await widget.controller.api.forgotPassword(_emailCtrl.text.trim());
        setState(() => _notice = msg);
        return;
      }

      if (_mode == _AuthMode.resetWithToken) {
        final token = _tokenCtrl.text.trim();
        if (token.isEmpty) throw Exception('Enter your reset token.');
        if (_passwordCtrl.text.length < 6) {
          throw Exception('Password must be at least 6 characters.');
        }
        if (_passwordCtrl.text != _confirmCtrl.text) {
          throw Exception('Passwords do not match.');
        }
        final valid = await widget.controller.api.verifyResetToken(token);
        if (!valid) throw Exception('Invalid or expired reset token.');
        final msg = await widget.controller.api.resetPassword(
          token: token,
          password: _passwordCtrl.text,
        );
        setState(() {
          _notice = msg;
          _mode = _AuthMode.signin;
          _passwordCtrl.clear();
          _confirmCtrl.clear();
        });
        return;
      }

      final auth = _mode == _AuthMode.signup
          ? await widget.controller.api.signUp(
              name: _nameCtrl.text.trim(),
              email: _emailCtrl.text.trim(),
              password: _passwordCtrl.text,
            )
          : await widget.controller.api.signIn(
              email: _emailCtrl.text.trim(),
              password: _passwordCtrl.text,
            );
      await widget.controller.onAuthSuccess(auth);
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _showServerSettings() {
    final urlCtrl = TextEditingController(text: widget.controller.api.baseUrl);
    showAurumSheet(
      context: context,
      title: 'Backend Server URL',
      subtitle:
          'Point Aurum Vault mobile to your local NestJS server or deployed API URL.',
      builder: (ctx) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextField(
            controller: urlCtrl,
            keyboardType: TextInputType.url,
            decoration: const InputDecoration(
              labelText: 'API Base URL',
              hintText: 'https://your-api.onrender.com/api',
            ),
          ),
          const SizedBox(height: 8),
          const Text(
            'Tip: Android emulator uses http://10.0.2.2:4000/api for localhost. Physical phone on same Wi-Fi uses http://<PC-LAN-IP>:4000/api.',
            style: TextStyle(fontSize: 11, color: AurumColors.textSecondary),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              TextButton(
                onPressed: () async {
                  await widget.controller.api.resetBaseUrl();
                  if (ctx.mounted) Navigator.of(ctx).pop();
                },
                child: const Text('Reset Default',
                    style: TextStyle(color: AurumColors.textSecondary)),
              ),
              const Spacer(),
              ElevatedButton(
                onPressed: () async {
                  await widget.controller.api.setBaseUrl(urlCtrl.text);
                  if (ctx.mounted) Navigator.of(ctx).pop();
                  if (mounted) {
                    setState(() => _notice =
                        'Server URL updated to ${widget.controller.api.baseUrl}');
                  }
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: AurumColors.gold,
                  foregroundColor: AurumColors.obsidian,
                ),
                child: const Text('Save URL',
                    style: TextStyle(fontWeight: FontWeight.w700)),
              ),
            ],
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 460),
              child: AurumCard(
                padding: const EdgeInsets.all(22),
                borderColor: AurumColors.borderSubtle,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Container(
                          width: 44,
                          height: 44,
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: AurumColors.borderGold),
                            gradient: const LinearGradient(
                              colors: [Color(0x40D4AF37), Color(0x0DD4AF37)],
                            ),
                          ),
                          child: const Icon(Icons.savings_rounded,
                              color: AurumColors.gold),
                        ),
                        const SizedBox(width: 12),
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'AURUM VAULT',
                                style: TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: 0.4,
                                ),
                              ),
                              Text(
                                'Personal Savings OS',
                                style: TextStyle(
                                  fontSize: 12,
                                  color: AurumColors.textSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          onPressed: _showServerSettings,
                          tooltip: 'Server Settings',
                          icon: const Icon(Icons.dns_outlined,
                              color: AurumColors.gold, size: 20),
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),
                    Container(
                      padding: const EdgeInsets.all(4),
                      decoration: BoxDecoration(
                        color: AurumColors.obsidian,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AurumColors.borderSubtle),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: _TabPill(
                              label: 'Sign In',
                              active: _mode != _AuthMode.signup,
                              onTap: () => _switchMode(_AuthMode.signin),
                            ),
                          ),
                          Expanded(
                            child: _TabPill(
                              label: 'Create Account',
                              active: _mode == _AuthMode.signup,
                              onTap: () => _switchMode(_AuthMode.signup),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 18),
                    Text(
                      _mode == _AuthMode.signin
                          ? 'Welcome back'
                          : _mode == _AuthMode.forgot
                              ? 'Reset your password'
                              : _mode == _AuthMode.resetWithToken
                                  ? 'Set a new password'
                                  : 'Create your savings vault',
                      style: const TextStyle(
                          fontSize: 20, fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      _mode == _AuthMode.signin
                          ? 'Enter your email and password to access your vault.'
                          : _mode == _AuthMode.forgot
                              ? 'Enter your registered email to receive a reset link.'
                              : _mode == _AuthMode.resetWithToken
                                  ? 'Paste the reset token from your email and choose a new password.'
                                  : 'Set up your private space for salary, bills, expenses, and goals.',
                      style: const TextStyle(
                          fontSize: 12, color: AurumColors.textSecondary),
                    ),
                    const SizedBox(height: 16),
                    if (_error != null)
                      Container(
                        margin: const EdgeInsets.only(bottom: 14),
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AurumColors.goldMuted,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: AurumColors.borderGold),
                        ),
                        child: Text(
                          _error!,
                          style: const TextStyle(
                              fontSize: 12, color: AurumColors.goldSoft),
                        ),
                      ),
                    if (_notice != null)
                      Container(
                        margin: const EdgeInsets.only(bottom: 14),
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AurumColors.emerald.withOpacity(0.12),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                              color: AurumColors.emerald.withOpacity(0.4)),
                        ),
                        child: Text(
                          _notice!,
                          style: const TextStyle(
                              fontSize: 12, color: AurumColors.emeraldLight),
                        ),
                      ),
                    if (_mode == _AuthMode.signup) ...[
                      TextField(
                        controller: _nameCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Full Name',
                          prefixIcon: Icon(Icons.person_outline_rounded, size: 18),
                        ),
                      ),
                      const SizedBox(height: 12),
                    ],
                    if (_mode == _AuthMode.resetWithToken) ...[
                      TextField(
                        controller: _tokenCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Reset Token',
                          prefixIcon: Icon(Icons.vpn_key_outlined, size: 18),
                        ),
                      ),
                      const SizedBox(height: 12),
                    ] else ...[
                      TextField(
                        controller: _emailCtrl,
                        keyboardType: TextInputType.emailAddress,
                        decoration: const InputDecoration(
                          labelText: 'Email Address',
                          hintText: 'you@example.com',
                          prefixIcon: Icon(Icons.mail_outline_rounded, size: 18),
                        ),
                      ),
                      const SizedBox(height: 12),
                    ],
                    if (_mode != _AuthMode.forgot) ...[
                      TextField(
                        controller: _passwordCtrl,
                        obscureText: !_showPassword,
                        decoration: InputDecoration(
                          labelText: _mode == _AuthMode.signup
                              ? 'Password (min 6 chars)'
                              : 'Password',
                          prefixIcon:
                              const Icon(Icons.lock_outline_rounded, size: 18),
                          suffixIcon: IconButton(
                            icon: Icon(
                              _showPassword
                                  ? Icons.visibility_off_outlined
                                  : Icons.visibility_outlined,
                              size: 18,
                            ),
                            onPressed: () =>
                                setState(() => _showPassword = !_showPassword),
                          ),
                        ),
                      ),
                      if (_mode == _AuthMode.resetWithToken) ...[
                        const SizedBox(height: 12),
                        TextField(
                          controller: _confirmCtrl,
                          obscureText: !_showPassword,
                          decoration: const InputDecoration(
                            labelText: 'Confirm New Password',
                            prefixIcon:
                                Icon(Icons.lock_outline_rounded, size: 18),
                          ),
                        ),
                      ],
                      if (_mode == _AuthMode.signin) ...[
                        const SizedBox(height: 4),
                        Wrap(
                          alignment: WrapAlignment.spaceBetween,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          spacing: 8,
                          children: [
                            TextButton(
                              onPressed: () =>
                                  _switchMode(_AuthMode.resetWithToken),
                              style: TextButton.styleFrom(
                                padding:
                                    const EdgeInsets.symmetric(horizontal: 6),
                                minimumSize: Size.zero,
                                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              ),
                              child: const Text('Have a reset token?',
                                  style: TextStyle(
                                      fontSize: 11,
                                      color: AurumColors.textSecondary)),
                            ),
                            TextButton(
                              onPressed: () => _switchMode(_AuthMode.forgot),
                              style: TextButton.styleFrom(
                                padding:
                                    const EdgeInsets.symmetric(horizontal: 6),
                                minimumSize: Size.zero,
                                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              ),
                              child: const Text('Forgot password?',
                                  style: TextStyle(
                                      fontSize: 12, color: AurumColors.gold)),
                            ),
                          ],
                        ),
                      ],
                    ],
                    const SizedBox(height: 16),
                    ElevatedButton(
                      onPressed: _loading ? null : _submit,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AurumColors.gold,
                        foregroundColor: AurumColors.obsidian,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12)),
                      ),
                      child: Text(
                        _loading
                            ? 'Please wait...'
                            : _mode == _AuthMode.signup
                                ? 'Create Account & Enter Vault'
                                : _mode == _AuthMode.forgot
                                    ? 'Send Password Reset Link'
                                    : _mode == _AuthMode.resetWithToken
                                        ? 'Update Password'
                                        : 'Sign In to Vault',
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                    ),
                    if (_mode == _AuthMode.forgot ||
                        _mode == _AuthMode.resetWithToken) ...[
                      const SizedBox(height: 10),
                      OutlinedButton(
                        onPressed: () => _switchMode(_AuthMode.signin),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: AurumColors.textSecondary,
                          side:
                              const BorderSide(color: AurumColors.borderSubtle),
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12)),
                        ),
                        child: const Text('Back to Sign In'),
                      ),
                    ],
                    const SizedBox(height: 16),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 12, vertical: 10),
                      decoration: BoxDecoration(
                        color: AurumColors.goldMuted,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                            color: AurumColors.gold.withOpacity(0.25)),
                      ),
                      child: const Row(
                        children: [
                          Icon(Icons.verified_user_outlined,
                              size: 16, color: AurumColors.gold),
                          SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              'Private & encrypted personal finance workspace',
                              style: TextStyle(
                                  fontSize: 11, color: AurumColors.gold),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _TabPill extends StatelessWidget {
  final String label;
  final bool active;
  final VoidCallback onTap;

  const _TabPill({
    required this.label,
    required this.active,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 10),
        decoration: BoxDecoration(
          color: active ? AurumColors.gold : Colors.transparent,
          borderRadius: BorderRadius.circular(9),
        ),
        alignment: Alignment.center,
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: active ? AurumColors.obsidian : AurumColors.textSecondary,
          ),
        ),
      ),
    );
  }
}
