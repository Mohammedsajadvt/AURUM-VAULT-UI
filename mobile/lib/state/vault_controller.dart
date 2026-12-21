import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:intl/intl.dart';
import '../models/vault_models.dart';
import '../services/api_service.dart';

class VaultController extends ChangeNotifier {
  final ApiService api;
  Timer? _expiryTimer;

  VaultController({ApiService? api}) : api = api ?? ApiService();

  bool authReady = false;
  AuthUser? authUser;
  VaultNavTab activeTab = VaultNavTab.overview;
  String activeMonth = _currentMonthKey();

  DashboardData? data;
  IntelligenceData? intelligence;

  bool loading = true;
  String? error;
  String? busyMessage;

  static String _currentMonthKey() {
    final now = DateTime.now();
    return '${now.year}-${now.month.toString().padLeft(2, '0')}';
  }

  static String shiftMonth(String monthKey, int delta) {
    final parts = monthKey.split('-');
    if (parts.length != 2) return monthKey;
    final y = int.tryParse(parts[0]) ?? DateTime.now().year;
    final m = int.tryParse(parts[1]) ?? DateTime.now().month;
    final d = DateTime(y, m + delta, 1);
    return '${d.year}-${d.month.toString().padLeft(2, '0')}';
  }

  static String formatMonthLabel(String monthKey) {
    final parts = monthKey.split('-');
    if (parts.length != 2) return monthKey;
    final y = int.tryParse(parts[0]) ?? DateTime.now().year;
    final m = int.tryParse(parts[1]) ?? DateTime.now().month;
    return DateFormat('MMM yyyy').format(DateTime(y, m, 1));
  }

  void _scheduleAutoLogout() {
    _expiryTimer?.cancel();
    _expiryTimer = null;
    final expiry = api.getTokenExpiry();
    if (expiry == null) return;
    final remaining = expiry.difference(DateTime.now());
    if (remaining <= Duration.zero) {
      unawaited(signOut());
      return;
    }
    const maxStep = Duration(days: 7);
    final delay = remaining > maxStep ? maxStep : remaining;
    _expiryTimer = Timer(delay, () {
      unawaited(checkSessionExpiry());
    });
  }

  Future<void> checkSessionExpiry() async {
    if (authUser == null) return;
    final token = api.token;
    if (token == null || token.isEmpty || api.isTokenExpired(token)) {
      await signOut();
    } else {
      _scheduleAutoLogout();
    }
  }

  Future<void> initialize() async {
    await api.init();
    activeMonth = _currentMonthKey();
    final token = api.token;
    if (token == null || token.isEmpty || api.isTokenExpired(token)) {
      if (token != null && token.isNotEmpty) {
        await api.clearAuthSession();
      }
      authUser = null;
      authReady = true;
      loading = false;
      notifyListeners();
      return;
    }

    final fallbackUser = api.cachedUser ?? api.decodeUserFromToken(token);
    if (fallbackUser != null) {
      authUser = fallbackUser;
      authReady = true;
      _scheduleAutoLogout();
      notifyListeners();
    }

    try {
      final user = await api.me();
      authUser = user;
      await api.updateCachedUser(user);
      _scheduleAutoLogout();
    } on UnauthorizedException {
      await api.clearAuthSession();
      _expiryTimer?.cancel();
      _expiryTimer = null;
      authUser = null;
    } catch (_) {
      // Keep the stored 7-day session intact across transient network errors or cold starts.
      if (fallbackUser != null) {
        authUser = fallbackUser;
        _scheduleAutoLogout();
      }
    } finally {
      authReady = true;
      notifyListeners();
    }

    if (authUser != null) {
      await loadAll();
    } else {
      loading = false;
      notifyListeners();
    }
  }

  Future<void> onAuthSuccess(AuthResponse auth) async {
    authUser = auth.user;
    loading = true;
    error = null;
    _scheduleAutoLogout();
    notifyListeners();
    await loadAll();
  }

  Future<void> signOut() async {
    _expiryTimer?.cancel();
    _expiryTimer = null;
    await api.clearAuthSession();
    authUser = null;
    data = null;
    intelligence = null;
    error = null;
    activeTab = VaultNavTab.overview;
    notifyListeners();
  }

  @override
  void dispose() {
    _expiryTimer?.cancel();
    _expiryTimer = null;
    super.dispose();
  }

  void setTab(VaultNavTab tab) {
    if (activeTab == tab) return;
    activeTab = tab;
    notifyListeners();
  }

  Future<void> changeMonth(int delta) async {
    activeMonth = shiftMonth(activeMonth, delta);
    notifyListeners();
    await loadAll();
  }

  Future<void> loadAll() async {
    await checkSessionExpiry();
    if (authUser == null) return;
    loading = true;
    error = null;
    notifyListeners();

    try {
      await _fetchMonthData(activeMonth);
    } on UnauthorizedException {
      await signOut();
      return;
    } catch (err) {
      error = err.toString();
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<void> _fetchMonthData(String month) async {
    final dashFuture = api.getDashboard(month);
    final intelFuture = api
        .getIntelligence(month)
        .then<IntelligenceData?>((v) => v)
        .catchError((_) => null);

    final results = await Future.wait([dashFuture, intelFuture]);
    data = results[0] as DashboardData;
    intelligence = results[1] as IntelligenceData?;
    error = null;
  }

  Future<T?> runActionWithResult<T>(
      String label, Future<T> Function() action) async {
    await checkSessionExpiry();
    if (authUser == null) return null;
    busyMessage = label;
    error = null;
    notifyListeners();

    try {
      final result = await action();
      await _fetchMonthData(activeMonth);
      return result;
    } on UnauthorizedException {
      await signOut();
      return null;
    } catch (err) {
      error = err.toString();
      return null;
    } finally {
      busyMessage = null;
      notifyListeners();
    }
  }

  Future<bool> runAction(String label, Future<void> Function() action) async {
    await checkSessionExpiry();
    if (authUser == null) return false;
    busyMessage = label;
    error = null;
    notifyListeners();

    try {
      await action();
      await _fetchMonthData(activeMonth);
      return true;
    } on UnauthorizedException {
      await signOut();
      return false;
    } catch (err) {
      error = err.toString();
      return false;
    } finally {
      busyMessage = null;
      notifyListeners();
    }
  }
}
