import 'package:flutter/material.dart';
import '../models/vault_models.dart';
import '../services/api_service.dart';
import '../services/sms_tracker_service.dart';
import '../state/vault_controller.dart';
import '../theme/aurum_theme.dart';
import '../widgets/aurum_widgets.dart';
import '../widgets/modals/invoice_modal.dart';
import '../widgets/modals/profile_modal.dart';
import '../widgets/modals/sms_payments_modal.dart';
import 'sections/analytics_section.dart';
import 'sections/assistant_section.dart';
import 'sections/commitments_section.dart';
import 'sections/debt_home_section.dart';
import 'sections/earnings_section.dart';
import 'sections/expenses_section.dart';
import 'sections/forecast_section.dart';
import 'sections/goals_section.dart';
import 'sections/hobby_tracker_section.dart';
import 'sections/net_worth_section.dart';
import 'sections/overview_section.dart';

class _NavMeta {
  final VaultNavTab tab;
  final String label;
  final String group; // CORE | INTEL
  final IconData icon;

  const _NavMeta({
    required this.tab,
    required this.label,
    required this.group,
    required this.icon,
  });
}

const List<_NavMeta> _allNavItems = [
  _NavMeta(
      tab: VaultNavTab.overview,
      label: 'Overview',
      group: 'CORE',
      icon: Icons.dashboard_outlined),
  _NavMeta(
      tab: VaultNavTab.expenses,
      label: 'My Expenses',
      group: 'CORE',
      icon: Icons.local_gas_station_outlined),
  _NavMeta(
      tab: VaultNavTab.earnings,
      label: 'Earnings & Cashback',
      group: 'CORE',
      icon: Icons.monetization_on_outlined),
  _NavMeta(
      tab: VaultNavTab.commitments,
      label: 'EMIs & Bills',
      group: 'CORE',
      icon: Icons.credit_card_outlined),
  _NavMeta(
      tab: VaultNavTab.debtHome,
      label: 'Debt & Home',
      group: 'CORE',
      icon: Icons.home_outlined),
  _NavMeta(
      tab: VaultNavTab.goals,
      label: 'Savings Goals',
      group: 'CORE',
      icon: Icons.savings_outlined),
  _NavMeta(
      tab: VaultNavTab.hobby,
      label: 'Hobby Tracker',
      group: 'CORE',
      icon: Icons.movie_outlined),
  _NavMeta(
      tab: VaultNavTab.netWorth,
      label: 'Net Worth',
      group: 'INTEL',
      icon: Icons.account_balance_outlined),
  _NavMeta(
      tab: VaultNavTab.analytics,
      label: 'Expense Analytics',
      group: 'INTEL',
      icon: Icons.bar_chart_rounded),
  _NavMeta(
      tab: VaultNavTab.forecast,
      label: 'Forecasting',
      group: 'INTEL',
      icon: Icons.explore_outlined),
  _NavMeta(
      tab: VaultNavTab.assistant,
      label: 'AI Assistant',
      group: 'INTEL',
      icon: Icons.smart_toy_outlined),
];

class VaultShell extends StatefulWidget {
  final VaultController controller;

  const VaultShell({super.key, required this.controller});

  @override
  State<VaultShell> createState() => _VaultShellState();
}

class _VaultShellState extends State<VaultShell> with WidgetsBindingObserver {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  final SmsTrackerService _smsTracker = SmsTrackerService();
  bool _showingHub = false;
  bool _smsCheckRunning = false;
  bool _smsModalOpen = false;
  bool _initialSmsCheckDone = false;

  VaultController get c => widget.controller;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    c.addListener(_onControllerUpdated);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _maybeCheckSmsPayments(promptPermissionIfNeeded: true);
    });
  }

  @override
  void didUpdateWidget(covariant VaultShell oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.controller != widget.controller) {
      oldWidget.controller.removeListener(_onControllerUpdated);
      widget.controller.addListener(_onControllerUpdated);
    }
  }

  @override
  void dispose() {
    c.removeListener(_onControllerUpdated);
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _maybeCheckSmsPayments(promptPermissionIfNeeded: false);
    }
  }

  void _onControllerUpdated() {
    if (!_initialSmsCheckDone && c.data != null && mounted) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        _maybeCheckSmsPayments(promptPermissionIfNeeded: true);
      });
    }
  }

  Future<void> _maybeCheckSmsPayments({
    required bool promptPermissionIfNeeded,
    bool userInitiated = false,
  }) async {
    if (!mounted || _smsCheckRunning || _smsModalOpen) return;
    if (!SmsTrackerService.isSupportedPlatform) {
      if (userInitiated) {
        c.showToast('SMS auto-tracking is available on Android APK.');
      }
      return;
    }

    final data = c.data;
    if (data == null || c.authUser == null) return;

    _smsCheckRunning = true;
    try {
      final expCats =
          data.categories.where((cat) => cat.type == 'EXPENSE').toList();

      // Always check queued items first (catches Share Sheet & previously captured notifications).
      final queuedCandidates = await _smsTracker.scanPendingPayments(
        categories: expCats,
      );

      final hasPerm = await _smsTracker.hasSmsPermission();
      if (!hasPerm && queuedCandidates.isEmpty) {
        if (userInitiated) {
          await _smsTracker.markPromptedPermission();
          final shouldOpen = await _showEnableSmsPrompt();
          if (shouldOpen == true) {
            await _smsTracker.requestSmsPermission();
          }
          return;
        } else if (promptPermissionIfNeeded) {
          final alreadyPrompted = await _smsTracker.hasPromptedPermission();
          final enabled = await _smsTracker.isTrackingEnabled();
          if (!alreadyPrompted && enabled && mounted) {
            await _smsTracker.markPromptedPermission();
            final shouldRequest = await _showEnableSmsPrompt();
            if (shouldRequest == true) {
              await _smsTracker.requestSmsPermission();
            }
          }
        }
        return;
      }

      _initialSmsCheckDone = true;

      if (!mounted) return;
      if (queuedCandidates.isEmpty) {
        if (userInitiated) {
          c.showToast('No new payment notifications found.');
        }
        return;
      }

      _smsModalOpen = true;
      await showSmsPaymentsPopup(
        context: context,
        candidates: queuedCandidates,
        expenseCategories: expCats,
        currencySymbol: data.profile.currencySymbol,
        onSaveSelected: (items) async {
          final ok = await c.runAction(
            'Saving ${items.length} SMS payment${items.length == 1 ? '' : 's'}...',
            () => c.api.createExpensesBatch(items),
          );
          if (ok) {
            c.showToast(
              'Saved ${items.length} SMS payment${items.length == 1 ? '' : 's'} to Expenses',
            );
          }
          return ok;
        },
        onMarkProcessed: (allShownIds) =>
            _smsTracker.markSmsProcessed(allShownIds),
      );
    } finally {
      _smsModalOpen = false;
      _smsCheckRunning = false;
    }
  }

  Future<bool?> _showEnableSmsPrompt() {
    return showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AurumColors.surface,
        title: const Row(
          children: [
            Icon(Icons.notifications_active_outlined,
                color: AurumColors.gold, size: 22),
            SizedBox(width: 8),
            Expanded(
              child: Text(
                'Auto-Track Payment Alerts',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
              ),
            ),
          ],
        ),
        content: const Text(
          'Enable Notification Access for "Aurum Vault Payment Detector" to automatically detect bank, UPI, and SMS payment alerts (Play Protect safe — no SMS permission required). You can also share any SMS directly to Aurum Vault.',
          style: TextStyle(
            fontSize: 13,
            color: AurumColors.textSecondary,
            height: 1.4,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text(
              'Not Now',
              style: TextStyle(color: AurumColors.textSecondary),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AurumColors.brandBlue,
              foregroundColor: Colors.white,
            ),
            child: const Text(
              'Open Settings',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
  }

  void _navigateTo(VaultNavTab tab) {
    setState(() => _showingHub = false);
    c.setTab(tab);
  }

  int _bottomNavIndex() {
    if (_showingHub) return 3;
    switch (c.activeTab) {
      case VaultNavTab.overview:
        return 0;
      case VaultNavTab.expenses:
        return 1;
      case VaultNavTab.goals:
        return 2;
      default:
        return 3;
    }
  }

  void _onBottomNavTap(int idx) {
    switch (idx) {
      case 0:
        _navigateTo(VaultNavTab.overview);
        break;
      case 1:
        _navigateTo(VaultNavTab.expenses);
        break;
      case 2:
        _navigateTo(VaultNavTab.goals);
        break;
      case 3:
        setState(() => _showingHub = true);
        break;
    }
  }

  void _openQuickAddMenu() {
    final data = c.data;
    if (data == null) return;
    final expCats =
        data.categories.where((cat) => cat.type == 'EXPENSE').toList();

    showAurumSheet(
      context: context,
      title: 'Quick Entry',
      subtitle: 'Log an expense or credit cashback/earning immediately.',
      builder: (ctx) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ElevatedButton.icon(
            onPressed: () {
              Navigator.of(ctx).pop();
              _navigateTo(VaultNavTab.expenses);
              ExpensesSection.openExpenseModal(
                context: context,
                expenseCategories: expCats,
                currencySymbol: data.profile.currencySymbol,
                activeMonth: c.activeMonth,
                onAddExpense: (p) => c.addExpenseOptimistic(p),
                onCreateSplitDebt: (p) => c.runAction(
                    'Recording split debt...', () => c.api.createDebt(p)),
              );
            },
            icon: const Icon(Icons.add_rounded),
            label: const Text('+ Quick Expense',
                style: TextStyle(fontWeight: FontWeight.w700)),
            style: ElevatedButton.styleFrom(
              backgroundColor: AurumColors.brandBlue,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(vertical: 14),
            ),
          ),
          const SizedBox(height: 10),
          OutlinedButton.icon(
            onPressed: () {
              Navigator.of(ctx).pop();
              _navigateTo(VaultNavTab.earnings);
              EarningsSection.openEarningModal(
                context: context,
                currentBankBalance: data.profile.currentBankBalance,
                currencySymbol: data.profile.currencySymbol,
                activeMonth: c.activeMonth,
                savingsGoals: data.savingsGoals,
                onAddEarning: (p) => c.runAction(
                    'Crediting earning to balance...',
                    () => c.api.createEarning(p)),
                onRouteToGoal: (goalId, amt, deduct) => c.runAction(
                    'Routing earning to savings goal...',
                    () => c.api.contributeGoal(goalId, amt, deduct)),
              );
            },
            icon: const Icon(Icons.add_rounded),
            label: const Text('+ Quick Earning / Cashback',
                style: TextStyle(fontWeight: FontWeight.w700)),
            style: OutlinedButton.styleFrom(
              foregroundColor: AurumColors.emeraldLight,
              side: BorderSide(color: AurumColors.emerald.withOpacity(0.5)),
              padding: const EdgeInsets.symmetric(vertical: 14),
            ),
          ),
        ],
      ),
    );
  }

  void _openProfileModal() {
    final data = c.data;
    if (data == null) return;
    showProfileModal(
      context: context,
      profile: data.profile,
      onSave: (payload) => c.runAction(
        'Updating salary & balance...',
        () => c.api.updateProfile(payload),
      ),
    );
  }

  void _openInvoiceModal() {
    final data = c.data;
    final user = c.authUser;
    if (data == null || user == null) return;
    showInvoiceModal(context: context, data: data, user: user);
  }

  @override
  Widget build(BuildContext context) {
    final data = c.data;
    final user = c.authUser!;
    final sym = data?.profile.currencySymbol ?? '₹';

    return Scaffold(
      key: _scaffoldKey,
      appBar: AppBar(
        backgroundColor: AurumColors.sidebar,
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(height: 1, color: AurumColors.borderSubtle),
        ),
        leading: IconButton(
          icon: const Icon(Icons.menu_rounded),
          onPressed: () => _scaffoldKey.currentState?.openDrawer(),
          tooltip: 'All Vault Sections',
        ),
        titleSpacing: 0,
        title: FittedBox(
          fit: BoxFit.scaleDown,
          alignment: Alignment.centerLeft,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
            decoration: BoxDecoration(
              color: AurumColors.surface,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AurumColors.borderSubtle),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                InkWell(
                  onTap: () => c.changeMonth(-1),
                  borderRadius: BorderRadius.circular(8),
                  child: const Padding(
                    padding: EdgeInsets.all(4),
                    child: Icon(Icons.chevron_left_rounded,
                        size: 18, color: AurumColors.textSecondary),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 6),
                  child: Text(
                    VaultController.formatMonthLabel(c.activeMonth),
                    style: const TextStyle(
                        fontSize: 12, fontWeight: FontWeight.w700),
                  ),
                ),
                InkWell(
                  onTap: () => c.changeMonth(1),
                  borderRadius: BorderRadius.circular(8),
                  child: const Padding(
                    padding: EdgeInsets.all(4),
                    child: Icon(Icons.chevron_right_rounded,
                        size: 18, color: AurumColors.textSecondary),
                  ),
                ),
              ],
            ),
          ),
        ),
        actions: [
          IconButton(
            onPressed: _openQuickAddMenu,
            tooltip: 'Quick Expense / Earning',
            visualDensity: VisualDensity.compact,
            constraints: const BoxConstraints(minWidth: 36, minHeight: 36),
            icon: const Icon(Icons.add_circle_rounded,
                color: AurumColors.gold, size: 21),
          ),
          IconButton(
            onPressed: () => _navigateTo(VaultNavTab.assistant),
            tooltip: 'AI Assistant',
            visualDensity: VisualDensity.compact,
            constraints: const BoxConstraints(minWidth: 36, minHeight: 36),
            icon: Icon(
              Icons.smart_toy_outlined,
              size: 19,
              color: !_showingHub && c.activeTab == VaultNavTab.assistant
                  ? AurumColors.gold
                  : AurumColors.textSecondary,
            ),
          ),
          IconButton(
            onPressed: data == null ? null : _openInvoiceModal,
            tooltip: 'Invoice / Statement',
            visualDensity: VisualDensity.compact,
            constraints: const BoxConstraints(minWidth: 36, minHeight: 36),
            icon: const Icon(Icons.file_download_outlined,
                color: AurumColors.gold, size: 19),
          ),
          IconButton(
            onPressed: data == null ? null : _openProfileModal,
            tooltip: 'Salary & Balance',
            visualDensity: VisualDensity.compact,
            constraints: const BoxConstraints(minWidth: 36, minHeight: 36),
            icon: const Icon(Icons.tune_rounded,
                color: AurumColors.textSecondary, size: 19),
          ),
        ],
      ),
      drawer: Drawer(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 10),
                child: Row(
                  children: [
                    Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: AurumColors.borderGold),
                        color: AurumColors.goldMuted,
                      ),
                      child: const Icon(Icons.savings_rounded,
                          color: AurumColors.gold, size: 20),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('AURUM VAULT',
                              style: TextStyle(
                                  fontSize: 14, fontWeight: FontWeight.w800)),
                          Text(user.name,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                  fontSize: 11,
                                  color: AurumColors.textSecondary)),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                  children: [
                    const Padding(
                      padding: EdgeInsets.fromLTRB(10, 8, 10, 4),
                      child: Text('CORE VAULT',
                          style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              color: AurumColors.textMuted)),
                    ),
                    ..._allNavItems
                        .where((i) => i.group == 'CORE')
                        .map(_drawerTile),
                    const Padding(
                      padding: EdgeInsets.fromLTRB(10, 12, 10, 4),
                      child: Text('INTELLIGENCE OS',
                          style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              color: AurumColors.gold)),
                    ),
                    ..._allNavItems
                        .where((i) => i.group == 'INTEL')
                        .map(_drawerTile),
                  ],
                ),
              ),
              if (data != null)
                Padding(
                  padding: const EdgeInsets.fromLTRB(14, 8, 14, 8),
                  child: AurumCard(
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const Text('Bank Balance',
                                style: TextStyle(
                                    fontSize: 11,
                                    color: AurumColors.textSecondary)),
                            InkWell(
                              onTap: () {
                                Navigator.of(context).pop();
                                _openProfileModal();
                              },
                              child: const Text('Edit',
                                  style: TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w700,
                                      color: AurumColors.gold)),
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text(
                          formatMoney(data.profile.currentBankBalance, sym),
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            fontFeatures: [FontFeature.tabularFigures()],
                          ),
                        ),
                        const Divider(height: 14),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const Text('Salary',
                                style: TextStyle(
                                    fontSize: 11,
                                    color: AurumColors.textSecondary)),
                            Text(
                              formatMoney(data.profile.currentSalary, sym),
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                fontFeatures: [FontFeature.tabularFigures()],
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 0, 14, 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    OutlinedButton.icon(
                      onPressed: data == null
                          ? null
                          : () {
                              Navigator.of(context).pop();
                              _openInvoiceModal();
                            },
                      icon: const Icon(Icons.file_download_outlined, size: 15),
                      label: const Text('Download Full Invoice',
                          style: TextStyle(fontSize: 12)),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AurumColors.gold,
                        side: const BorderSide(color: AurumColors.borderGold),
                      ),
                    ),
                    const SizedBox(height: 6),
                    OutlinedButton.icon(
                      onPressed: () {
                        Navigator.of(context).pop();
                        c.runAction('Starting new month...',
                            () => c.api.startNewMonth());
                      },
                      icon: const Icon(Icons.restart_alt_rounded, size: 15),
                      label: const Text('Reset Monthly Dues',
                          style: TextStyle(fontSize: 12)),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AurumColors.textSecondary,
                        side:
                            const BorderSide(color: AurumColors.borderSubtle),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            user.email,
                            softWrap: true,
                            style: const TextStyle(
                                fontSize: 11,
                                color: AurumColors.textSecondary),
                          ),
                        ),
                        IconButton(
                          onPressed: () {
                            Navigator.of(context).pop();
                            c.signOut();
                          },
                          tooltip: 'Sign Out',
                          icon: const Icon(Icons.logout_rounded,
                              size: 18, color: AurumColors.gold),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
      body: Stack(
        children: [
          RefreshIndicator(
            color: AurumColors.gold,
            backgroundColor: AurumColors.surface,
            onRefresh: c.loadAll,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
              children: [
                if (c.error != null) ...[
                  AurumCard(
                    borderColor: AurumColors.borderGold,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Action / Connection Notice',
                            style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: AurumColors.gold)),
                        const SizedBox(height: 4),
                        Text(c.error!,
                            style: const TextStyle(
                                fontSize: 12, color: AurumColors.textPrimary)),
                        const SizedBox(height: 10),
                        ElevatedButton.icon(
                          onPressed: c.loadAll,
                          icon: const Icon(Icons.refresh_rounded, size: 15),
                          label: const Text('Retry',
                              style: TextStyle(fontWeight: FontWeight.w700)),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AurumColors.brandBlue,
                            foregroundColor: Colors.white,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                ],
                if (_showingHub)
                  _buildVaultHub()
                else if (c.loading && data == null)
                  const Padding(
                    padding: EdgeInsets.only(top: 80),
                    child: Center(
                      child: CircularProgressIndicator(color: AurumColors.gold),
                    ),
                  )
                else if (data != null)
                  _buildActiveSection(data, user, sym),
              ],
            ),
          ),
          if (c.syncing || c.busyMessage != null)
            const Positioned(
              top: 0,
              left: 0,
              right: 0,
              child: LinearProgressIndicator(
                minHeight: 2.5,
                color: AurumColors.gold,
                backgroundColor: Colors.transparent,
              ),
            ),
          if (c.toastMessage != null)
            Positioned(
              left: 16,
              right: 16,
              bottom: 14,
              child: Material(
                color: Colors.transparent,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  decoration: BoxDecoration(
                    color: AurumColors.sidebar,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: AurumColors.borderGold),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.35),
                        blurRadius: 12,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.check_circle_rounded,
                          size: 16, color: AurumColors.gold),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          c.toastMessage!,
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: AurumColors.textPrimary,
                          ),
                        ),
                      ),
                      if (c.toastActionLabel != null) ...[
                        const SizedBox(width: 8),
                        TextButton(
                          onPressed: c.triggerToastAction,
                          style: TextButton.styleFrom(
                            foregroundColor: AurumColors.gold,
                            padding: const EdgeInsets.symmetric(
                                horizontal: 10, vertical: 4),
                            minimumSize: Size.zero,
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          ),
                          child: Text(
                            c.toastActionLabel!,
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                      ],
                      IconButton(
                        onPressed: c.dismissToast,
                        icon: const Icon(Icons.close_rounded,
                            size: 16, color: AurumColors.textSecondary),
                        visualDensity: VisualDensity.compact,
                        constraints:
                            const BoxConstraints(minWidth: 28, minHeight: 28),
                        padding: EdgeInsets.zero,
                      ),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
      // Low-icon Bottom Navigation Bar (ONLY 4 items)
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(
          color: AurumColors.sidebar,
          border: Border(top: BorderSide(color: AurumColors.borderSubtle)),
        ),
        child: NavigationBar(
          backgroundColor: AurumColors.sidebar,
          indicatorColor: AurumColors.goldMuted,
          selectedIndex: _bottomNavIndex(),
          onDestinationSelected: _onBottomNavTap,
          labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
          destinations: const [
            NavigationDestination(
              icon: Icon(Icons.dashboard_outlined),
              selectedIcon: Icon(Icons.dashboard_rounded, color: AurumColors.gold),
              label: 'Home',
            ),
            NavigationDestination(
              icon: Icon(Icons.local_gas_station_outlined),
              selectedIcon:
                  Icon(Icons.local_gas_station_rounded, color: AurumColors.gold),
              label: 'Expenses',
            ),
            NavigationDestination(
              icon: Icon(Icons.savings_outlined),
              selectedIcon: Icon(Icons.savings_rounded, color: AurumColors.gold),
              label: 'Goals',
            ),
            NavigationDestination(
              icon: Icon(Icons.grid_view_outlined),
              selectedIcon: Icon(Icons.grid_view_rounded, color: AurumColors.gold),
              label: 'Vault',
            ),
          ],
        ),
      ),
    );
  }

  Widget _drawerTile(_NavMeta item) {
    final active = !_showingHub && c.activeTab == item.tab;
    return ListTile(
      dense: true,
      selected: active,
      selectedTileColor: AurumColors.goldMuted,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      leading: Icon(
        item.icon,
        size: 18,
        color: active ? AurumColors.gold : AurumColors.textSecondary,
      ),
      title: Text(
        item.label,
        style: TextStyle(
          fontSize: 13,
          fontWeight: active ? FontWeight.w700 : FontWeight.w500,
          color: active ? AurumColors.gold : AurumColors.textPrimary,
        ),
      ),
      onTap: () {
        Navigator.of(context).pop();
        _navigateTo(item.tab);
      },
    );
  }

  Widget _buildVaultHub() {
    final coreHubItems = _allNavItems
        .where((i) => i.group == 'CORE' && i.tab != VaultNavTab.overview)
        .toList();
    final intelHubItems =
        _allNavItems.where((i) => i.group == 'INTEL').toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text('VAULT & INTELLIGENCE HUB',
            style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w800,
                color: AurumColors.gold,
                letterSpacing: 0.6)),
        const SizedBox(height: 4),
        const Text(
          'Access every Core Vault & Intelligence OS module from here or the top menu.',
          style: TextStyle(fontSize: 12, color: AurumColors.textSecondary),
        ),
        const SizedBox(height: 14),
        const Text('CORE VAULT',
            style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: AurumColors.textMuted)),
        const SizedBox(height: 8),
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 10,
          crossAxisSpacing: 10,
          childAspectRatio: 2.1,
          children: coreHubItems
              .map(_hubCard)
              .toList(),
        ),
        const SizedBox(height: 16),
        const Text('INTELLIGENCE OS',
            style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: AurumColors.gold)),
        const SizedBox(height: 8),
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 10,
          crossAxisSpacing: 10,
          childAspectRatio: 2.1,
          children: intelHubItems
              .map(_hubCard)
              .toList(),
        ),
        const SizedBox(height: 16),
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text('VAULT UTILITIES',
                  style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      color: AurumColors.textMuted)),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  OutlinedButton.icon(
                    onPressed: c.data == null
                        ? null
                        : () => _maybeCheckSmsPayments(
                              promptPermissionIfNeeded: true,
                              userInitiated: true,
                            ),
                    icon: const Icon(Icons.sms_outlined, size: 15),
                    label: const Text('Scan SMS Payments'),
                  ),
                  OutlinedButton.icon(
                    onPressed: _openProfileModal,
                    icon: const Icon(Icons.tune_rounded, size: 15),
                    label: const Text('Salary & Balance'),
                  ),
                  OutlinedButton.icon(
                    onPressed: _openInvoiceModal,
                    icon: const Icon(Icons.file_download_outlined, size: 15),
                    label: const Text('Full Invoice'),
                  ),
                  OutlinedButton.icon(
                    onPressed: () => c.runAction(
                        'Starting new month...', () => c.api.startNewMonth()),
                    icon: const Icon(Icons.restart_alt_rounded, size: 15),
                    label: const Text('Reset Monthly Dues'),
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _hubCard(_NavMeta item) {
    return AurumCard(
      padding: const EdgeInsets.all(12),
      onTap: () => _navigateTo(item.tab),
      child: Row(
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              color: AurumColors.goldMuted,
              borderRadius: BorderRadius.circular(9),
              border: Border.all(color: AurumColors.borderGold),
            ),
            child: Icon(item.icon, size: 17, color: AurumColors.gold),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              item.label,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildActiveSection(DashboardData data, AuthUser user, String sym) {
    switch (c.activeTab) {
      case VaultNavTab.overview:
        return OverviewSection(
          data: data,
          intelligence: c.intelligence,
          onEditProfile: _openProfileModal,
          onQuickAddExpense: () {
            _navigateTo(VaultNavTab.expenses);
            ExpensesSection.openExpenseModal(
              context: context,
              expenseCategories:
                  data.categories.where((cat) => cat.type == 'EXPENSE').toList(),
              currencySymbol: sym,
              activeMonth: c.activeMonth,
              onAddExpense: (p) =>
                  c.runAction('Saving expense...', () => c.api.createExpense(p)),
              onCreateSplitDebt: (p) => c.runAction(
                  'Recording split debt...', () => c.api.createDebt(p)),
            );
          },
          onQuickAddEarning: () {
            _navigateTo(VaultNavTab.earnings);
            EarningsSection.openEarningModal(
              context: context,
              currentBankBalance: data.profile.currentBankBalance,
              currencySymbol: sym,
              activeMonth: c.activeMonth,
              savingsGoals: data.savingsGoals,
              onAddEarning: (p) => c.runAction(
                  'Crediting earning to balance...',
                  () => c.api.createEarning(p)),
              onRouteToGoal: (goalId, amt, deduct) => c.runAction(
                  'Routing earning to savings goal...',
                  () => c.api.contributeGoal(goalId, amt, deduct)),
            );
          },
          onOpenInvoiceModal: _openInvoiceModal,
          onToggleSalaryCredited: ([adjustBalance = true]) => c.runAction(
            'Updating salary credit...',
            () => c.api.toggleSalaryCredited(c.activeMonth, adjustBalance),
          ),
          onToggleEmi: (id) =>
              c.runAction('Updating EMI...', () => c.api.toggleEmiPaid(id, true)),
          onToggleBill: (id) => c.runAction(
              'Updating bill...', () => c.api.toggleBillPaid(id, true)),
          onToggleAllowance: (id) => c.runAction(
            'Updating allowance...',
            () => c.api.toggleAllowanceSent(id, true, c.activeMonth),
          ),
          onNavigate: _navigateTo,
        );

      case VaultNavTab.expenses:
        return ExpensesSection(
          expenses: data.expenses,
          getCategories: () => c.data?.categories ?? data.categories,
          currencySymbol: sym,
          activeMonth: c.activeMonth,
          monthlyBudget:
              data.summary.currentSalary > data.summary.monthlySavingsTarget
                  ? data.summary.currentSalary -
                      data.summary.monthlySavingsTarget
                  : data.summary.currentSalary,
          userId: user.id,
          onAddExpense: (p) => c.addExpenseOptimistic(p),
          onBatchImportExpenses: (items) => c.runAction(
              'Importing ${items.length} expenses...',
              () => c.api.createExpensesBatch(items)),
          onCreateSplitDebt: (p) => c.runAction(
              'Recording split debt...', () => c.api.createDebt(p)),
          onUpdateExpense: (id, p) => c.runAction(
              'Updating expense...', () => c.api.updateExpense(id, p)),
          onDeleteExpense: (id) => c.deleteExpenseOptimistic(id),
          onCreateCategory: (p) => c.runAction(
              'Adding category...', () => c.api.createCategory(p)),
          onUpdateCategory: (id, p) => c.runAction(
              'Updating category...', () => c.api.updateCategory(id, p)),
          onDeleteCategory: (id) => c.runAction(
              'Deleting category...', () => c.api.deleteCategory(id)),
        );

      case VaultNavTab.earnings:
        return EarningsSection(
          earnings: data.earnings,
          currentBankBalance: data.profile.currentBankBalance,
          currencySymbol: sym,
          activeMonth: c.activeMonth,
          userId: user.id,
          savingsGoals: data.savingsGoals,
          onAddEarning: (p) => c.runAction(
              'Crediting earning to balance...', () => c.api.createEarning(p)),
          onRouteToGoal: (goalId, amt, deduct) => c.runAction(
              'Routing earning to savings goal...',
              () => c.api.contributeGoal(goalId, amt, deduct)),
          onUpdateEarning: (id, p) => c.runAction(
              'Updating earning...', () => c.api.updateEarning(id, p)),
          onDeleteEarning: (id) =>
              c.runAction('Deleting earning...', () => c.api.deleteEarning(id)),
        );

      case VaultNavTab.commitments:
        return CommitmentsSection(
          emis: data.emis,
          bills: data.bills,
          getCategories: () => c.data?.categories ?? data.categories,
          currencySymbol: sym,
          user: user,
          vaultName: data.profile.ownerName,
          activeMonth: c.activeMonth,
          salaryDay: data.profile.salaryDay,
          salaryIsFlexible: data.profile.salaryIsFlexible,
          salaryCreditedThisMonth: data.summary.salaryCreditedThisMonth,
          currentSalary: data.summary.currentSalary,
          debtManager: c.intelligence?.debtManager,
          onAddEmi: (p) =>
              c.runAction('Adding EMI...', () => c.api.createEmi(p)),
          onUpdateEmi: (id, p) =>
              c.runAction('Updating EMI...', () => c.api.updateEmi(id, p)),
          onToggleEmi: (id, adj) =>
              c.runAction('Updating EMI...', () => c.api.toggleEmiPaid(id, adj)),
          onDeleteEmi: (id) =>
              c.runAction('Deleting EMI...', () => c.api.deleteEmi(id)),
          onAddBill: (p) =>
              c.runAction('Adding bill...', () => c.api.createBill(p)),
          onUpdateBill: (id, p) =>
              c.runAction('Updating bill...', () => c.api.updateBill(id, p)),
          onToggleBill: (id, adj) => c.runAction(
              'Updating bill...', () => c.api.toggleBillPaid(id, adj)),
          onDeleteBill: (id) =>
              c.runAction('Deleting bill...', () => c.api.deleteBill(id)),
          onCreateCategory: (p) => c.runAction(
              'Adding category...', () => c.api.createCategory(p)),
          onUpdateCategory: (id, p) => c.runAction(
              'Updating category...', () => c.api.updateCategory(id, p)),
          onDeleteCategory: (id) => c.runAction(
              'Deleting category...', () => c.api.deleteCategory(id)),
        );

      case VaultNavTab.debtHome:
        return DebtHomeSection(
          debts: data.debts,
          homeAllowances: data.homeAllowances,
          currencySymbol: sym,
          activeMonth: c.activeMonth,
          user: user,
          vaultName: data.profile.ownerName,
          api: c.api,
          onAddDebt: (p) =>
              c.runAction('Saving debt...', () => c.api.createDebt(p)),
          onUpdateDebt: (id, p) =>
              c.runAction('Updating debt...', () => c.api.updateDebt(id, p)),
          onRepayDebt: (id, amt, adj, meta) => c.runActionWithResult(
              'Recording repayment...',
              () => c.api.repayDebt(id, amt, adj, meta: meta)),
          onSendDebtWhatsapp: (id) => c.runActionWithResult(
              'Sending WhatsApp receipt...',
              () => c.api.sendDebtWhatsappReceipt(id)),
          onDeleteDebt: (id) =>
              c.runAction('Deleting debt...', () => c.api.deleteDebt(id)),
          onAddAllowance: (p) => c.runAction('Saving home allowance...',
              () => c.api.createHomeAllowance(p)),
          onUpdateAllowance: (id, p) => c.runAction('Updating home allowance...',
              () => c.api.updateHomeAllowance(id, p)),
          onToggleAllowance: (id, adj) => c.runAction(
              'Updating home allowance...',
              () => c.api.toggleAllowanceSent(id, adj, c.activeMonth)),
          onDeleteAllowance: (id) => c.runAction(
              'Deleting home allowance...', () => c.api.deleteHomeAllowance(id)),
        );

      case VaultNavTab.goals:
        return GoalsSection(
          goals: data.savingsGoals,
          currencySymbol: sym,
          user: user,
          vaultName: data.profile.ownerName,
          savingsPlanner: c.intelligence?.savingsPlanner,
          onAddGoal: (p) =>
              c.runAction('Creating goal...', () => c.api.createGoal(p)),
          onUpdateGoal: (id, p) =>
              c.runAction('Updating goal...', () => c.api.updateGoal(id, p)),
          onContributeGoal: (id, amt, ded) => c.runAction(
              'Adding savings...', () => c.api.contributeGoal(id, amt, ded)),
          onDeleteGoal: (id) =>
              c.runAction('Deleting goal...', () => c.api.deleteGoal(id)),
        );

      case VaultNavTab.hobby:
        return HobbyTrackerSection(api: c.api, currencySymbol: sym);

      case VaultNavTab.netWorth:
        if (c.intelligence == null) {
          return _unavailableCard('Intelligence Engine Unavailable',
              'Unable to load intelligence analytics right now.');
        }
        return NetWorthSection(
          intelligence: c.intelligence!,
          currencySymbol: sym,
          onAddAsset: (p) =>
              c.runAction('Saving asset...', () => c.api.createAsset(p)),
          onUpdateAsset: (id, p) =>
              c.runAction('Updating asset...', () => c.api.updateAsset(id, p)),
          onDeleteAsset: (id) =>
              c.runAction('Deleting asset...', () => c.api.deleteAsset(id)),
        );

      case VaultNavTab.analytics:
        if (c.intelligence == null) {
          return _unavailableCard('Intelligence Engine Unavailable',
              'Unable to load intelligence analytics right now.');
        }
        return AnalyticsSection(
          intelligence: c.intelligence!,
          currencySymbol: sym,
        );

      case VaultNavTab.forecast:
        if (c.intelligence == null) {
          return _unavailableCard('Intelligence Engine Unavailable',
              'Unable to load intelligence analytics right now.');
        }
        return ForecastSection(
          intelligence: c.intelligence!,
          currencySymbol: sym,
        );

      case VaultNavTab.assistant:
        if (c.intelligence == null) {
          return _unavailableCard('Intelligence Engine Unavailable',
              'Unable to load intelligence analytics right now.');
        }
        return AssistantSection(
          api: c.api,
          intelligence: c.intelligence!,
          activeMonth: c.activeMonth,
        );
    }
  }

  Widget _unavailableCard(String title, String message) {
    return AurumCard(
      child: Column(
        children: [
          Text(title,
              style:
                  const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
          const SizedBox(height: 6),
          Text(message,
              textAlign: TextAlign.center,
              style: const TextStyle(
                  fontSize: 12, color: AurumColors.textSecondary)),
          const SizedBox(height: 12),
          ElevatedButton.icon(
            onPressed: c.loadAll,
            icon: const Icon(Icons.refresh_rounded, size: 15),
            label: const Text('Retry Sync',
                style: TextStyle(fontWeight: FontWeight.w700)),
            style: ElevatedButton.styleFrom(
              backgroundColor: AurumColors.brandBlue,
              foregroundColor: Colors.white,
            ),
          ),
        ],
      ),
    );
  }
}
