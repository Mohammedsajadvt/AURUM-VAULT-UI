import 'package:flutter/foundation.dart';
import 'package:intl/intl.dart';
import '../models/vault_models.dart';
import '../services/api_service.dart';

class VaultController extends ChangeNotifier {
  final ApiService api = ApiService();

  bool authReady = false;
  AuthUser? authUser;
  VaultNavTab activeTab = VaultNavTab.overview;
  String activeMonth = _currentMonthKey();

  DashboardData? data;
  IntelligenceData? intelligence;
  BudgetSummaryData? budget;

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

  Future<void> initialize() async {
    await api.init();
    activeMonth = _currentMonthKey();
    final token = api.token;
    if (token == null || token.isEmpty) {
      authReady = true;
      loading = false;
      notifyListeners();
      return;
    }

    try {
      final user = await api.me();
      authUser = user;
    } catch (_) {
      await api.clearAuthSession();
      authUser = null;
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
    notifyListeners();
    await loadAll();
  }

  Future<void> signOut() async {
    await api.clearAuthSession();
    authUser = null;
    data = null;
    intelligence = null;
    budget = null;
    error = null;
    activeTab = VaultNavTab.overview;
    notifyListeners();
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
    final budgetFuture = api
        .getBudgetSummary(month)
        .then<BudgetSummaryData?>((v) => v)
        .catchError((_) => null);

    final results = await Future.wait([dashFuture, intelFuture, budgetFuture]);
    data = results[0] as DashboardData;
    intelligence = results[1] as IntelligenceData?;
    budget = results[2] as BudgetSummaryData?;
    error = null;
  }

  Future<bool> runAction(String label, Future<void> Function() action) async {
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
