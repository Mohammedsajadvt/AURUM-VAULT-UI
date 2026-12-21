import 'package:flutter/material.dart';
import 'screens/auth_screen.dart';
import 'screens/vault_shell.dart';
import 'state/vault_controller.dart';
import 'theme/aurum_theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const AurumVaultApp());
}

class AurumVaultApp extends StatefulWidget {
  const AurumVaultApp({super.key});

  @override
  State<AurumVaultApp> createState() => _AurumVaultAppState();
}

class _AurumVaultAppState extends State<AurumVaultApp>
    with WidgetsBindingObserver {
  final VaultController _controller = VaultController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _controller.initialize();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _controller.checkSessionExpiry();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) {
        return MaterialApp(
          title: 'Aurum Vault',
          debugShowCheckedModeBanner: false,
          theme: AurumTheme.darkTheme(),
          home: !_controller.authReady
              ? const Scaffold(
                  body: Center(
                    child: CircularProgressIndicator(color: AurumColors.gold),
                  ),
                )
              : _controller.authUser == null
                  ? AuthScreen(controller: _controller)
                  : VaultShell(controller: _controller),
        );
      },
    );
  }
}
