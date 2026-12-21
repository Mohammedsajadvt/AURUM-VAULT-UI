import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../config/build_info.dart';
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
  final _confirmCtrl = TextEditingController();
  final List<TextEditingController> _otpCtrls =
      List.generate(6, (_) => TextEditingController());
  final List<FocusNode> _otpNodes = List.generate(6, (_) => FocusNode());
  final List<FocusNode> _otpKeyNodes =
      List.generate(6, (_) => FocusNode(skipTraversal: true));

  bool _showPassword = false;
  bool _loading = false;
  bool _resendingCode = false;
  String? _error;
  String? _notice;

  String get _otpCode => _otpCtrls.map((c) => c.text.trim()).join();

  void _clearOtp() {
    for (final c in _otpCtrls) {
      c.clear();
    }
  }

  void _fillOtpFrom(int index, String raw) {
    final digits = raw.replaceAll(RegExp(r'\D'), '');
    if (digits.isEmpty) return;
    final start = digits.length >= 6 ? 0 : index;
    for (var i = 0; i < digits.length && start + i < 6; i++) {
      _otpCtrls[start + i].text = digits[i];
      _otpCtrls[start + i].selection = const TextSelection.collapsed(offset: 1);
    }
    final nextFocus = (start + digits.length).clamp(0, 5);
    _otpNodes[nextFocus].requestFocus();
    setState(() {});
  }

  Future<void> _resendResetCode() async {
    final email = _emailCtrl.text.trim();
    if (email.isEmpty) {
      setState(() => _error = 'Enter your registered email address first.');
      return;
    }
    setState(() {
      _error = null;
      _notice = null;
      _resendingCode = true;
    });
    try {
      final msg = await widget.controller.api.forgotPassword(email);
      _clearOtp();
      if (mounted) {
        setState(() => _notice = msg);
        _otpNodes[0].requestFocus();
      }
    } catch (err) {
      if (mounted) {
        setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _resendingCode = false);
    }
  }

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
    _confirmCtrl.dispose();
    for (final c in _otpCtrls) {
      c.dispose();
    }
    for (final n in _otpNodes) {
      n.dispose();
    }
    for (final n in _otpKeyNodes) {
      n.dispose();
    }
    super.dispose();
  }

  void _switchMode(_AuthMode next) {
    setState(() {
      _mode = next;
      _error = null;
      _notice = null;
      _clearOtp();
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
        final email = _emailCtrl.text.trim();
        final msg = await widget.controller.api.forgotPassword(email);
        setState(() {
          _notice = msg;
          _clearOtp();
          _passwordCtrl.clear();
          _confirmCtrl.clear();
          _mode = _AuthMode.resetWithToken;
        });
        return;
      }

      if (_mode == _AuthMode.resetWithToken) {
        final token = _otpCode;
        final email = _emailCtrl.text.trim();
        if (email.isEmpty) {
          throw Exception('Enter your registered email address.');
        }
        if (!RegExp(r'^\d{6}$').hasMatch(token)) {
          throw Exception('Enter the 6-digit verification code sent to your email.');
        }
        if (_passwordCtrl.text.length < 6) {
          throw Exception('Password must be at least 6 characters.');
        }
        if (_passwordCtrl.text != _confirmCtrl.text) {
          throw Exception('Passwords do not match.');
        }
        final valid = await widget.controller.api
            .verifyResetToken(token, email: email.isNotEmpty ? email : null);
        if (!valid) throw Exception('Invalid or expired verification code.');
        final msg = await widget.controller.api.resetPassword(
          token: token,
          password: _passwordCtrl.text,
          email: email.isNotEmpty ? email : null,
        );
        setState(() {
          _notice = msg;
          _mode = _AuthMode.signin;
          _clearOtp();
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
                              ? 'Enter your registered email to verify your account and receive a random reset code.'
                              : _mode == _AuthMode.resetWithToken
                                  ? 'Enter the 6-digit code sent to your email and choose a new password.'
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
                        controller: _emailCtrl,
                        keyboardType: TextInputType.emailAddress,
                        decoration: const InputDecoration(
                          labelText: 'Email Address',
                          hintText: 'you@example.com',
                          prefixIcon: Icon(Icons.mail_outline_rounded, size: 18),
                        ),
                      ),
                      const SizedBox(height: 12),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          const Expanded(
                            child: Text(
                              'Verification Code (6 Digits)',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: AurumColors.textSecondary,
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          TextButton(
                            onPressed: _resendingCode ? null : _resendResetCode,
                            style: TextButton.styleFrom(
                              padding:
                                  const EdgeInsets.symmetric(horizontal: 6),
                              minimumSize: Size.zero,
                              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            ),
                            child: Text(
                              _resendingCode ? 'Sending...' : 'Send New Code',
                              style: const TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                                color: AurumColors.gold,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: List.generate(6, (index) {
                          return Expanded(
                            child: Padding(
                              padding: EdgeInsets.only(right: index < 5 ? 6 : 0),
                              child: KeyboardListener(
                                focusNode: _otpKeyNodes[index],
                                onKeyEvent: (event) {
                                  if (event is KeyDownEvent &&
                                      event.logicalKey ==
                                          LogicalKeyboardKey.backspace &&
                                      _otpCtrls[index].text.isEmpty &&
                                      index > 0) {
                                    _otpCtrls[index - 1].clear();
                                    _otpNodes[index - 1].requestFocus();
                                    setState(() {});
                                  }
                                },
                                child: TextField(
                                  controller: _otpCtrls[index],
                                  focusNode: _otpNodes[index],
                                  textAlign: TextAlign.center,
                                  keyboardType: TextInputType.number,
                                  autofillHints: index == 0
                                      ? const [AutofillHints.oneTimeCode]
                                      : null,
                                  style: const TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w700,
                                    fontFamily: 'monospace',
                                  ),
                                  decoration: const InputDecoration(
                                    counterText: '',
                                    contentPadding:
                                        EdgeInsets.symmetric(vertical: 12),
                                  ),
                                  inputFormatters: [
                                    FilteringTextInputFormatter.digitsOnly,
                                  ],
                                  onChanged: (val) {
                                    final digits =
                                        val.replaceAll(RegExp(r'\D'), '');
                                    if (digits.length > 1) {
                                      _fillOtpFrom(index, digits);
                                      return;
                                    }
                                    if (digits.isNotEmpty && index < 5) {
                                      _otpNodes[index + 1].requestFocus();
                                    }
                                    setState(() {});
                                  },
                                ),
                              ),
                            ),
                          );
                        }),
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
                              child: const Text('Have a reset code?',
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
                                    ? 'Verify Email & Send Code'
                                    : _mode == _AuthMode.resetWithToken
                                        ? 'Verify Code & Update Password'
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
                    const SizedBox(height: 12),
                    Text(
                      BuildInfo.displayLabel,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 11,
                        color: AurumColors.textMuted,
                        fontWeight: FontWeight.w500,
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
