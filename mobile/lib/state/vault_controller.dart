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
  bool syncing = false;
  String? error;
  String? busyMessage;
  String? toastMessage;
  String? toastActionLabel;
  Future<void> Function()? _toastAction;
  Timer? _toastTimer;
  int _intelSeq = 0;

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

  static bool _needsIntelligence(VaultNavTab tab) {
    return tab == VaultNavTab.overview ||
        tab == VaultNavTab.netWorth ||
        tab == VaultNavTab.analytics ||
        tab == VaultNavTab.forecast ||
        tab == VaultNavTab.assistant;
  }

  void showToast(
    String message, {
    String? actionLabel,
    Future<void> Function()? onAction,
    Duration duration = const Duration(seconds: 5),
  }) {
    _toastTimer?.cancel();
    toastMessage = message;
    toastActionLabel = actionLabel;
    _toastAction = onAction;
    notifyListeners();
    _toastTimer = Timer(duration, dismissToast);
  }

  void dismissToast() {
    _toastTimer?.cancel();
    _toastTimer = null;
    if (toastMessage == null &&
        toastActionLabel == null &&
        _toastAction == null) {
      return;
    }
    toastMessage = null;
    toastActionLabel = null;
    _toastAction = null;
    notifyListeners();
  }

  Future<void> triggerToastAction() async {
    final action = _toastAction;
    dismissToast();
    if (action != null) {
      await action();
    }
  }

  Future<void> initialize() async {
    await api.init();
    activeMonth = _currentMonthKey();
    final savedTab = await api.getLastTab();
    if (savedTab != null && savedTab.isNotEmpty) {
      for (final tab in VaultNavTab.values) {
        if (tab.name == savedTab) {
          activeTab = tab;
          break;
        }
      }
    }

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
      await _hydrateFromCache(activeMonth);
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
      data = null;
      intelligence = null;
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
    _toastTimer?.cancel();
    _toastTimer = null;
    await api.clearAuthSession();
    authUser = null;
    data = null;
    intelligence = null;
    error = null;
    busyMessage = null;
    syncing = false;
    toastMessage = null;
    toastActionLabel = null;
    _toastAction = null;
    activeTab = VaultNavTab.overview;
    notifyListeners();
  }

  @override
  void dispose() {
    _expiryTimer?.cancel();
    _expiryTimer = null;
    _toastTimer?.cancel();
    _toastTimer = null;
    super.dispose();
  }

  void setTab(VaultNavTab tab) {
    if (activeTab == tab) return;
    activeTab = tab;
    unawaited(api.setLastTab(tab.name));
    notifyListeners();
    if (authUser != null && _needsIntelligence(tab) && intelligence == null) {
      unawaited(_refreshIntelligenceInBackground(activeMonth));
    }
  }

  Future<void> changeMonth(int delta) async {
    activeMonth = shiftMonth(activeMonth, delta);
    notifyListeners();
    await loadAll();
  }

  Future<void> _hydrateFromCache(String month) async {
    final uid = authUser?.id;
    if (uid == null || uid.isEmpty) return;
    final cachedDash = await api.getCachedDashboard(uid, month);
    final cachedIntel = await api.getCachedIntelligence(uid, month);
    if (cachedDash != null && activeMonth == month) {
      data = cachedDash;
      if (cachedIntel != null) {
        intelligence = cachedIntel;
      }
      loading = false;
    }
  }

  Future<void> loadAll() async {
    await checkSessionExpiry();
    if (authUser == null) return;

    if (data == null || data!.month != activeMonth) {
      await _hydrateFromCache(activeMonth);
    }

    final hasDataForMonth = data != null && data!.month == activeMonth;
    if (!hasDataForMonth) {
      loading = true;
    } else {
      syncing = true;
    }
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
      syncing = false;
      notifyListeners();
    }
  }

  Future<void> _fetchMonthData(String month) async {
    final dash = await api.getDashboard(month);
    if (activeMonth != month) return;
    data = dash;
    error = null;
    if (_needsIntelligence(activeTab) || intelligence == null) {
      unawaited(_refreshIntelligenceInBackground(month));
    }
  }

  Future<void> _refreshIntelligenceInBackground(String month) async {
    final uid = authUser?.id;
    if (uid == null || uid.isEmpty) return;
    final seq = ++_intelSeq;
    try {
      final intel = await api.getIntelligence(month);
      if (seq == _intelSeq && activeMonth == month && authUser != null) {
        intelligence = intel;
        notifyListeners();
      }
    } catch (_) {
      // Intelligence metrics are secondary; keep dashboard responsive on failure.
    }
  }

  Future<T?> runActionWithResult<T>(
      String label, Future<T> Function() action) async {
    await checkSessionExpiry();
    if (authUser == null) return null;
    if (data == null) {
      busyMessage = label;
    } else {
      syncing = true;
    }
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
      syncing = false;
      notifyListeners();
    }
  }

  Future<bool> runAction(String label, Future<void> Function() action) async {
    await checkSessionExpiry();
    if (authUser == null) return false;
    if (data == null) {
      busyMessage = label;
    } else {
      syncing = true;
    }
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
      syncing = false;
      notifyListeners();
    }
  }

  Future<bool> addExpenseOptimistic(Map<String, dynamic> payload) async {
    await checkSessionExpiry();
    if (authUser == null) return false;

    final prev = data;
    final amountVal = (payload['amount'] is num)
        ? (payload['amount'] as num).toDouble()
        : double.tryParse(payload['amount']?.toString() ?? '') ?? 0;
    final deducted = payload['deductedFromBalance'] is bool
        ? payload['deductedFromBalance'] as bool
        : true;
    final title = (payload['title'] ?? 'Expense').toString().trim();
    final optimistic = Expense(
      id: 'temp-${DateTime.now().microsecondsSinceEpoch}',
      title: title.isEmpty ? 'Expense' : title,
      category: (payload['category'] ?? 'Other').toString(),
      amount: amountVal,
      date: (payload['date'] ?? DateTime.now().toIso8601String().split('T').first)
          .toString(),
      month: (payload['month'] ?? activeMonth).toString(),
      paymentMethod: (payload['paymentMethod'] ?? 'UPI').toString(),
      deductedFromBalance: deducted,
      note: (payload['note'] ?? '').toString(),
    );

    if (prev != null) {
      data = _applyOptimisticExpenseDelta(
        prev,
        addItem: optimistic,
      );
    }
    syncing = true;
    error = null;
    showToast('Saved ${optimistic.title}');
    notifyListeners();

    try {
      await api.createExpense(payload);
      await _fetchMonthData(activeMonth);
      return true;
    } on UnauthorizedException {
      await signOut();
      return false;
    } catch (err) {
      if (prev != null) {
        data = prev;
      }
      dismissToast();
      error = err.toString();
      return false;
    } finally {
      syncing = false;
      notifyListeners();
    }
  }

  Future<bool> deleteExpenseOptimistic(String id) async {
    await checkSessionExpiry();
    if (authUser == null) return false;

    final prev = data;
    Expense? target;
    if (prev != null) {
      for (final item in prev.expenses) {
        if (item.id == id) {
          target = item;
          break;
        }
      }
    }

    if (prev != null && target != null) {
      data = _applyOptimisticExpenseDelta(prev, removeItem: target);
    }
    syncing = true;
    error = null;
    notifyListeners();

    try {
      await api.deleteExpense(id);
      await _fetchMonthData(activeMonth);
      if (target != null) {
        final deleted = target;
        showToast(
          'Deleted "${deleted.title}"',
          actionLabel: 'Undo',
          onAction: () async {
            await addExpenseOptimistic({
              'title': deleted.title,
              'category': deleted.category,
              'amount': deleted.amount,
              'date': deleted.date,
              'month': deleted.month.isNotEmpty ? deleted.month : activeMonth,
              'paymentMethod': deleted.paymentMethod,
              'deductedFromBalance': deleted.deductedFromBalance,
              'note': deleted.note,
            });
          },
        );
      }
      return true;
    } on UnauthorizedException {
      await signOut();
      return false;
    } catch (err) {
      if (prev != null) {
        data = prev;
      }
      error = err.toString();
      return false;
    } finally {
      syncing = false;
      notifyListeners();
    }
  }

  static DashboardData _applyOptimisticExpenseDelta(
    DashboardData prev, {
    Expense? addItem,
    Expense? removeItem,
  }) {
    final nextExpenses = List<Expense>.from(prev.expenses);
    double totalExpenseDelta = 0;
    double balanceDelta = 0;
    final nextByCategory = Map<String, double>.from(prev.summary.expensesByCategory);

    if (addItem != null) {
      nextExpenses.insert(0, addItem);
      totalExpenseDelta += addItem.amount;
      if (addItem.deductedFromBalance) {
        balanceDelta -= addItem.amount;
      }
      nextByCategory[addItem.category] =
          (nextByCategory[addItem.category] ?? 0) + addItem.amount;
    }

    if (removeItem != null) {
      nextExpenses.removeWhere((e) => e.id == removeItem.id);
      totalExpenseDelta -= removeItem.amount;
      if (removeItem.deductedFromBalance) {
        balanceDelta += removeItem.amount;
      }
      final updatedCat =
          (nextByCategory[removeItem.category] ?? 0) - removeItem.amount;
      if (updatedCat <= 0) {
        nextByCategory.remove(removeItem.category);
      } else {
        nextByCategory[removeItem.category] = updatedCat;
      }
    }

    final s = prev.summary;
    final nextTotalExpenses =
        (s.totalMonthExpenses + totalExpenseDelta).clamp(0.0, double.infinity);
    final nextBalance = s.currentBankBalance + balanceDelta;
    final nextOutflow =
        (s.totalOutflow + totalExpenseDelta).clamp(0.0, double.infinity);
    final nextProjected = s.projectedMonthlySavings - totalExpenseDelta;
    final totalIncomeBase = s.currentSalary + s.totalMonthEarnings;
    final nextSavingsRate = totalIncomeBase > 0
        ? (nextProjected / totalIncomeBase) * 100
        : s.savingsRatePercent;

    final nextProfile = FinanceProfile(
      id: prev.profile.id,
      userId: prev.profile.userId,
      ownerName: prev.profile.ownerName,
      currency: prev.profile.currency,
      currencySymbol: prev.profile.currencySymbol,
      currentSalary: prev.profile.currentSalary,
      salaryDay: prev.profile.salaryDay,
      salaryIsFlexible: prev.profile.salaryIsFlexible,
      salaryCreditedMonths: prev.profile.salaryCreditedMonths,
      salaryCreditLogs: prev.profile.salaryCreditLogs,
      currentBankBalance: nextBalance,
      monthlySavingsTarget: prev.profile.monthlySavingsTarget,
    );

    final nextSummary = DashboardSummary(
      currentSalary: s.currentSalary,
      salaryCreditedThisMonth: s.salaryCreditedThisMonth,
      salaryCreditedDate: s.salaryCreditedDate,
      expectedSalaryIncoming: s.expectedSalaryIncoming,
      preSalaryEmiDue: s.preSalaryEmiDue,
      currentBankBalance: nextBalance,
      monthlySavingsTarget: s.monthlySavingsTarget,
      totalMonthlyEmi: s.totalMonthlyEmi,
      paidMonthlyEmi: s.paidMonthlyEmi,
      pendingMonthlyEmi: s.pendingMonthlyEmi,
      totalMonthlyBills: s.totalMonthlyBills,
      paidMonthlyBills: s.paidMonthlyBills,
      pendingMonthlyBills: s.pendingMonthlyBills,
      totalDebtOwed: s.totalDebtOwed,
      totalDebtLent: s.totalDebtLent,
      totalHomeAllowance: s.totalHomeAllowance,
      sentHomeAllowance: s.sentHomeAllowance,
      pendingHomeAllowance: s.pendingHomeAllowance,
      totalMonthExpenses: nextTotalExpenses,
      expensesByCategory: nextByCategory,
      totalMonthEarnings: s.totalMonthEarnings,
      earningsByCategory: s.earningsByCategory,
      totalOutflow: nextOutflow,
      projectedMonthlySavings: nextProjected,
      savingsRatePercent: nextSavingsRate,
      totalGoalSaved: s.totalGoalSaved,
      totalGoalTarget: s.totalGoalTarget,
    );

    return DashboardData(
      month: prev.month,
      profile: nextProfile,
      categories: prev.categories,
      emis: prev.emis,
      bills: prev.bills,
      debts: prev.debts,
      homeAllowances: prev.homeAllowances,
      expenses: nextExpenses,
      earnings: prev.earnings,
      savingsGoals: prev.savingsGoals,
      summary: nextSummary,
    );
  }
}
