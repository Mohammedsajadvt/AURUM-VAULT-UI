import 'package:flutter/material.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../theme/aurum_theme.dart';
import '../../widgets/aurum_widgets.dart';

class OverviewSection extends StatelessWidget {
  final DashboardData data;
  final IntelligenceData? intelligence;
  final VoidCallback onEditProfile;
  final VoidCallback onQuickAddExpense;
  final VoidCallback onQuickAddEarning;
  final VoidCallback onOpenInvoiceModal;
  final Future<void> Function([bool adjustBalance]) onToggleSalaryCredited;
  final Future<void> Function(String id) onToggleEmi;
  final Future<void> Function(String id) onToggleBill;
  final Future<void> Function(String id) onToggleAllowance;
  final void Function(VaultNavTab tab) onNavigate;

  const OverviewSection({
    super.key,
    required this.data,
    required this.intelligence,
    required this.onEditProfile,
    required this.onQuickAddExpense,
    required this.onQuickAddEarning,
    required this.onOpenInvoiceModal,
    required this.onToggleSalaryCredited,
    required this.onToggleEmi,
    required this.onToggleBill,
    required this.onToggleAllowance,
    required this.onNavigate,
  });

  Future<void> _openSalaryCreditSheet(BuildContext context) {
    final summary = data.summary;
    final sym = data.profile.currencySymbol;
    final isCurrentlyCredited = summary.salaryCreditedThisMonth;
    var targetCredited = true;
    var adjustBalance = true;
    var saving = false;

    return showAurumSheet(
      context: context,
      title: 'Salary Credit Status',
      subtitle: 'Changes only apply when you tap Submit.',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setState) {
          final changed = targetCredited != isCurrentlyCredited;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AurumColors.obsidian,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AurumColors.borderSubtle),
                ),
                child: Column(
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text('Monthly Salary',
                            style: TextStyle(
                                fontSize: 12,
                                color: AurumColors.textSecondary)),
                        Text(
                          formatMoney(summary.currentSalary, sym),
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            fontFeatures: [FontFeature.tabularFigures()],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text('Current Status',
                            style: TextStyle(
                                fontSize: 12,
                                color: AurumColors.textSecondary)),
                        Text(
                          isCurrentlyCredited
                              ? 'Credited${summary.salaryCreditedDate != null ? ' (${summary.salaryCreditedDate})' : ''}'
                              : 'Not Credited',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: isCurrentlyCredited
                                ? AurumColors.emeraldLight
                                : AurumColors.gold,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => setState(() => targetCredited = true),
                      style: OutlinedButton.styleFrom(
                        backgroundColor: targetCredited
                            ? AurumColors.emerald.withOpacity(0.15)
                            : AurumColors.obsidian,
                        foregroundColor: targetCredited
                            ? AurumColors.emeraldLight
                            : AurumColors.textSecondary,
                        side: BorderSide(
                          color: targetCredited
                              ? AurumColors.emerald.withOpacity(0.55)
                              : AurumColors.borderSubtle,
                        ),
                        padding: const EdgeInsets.symmetric(vertical: 12),
                      ),
                      child: const Text('Credited',
                          style: TextStyle(fontWeight: FontWeight.w700)),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => setState(() => targetCredited = false),
                      style: OutlinedButton.styleFrom(
                        backgroundColor: !targetCredited
                            ? AurumColors.rose.withOpacity(0.15)
                            : AurumColors.obsidian,
                        foregroundColor: !targetCredited
                            ? AurumColors.roseLight
                            : AurumColors.textSecondary,
                        side: BorderSide(
                          color: !targetCredited
                              ? AurumColors.rose.withOpacity(0.55)
                              : AurumColors.borderSubtle,
                        ),
                        padding: const EdgeInsets.symmetric(vertical: 12),
                      ),
                      child: const Text('Not Credited',
                          style: TextStyle(fontWeight: FontWeight.w700)),
                    ),
                  ),
                ],
              ),
              if (changed) ...[
                const SizedBox(height: 8),
                CheckboxListTile(
                  value: adjustBalance,
                  onChanged: (v) => setState(() => adjustBalance = v ?? true),
                  contentPadding: EdgeInsets.zero,
                  controlAffinity: ListTileControlAffinity.leading,
                  title: Text(
                    targetCredited
                        ? 'Add ${formatMoney(summary.currentSalary, sym)} to Current Bank Balance'
                        : 'Deduct ${formatMoney(summary.currentSalary, sym)} from Current Bank Balance',
                    style: const TextStyle(fontSize: 12),
                  ),
                ),
              ],
              const SizedBox(height: 14),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => Navigator.of(ctx).pop(),
                      child: const Text('Cancel'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: ElevatedButton(
                      onPressed: saving
                          ? null
                          : () async {
                              if (!changed) {
                                Navigator.of(ctx).pop();
                                return;
                              }
                              setState(() => saving = true);
                              await onToggleSalaryCredited(adjustBalance);
                              if (ctx.mounted) Navigator.of(ctx).pop();
                            },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AurumColors.gold,
                        foregroundColor: AurumColors.obsidian,
                        padding: const EdgeInsets.symmetric(vertical: 13),
                      ),
                      child: Text(
                        saving ? 'Updating...' : 'Submit',
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final profile = data.profile;
    final summary = data.summary;
    final sym = profile.currencySymbol;

    final isEmpty = profile.currentSalary == 0 &&
        profile.currentBankBalance == 0 &&
        data.emis.isEmpty &&
        data.bills.isEmpty &&
        data.expenses.isEmpty;

    final allocationBase = [
      summary.currentSalary,
      summary.totalOutflow,
      1.0,
    ].reduce((a, b) => a > b ? a : b);

    final segments = [
      _AllocSeg('EMIs', summary.totalMonthlyEmi, AurumColors.gold),
      _AllocSeg('Bills', summary.totalMonthlyBills, AurumColors.gold.withOpacity(0.75)),
      _AllocSeg('Home', summary.totalHomeAllowance, AurumColors.gold.withOpacity(0.5)),
      _AllocSeg('Expenses', summary.totalMonthExpenses, const Color(0xFFA1A1AA)),
      _AllocSeg(
        'Projected Savings',
        summary.projectedMonthlySavings < 0 ? 0 : summary.projectedMonthlySavings,
        AurumColors.emerald,
      ),
    ];

    final expCatNames = <String>{
      ...data.categories.where((c) => c.type == 'EXPENSE').map((c) => c.name),
      ...summary.expensesByCategory.keys,
    }.toList();
    final expenseCategories = expCatNames
        .map((name) => MapEntry(name, summary.expensesByCategory[name] ?? 0.0))
        .toList()
      ..sort((a, b) => b.value.compareTo(a.value));
    final maxCat = expenseCategories.fold<double>(
        1.0, (m, e) => e.value > m ? e.value : m);

    final pendingItems = <_PendingAction>[
      if (summary.currentSalary > 0 && !summary.salaryCreditedThisMonth)
        _PendingAction(
          id: 'salary-credit',
          type: 'SALARY',
          title: 'Monthly Salary Credit',
          subtitle: profile.salaryIsFlexible
              ? 'Flexible · Expected after day ${profile.salaryDay > 0 ? profile.salaryDay : 5}'
              : 'Day ${profile.salaryDay > 0 ? profile.salaryDay : 5} · Add to Bank Balance',
          amount: summary.currentSalary,
          actionLabel: 'Mark Credited',
          isPositive: true,
          onTap: () => _openSalaryCreditSheet(context),
        ),
      ...data.emis.where((e) => e.active && !e.paidCurrentMonth).map(
            (e) => _PendingAction(
              id: e.id,
              type: 'EMI',
              title: e.title,
              subtitle:
                  '${e.lender.isEmpty ? 'Loan' : e.lender} · Fixed Day ${e.dueDay}',
              amount: e.monthlyAmount,
              actionLabel: 'Mark Paid',
              isPositive: false,
              onTap: () => onToggleEmi(e.id),
            ),
          ),
      ...data.bills.where((b) => !b.paidCurrentMonth).map(
            (b) => _PendingAction(
              id: b.id,
              type: 'BILL',
              title: b.title,
              subtitle:
                  '${b.category} · ${b.dueDay > 0 ? 'Day ${b.dueDay}' : 'Flexible'}',
              amount: b.amount,
              actionLabel: 'Mark Paid',
              isPositive: false,
              onTap: () => onToggleBill(b.id),
            ),
          ),
      ...data.homeAllowances.where((h) => !h.sentThisMonth).map(
            (h) => _PendingAction(
              id: h.id,
              type: 'HOME',
              title: h.recipient,
              subtitle: 'Home Allowance · ${h.frequency}',
              amount: h.amount,
              actionLabel: 'Mark Paid',
              isPositive: false,
              onTap: () => onToggleAllowance(h.id),
            ),
          ),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (isEmpty) ...[
          AurumCard(
            borderColor: AurumColors.borderGold,
            gradient: const LinearGradient(
              colors: [Color(0x22D4AF37), AurumColors.surface],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    Icon(Icons.auto_awesome_rounded,
                        size: 16, color: AurumColors.gold),
                    SizedBox(width: 6),
                    Text(
                      'WELCOME TO YOUR VAULT',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: AurumColors.gold,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                const Text(
                  'Add your Current Salary & Bank Balance to get started',
                  style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 4),
                const Text(
                  'Track EMIs, bills, debts, family allowance, daily expenses, and savings goals.',
                  style: TextStyle(
                      fontSize: 12, color: AurumColors.textSecondary),
                ),
                const SizedBox(height: 12),
                ElevatedButton(
                  onPressed: onEditProfile,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AurumColors.gold,
                    foregroundColor: AurumColors.obsidian,
                  ),
                  child: const Text('Set Salary & Balance',
                      style: TextStyle(fontWeight: FontWeight.w700)),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
        ],

        // Hero Bank Balance Card
        AurumCard(
          borderColor: AurumColors.borderGold,
          gradient: const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              AurumColors.elevated,
              AurumColors.surface,
              AurumColors.obsidian,
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Row(
                    children: [
                      Icon(Icons.account_balance_rounded,
                          size: 16, color: AurumColors.gold),
                      SizedBox(width: 6),
                      Text(
                        'CURRENT BANK BALANCE',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: AurumColors.gold,
                          letterSpacing: 0.5,
                        ),
                      ),
                    ],
                  ),
                  InkWell(
                    onTap: onEditProfile,
                    borderRadius: BorderRadius.circular(8),
                    child: Container(
                      padding: const EdgeInsets.all(6),
                      decoration: BoxDecoration(
                        color: Colors.white.withOpacity(0.06),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: AurumColors.borderSubtle),
                      ),
                      child: const Icon(Icons.edit_outlined,
                          size: 14, color: AurumColors.textSecondary),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                formatMoney(summary.currentBankBalance, sym),
                style: const TextStyle(
                  fontSize: 28,
                  fontWeight: FontWeight.w800,
                  color: AurumColors.textPrimary,
                  fontFeatures: [FontFeature.tabularFigures()],
                ),
              ),
              const SizedBox(height: 6),
              Text(
                !summary.salaryCreditedThisMonth && summary.currentSalary > 0
                    ? 'After salary: ${formatMoney(summary.currentBankBalance + summary.currentSalary, sym)}${summary.preSalaryEmiDue > 0 ? ' · Pre-salary EMI: ${formatMoney(summary.preSalaryEmiDue, sym)}' : ''}'
                    : 'Liquid cash available across accounts',
                style: const TextStyle(
                    fontSize: 12, color: AurumColors.textSecondary),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),

        // Salary Card
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Row(
                    children: [
                      Icon(Icons.wallet_rounded,
                          size: 16, color: AurumColors.gold),
                      SizedBox(width: 6),
                      Text(
                        'CURRENT SALARY',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: AurumColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                  InkWell(
                    onTap: onEditProfile,
                    child: const Icon(Icons.edit_outlined,
                        size: 16, color: AurumColors.textSecondary),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                formatMoney(summary.currentSalary, sym),
                style: const TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.w800,
                  fontFeatures: [FontFeature.tabularFigures()],
                ),
              ),
              if (summary.totalMonthEarnings > 0) ...[
                const SizedBox(height: 4),
                Text(
                  '+${formatMoney(summary.totalMonthEarnings, sym)} cashback / extra earnings',
                  style: const TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: AurumColors.emeraldLight,
                  ),
                ),
              ],
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                child: Wrap(
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    Text(
                      profile.salaryIsFlexible
                          ? 'Flexible · After day ${profile.salaryDay > 0 ? profile.salaryDay : 5}'
                          : 'Fixed · Day ${profile.salaryDay > 0 ? profile.salaryDay : 5}',
                      style: const TextStyle(
                          fontSize: 12, color: AurumColors.textSecondary),
                    ),
                    if (summary.currentSalary > 0)
                      InkWell(
                        onTap: () => _openSalaryCreditSheet(context),
                        borderRadius: BorderRadius.circular(8),
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 10, vertical: 6),
                          decoration: BoxDecoration(
                            color: summary.salaryCreditedThisMonth
                                ? AurumColors.emerald.withOpacity(0.15)
                                : AurumColors.goldMuted,
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(
                              color: summary.salaryCreditedThisMonth
                                  ? AurumColors.emerald.withOpacity(0.45)
                                  : AurumColors.borderGold,
                            ),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.check_circle_outline_rounded,
                                size: 13,
                                color: summary.salaryCreditedThisMonth
                                    ? AurumColors.emeraldLight
                                    : AurumColors.gold,
                              ),
                              const SizedBox(width: 5),
                              Text(
                                summary.salaryCreditedThisMonth
                                    ? 'Credited${summary.salaryCreditedDate != null && summary.salaryCreditedDate!.length >= 5 ? ' (${summary.salaryCreditedDate!.substring(5)})' : ''}'
                                    : 'Mark Credited',
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  color: summary.salaryCreditedThisMonth
                                      ? AurumColors.emeraldLight
                                      : AurumColors.gold,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),

        // Outflow & Projected Savings Row
        Row(
          children: [
            Expanded(
              child: AurumCard(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('MONTHLY OUTFLOW',
                        style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w700,
                            color: AurumColors.textSecondary)),
                    const SizedBox(height: 6),
                    Text(
                      formatMoney(summary.totalOutflow, sym),
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w800,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Pending: ${formatMoney(summary.pendingMonthlyEmi + summary.pendingMonthlyBills + summary.pendingHomeAllowance, sym)}',
                      style: const TextStyle(
                          fontSize: 11, color: AurumColors.gold),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: AurumCard(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Expanded(
                          child: Text('PROJECTED',
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w700,
                                  color: AurumColors.textSecondary)),
                        ),
                        const SizedBox(width: 4),
                        AurumBadge(
                            label: '${summary.savingsRatePercent.round()}%'),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      formatMoney(summary.projectedMonthlySavings, sym),
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w800,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Target: ${formatMoney(summary.monthlySavingsTarget, sym)}',
                      style: const TextStyle(
                          fontSize: 11, color: AurumColors.textSecondary),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),

        // Secondary Quick Totals Strip (6 tappable cards)
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 10,
          crossAxisSpacing: 10,
          childAspectRatio: 2.1,
          children: [
            _QuickNavCard(
              label: 'Current EMIs',
              value: formatMoney(summary.totalMonthlyEmi, sym),
              icon: Icons.credit_card_rounded,
              onTap: () => onNavigate(VaultNavTab.commitments),
            ),
            _QuickNavCard(
              label: 'Current Bills',
              value: formatMoney(summary.totalMonthlyBills, sym),
              icon: Icons.receipt_long_rounded,
              onTap: () => onNavigate(VaultNavTab.commitments),
            ),
            _QuickNavCard(
              label: 'Debt Owed',
              value: formatMoney(summary.totalDebtOwed, sym),
              icon: Icons.balance_rounded,
              onTap: () => onNavigate(VaultNavTab.debtHome),
            ),
            _QuickNavCard(
              label: 'Home Allowance',
              value: formatMoney(summary.totalHomeAllowance, sym),
              icon: Icons.home_rounded,
              onTap: () => onNavigate(VaultNavTab.debtHome),
            ),
            _QuickNavCard(
              label: 'My Expenses',
              value: formatMoney(summary.totalMonthExpenses, sym),
              icon: Icons.local_gas_station_rounded,
              onTap: () => onNavigate(VaultNavTab.expenses),
            ),
            _QuickNavCard(
              label: 'Earnings',
              value: '+${formatMoney(summary.totalMonthEarnings, sym)}',
              valueColor: AurumColors.emeraldLight,
              iconColor: AurumColors.emeraldLight,
              borderColor: AurumColors.emerald.withOpacity(0.25),
              icon: Icons.monetization_on_outlined,
              onTap: () => onNavigate(VaultNavTab.earnings),
            ),
          ],
        ),
        const SizedBox(height: 14),

        // Salary Cash-Flow Allocation Bar
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Salary Cash-Flow Allocation',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 3),
              const Text(
                'Monthly income distribution across obligations & savings',
                style:
                    TextStyle(fontSize: 11, color: AurumColors.textSecondary),
              ),
              const SizedBox(height: 12),
              ClipRRect(
                borderRadius: BorderRadius.circular(999),
                child: Container(
                  height: 12,
                  color: AurumColors.obsidian,
                  child: Row(
                    children: segments
                        .where((s) => s.amount > 0)
                        .map((s) => Expanded(
                              flex: ((s.amount / allocationBase) * 1000)
                                  .round()
                                  .clamp(1, 1000),
                              child: Container(color: s.color),
                            ))
                        .toList(),
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 14,
                runSpacing: 8,
                children: segments
                    .map((s) => Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Container(
                              width: 8,
                              height: 8,
                              decoration: BoxDecoration(
                                color: s.color,
                                shape: BoxShape.circle,
                              ),
                            ),
                            const SizedBox(width: 5),
                            Text(
                              '${s.label}: ${formatMoney(s.amount, sym)}',
                              style: const TextStyle(
                                fontSize: 11,
                                color: AurumColors.textSecondary,
                                fontFeatures: [FontFeature.tabularFigures()],
                              ),
                            ),
                          ],
                        ))
                    .toList(),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  OutlinedButton.icon(
                    onPressed: onOpenInvoiceModal,
                    icon: const Icon(Icons.file_download_outlined, size: 15),
                    label: const Text('Invoice', style: TextStyle(fontSize: 12)),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AurumColors.textPrimary,
                      side: const BorderSide(color: AurumColors.borderSubtle),
                    ),
                  ),
                  OutlinedButton.icon(
                    onPressed: onQuickAddEarning,
                    icon: const Icon(Icons.add_rounded, size: 15),
                    label: const Text('Log Earning',
                        style: TextStyle(fontSize: 12)),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AurumColors.emeraldLight,
                      side: BorderSide(
                          color: AurumColors.emerald.withOpacity(0.45)),
                    ),
                  ),
                  ElevatedButton.icon(
                    onPressed: onQuickAddExpense,
                    icon: const Icon(Icons.add_rounded, size: 15),
                    label: const Text('Log Expense',
                        style: TextStyle(
                            fontSize: 12, fontWeight: FontWeight.w700)),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AurumColors.gold,
                      foregroundColor: AurumColors.obsidian,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // Pending Monthly Action Items
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Expanded(
                    child: Text(
                      'Pending Monthly Action Items',
                      overflow: TextOverflow.ellipsis,
                      style:
                          TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                    ),
                  ),
                  const SizedBox(width: 8),
                  AurumBadge(label: '${pendingItems.length} left'),
                ],
              ),
              const SizedBox(height: 10),
              if (pendingItems.isEmpty)
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: AurumColors.obsidian,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Row(
                    children: [
                      Icon(Icons.check_circle_outline_rounded,
                          size: 16, color: AurumColors.gold),
                      SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'All EMIs, bills, and home allowances for this month are settled!',
                          style: TextStyle(
                              fontSize: 12, color: AurumColors.textSecondary),
                        ),
                      ),
                    ],
                  ),
                )
              else
                ...pendingItems.map(
                  (item) => Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.symmetric(
                        horizontal: 12, vertical: 10),
                    decoration: BoxDecoration(
                      color: AurumColors.obsidian,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AurumColors.borderSubtle),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  AurumBadge(label: item.type),
                                  const SizedBox(width: 6),
                                  Expanded(
                                    child: Text(
                                      item.title,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                          fontSize: 13,
                                          fontWeight: FontWeight.w600),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 3),
                              Text(
                                item.subtitle,
                                style: const TextStyle(
                                    fontSize: 11,
                                    color: AurumColors.textSecondary),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 8),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Text(
                              '${item.isPositive ? '+' : ''}${formatMoney(item.amount, sym)}',
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w700,
                                fontFeatures: [FontFeature.tabularFigures()],
                              ),
                            ),
                            const SizedBox(height: 4),
                            InkWell(
                              onTap: () => item.onTap(),
                              borderRadius: BorderRadius.circular(8),
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 10, vertical: 4),
                                decoration: BoxDecoration(
                                  color: AurumColors.goldMuted,
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(
                                      color: AurumColors.borderGold),
                                ),
                                child: Text(
                                  item.actionLabel,
                                  style: const TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w700,
                                    color: AurumColors.gold,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // My Expense Categories
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Expanded(
                    child: Text(
                      'My Expense Categories',
                      overflow: TextOverflow.ellipsis,
                      style:
                          TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                    ),
                  ),
                  TextButton(
                    onPressed: () => onNavigate(VaultNavTab.expenses),
                    child: const Text('Manage',
                        style:
                            TextStyle(fontSize: 12, color: AurumColors.gold)),
                  ),
                ],
              ),
              if (expenseCategories.isEmpty)
                const Text(
                  'No expense categories yet.',
                  style:
                      TextStyle(fontSize: 12, color: AurumColors.textSecondary),
                )
              else
                ...expenseCategories.map((entry) {
                  final pct = entry.value > 0
                      ? ((entry.value / maxCat) * 100).clamp(6.0, 100.0)
                      : 0.0;
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Column(
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(entry.key,
                                style: const TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600)),
                            Text(
                              formatMoney(entry.value, sym),
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                fontFeatures: [FontFeature.tabularFigures()],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 5),
                        AurumProgressBar(percent: pct, color: AurumColors.gold),
                      ],
                    ),
                  );
                }),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // Savings Goals Snapshot
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Expanded(
                    child: Row(
                      children: [
                        Icon(Icons.savings_rounded,
                            size: 16, color: AurumColors.gold),
                        SizedBox(width: 6),
                        Expanded(
                          child: Text('Savings Goals Vault',
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                  fontSize: 14, fontWeight: FontWeight.w700)),
                        ),
                      ],
                    ),
                  ),
                  TextButton(
                    onPressed: () => onNavigate(VaultNavTab.goals),
                    child: const Text('Manage Goals',
                        style:
                            TextStyle(fontSize: 12, color: AurumColors.gold)),
                  ),
                ],
              ),
              if (data.savingsGoals.isEmpty)
                const Text(
                  'No savings goals yet. Create one in Goals.',
                  style:
                      TextStyle(fontSize: 12, color: AurumColors.textSecondary),
                )
              else
                ...data.savingsGoals.take(3).map((g) {
                  final pct = ((g.savedAmount /
                              (g.targetAmount > 0 ? g.targetAmount : 1)) *
                          100)
                      .clamp(0.0, 100.0);
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Column(
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Text(g.title,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600)),
                            ),
                            Text(
                              '${formatMoney(g.savedAmount, sym)} / ${formatMoney(g.targetAmount, sym)} (${pct.round()}%)',
                              style: const TextStyle(
                                fontSize: 11,
                                color: AurumColors.textSecondary,
                                fontFeatures: [FontFeature.tabularFigures()],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 5),
                        AurumProgressBar(percent: pct),
                      ],
                    ),
                  );
                }),
            ],
          ),
        ),

        if (intelligence != null) ...[
          const SizedBox(height: 14),
          AurumCard(
            borderColor: AurumColors.borderGold,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Expanded(
                      child: Row(
                        children: [
                          Icon(Icons.auto_awesome_rounded,
                              size: 15, color: AurumColors.gold),
                          SizedBox(width: 6),
                          Text('PERSONAL FINANCE INTELLIGENCE',
                              style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  color: AurumColors.gold)),
                        ],
                      ),
                    ),
                    ElevatedButton.icon(
                      onPressed: () => onNavigate(VaultNavTab.assistant),
                      icon: const Icon(Icons.smart_toy_outlined, size: 14),
                      label: const Text('Ask AI',
                          style: TextStyle(
                              fontSize: 11, fontWeight: FontWeight.w700)),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AurumColors.gold,
                        foregroundColor: AurumColors.obsidian,
                        padding: const EdgeInsets.symmetric(
                            horizontal: 10, vertical: 6),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                GridView.count(
                  crossAxisCount: 2,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  mainAxisSpacing: 8,
                  crossAxisSpacing: 8,
                  childAspectRatio: 2.0,
                  children: [
                    _QuickNavCard(
                      label: 'Net Worth',
                      value: formatMoney(intelligence!.netWorth.netWorth, sym),
                      icon: Icons.account_balance_rounded,
                      onTap: () => onNavigate(VaultNavTab.netWorth),
                    ),
                    _QuickNavCard(
                      label: 'Spending MoM',
                      value:
                          '${intelligence!.analytics.momChangePercent >= 0 ? '+' : ''}${intelligence!.analytics.momChangePercent}%',
                      icon: Icons.bar_chart_rounded,
                      onTap: () => onNavigate(VaultNavTab.analytics),
                    ),
                    _QuickNavCard(
                      label: 'Next Month Bal',
                      value: formatMoney(
                          intelligence!.forecasting.nextMonthBalance, sym),
                      icon: Icons.explore_rounded,
                      onTap: () => onNavigate(VaultNavTab.forecast),
                    ),
                    _QuickNavCard(
                      label: 'Emergency Runway',
                      value:
                          '${intelligence!.savingsPlanner.liquidCoverageMonths} mo',
                      icon: Icons.shield_outlined,
                      onTap: () => onNavigate(VaultNavTab.goals),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }
}

class _AllocSeg {
  final String label;
  final double amount;
  final Color color;
  _AllocSeg(this.label, this.amount, this.color);
}

class _PendingAction {
  final String id;
  final String type;
  final String title;
  final String subtitle;
  final double amount;
  final String actionLabel;
  final bool isPositive;
  final Future<void> Function() onTap;

  _PendingAction({
    required this.id,
    required this.type,
    required this.title,
    required this.subtitle,
    required this.amount,
    required this.actionLabel,
    required this.isPositive,
    required this.onTap,
  });
}

class _QuickNavCard extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;
  final Color? valueColor;
  final Color? iconColor;
  final Color? borderColor;
  final VoidCallback onTap;

  const _QuickNavCard({
    required this.label,
    required this.value,
    required this.icon,
    required this.onTap,
    this.valueColor,
    this.iconColor,
    this.borderColor,
  });

  @override
  Widget build(BuildContext context) {
    return AurumCard(
      padding: const EdgeInsets.all(12),
      borderColor: borderColor,
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  label,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                      fontSize: 11, color: AurumColors.textSecondary),
                ),
              ),
              Icon(icon, size: 15, color: iconColor ?? AurumColors.gold),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            value,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w700,
              color: valueColor ?? AurumColors.textPrimary,
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
        ],
      ),
    );
  }
}
