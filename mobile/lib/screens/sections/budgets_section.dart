import 'package:flutter/material.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../theme/aurum_theme.dart';
import '../../utils/icon_mapper.dart';
import '../../widgets/aurum_charts.dart';
import '../../widgets/aurum_widgets.dart';

class BudgetsSection extends StatefulWidget {
  final BudgetSummaryData budget;
  final String currencySymbol;
  final String activeMonth;
  final Future<bool> Function(Map<String, dynamic> payload) onUpsertBudget;
  final Future<bool> Function(Map<String, dynamic> payload) onSetCategoryLimit;
  final Future<bool> Function(String month, double amount) onSetMonthlyOverride;
  final Future<bool> Function(String month) onClearMonthlyOverride;
  final Future<bool> Function(bool includeCategories) onApplyRecommended;

  const BudgetsSection({
    super.key,
    required this.budget,
    required this.currencySymbol,
    required this.activeMonth,
    required this.onUpsertBudget,
    required this.onSetCategoryLimit,
    required this.onSetMonthlyOverride,
    required this.onClearMonthlyOverride,
    required this.onApplyRecommended,
  });

  @override
  State<BudgetsSection> createState() => _BudgetsSectionState();
}

class _BudgetsSectionState extends State<BudgetsSection> {
  String _chartTab = 'yearly'; // yearly | savings
  bool _bulkEdit = false;
  final Map<String, TextEditingController> _bulkCtrls = {};

  @override
  void dispose() {
    for (final c in _bulkCtrls.values) {
      c.dispose();
    }
    super.dispose();
  }

  Color _statusColor(String status) {
    switch (status) {
      case 'OVER_BUDGET':
        return AurumColors.roseLight;
      case 'NEAR_LIMIT':
        return AurumColors.goldSoft;
      case 'ON_TRACK':
        return AurumColors.emeraldLight;
      default:
        return AurumColors.textSecondary;
    }
  }

  Color _progressColor(String status) {
    switch (status) {
      case 'OVER_BUDGET':
        return AurumColors.rose;
      case 'NEAR_LIMIT':
        return AurumColors.gold;
      case 'ON_TRACK':
        return AurumColors.emerald;
      default:
        return AurumColors.textMuted;
    }
  }

  void _openConfigModal() {
    final cfg = widget.budget.config;
    final rec = widget.budget.recommendation;
    final monthlyCtrl = TextEditingController(
        text: cfg.monthlyBudget > 0 ? cfg.monthlyBudget.toStringAsFixed(0) : '');
    final yearlyCtrl = TextEditingController(
        text: cfg.yearlyBudget > 0 ? cfg.yearlyBudget.toStringAsFixed(0) : '');
    final alertCtrl =
        TextEditingController(text: cfg.alertThresholdPercent.toStringAsFixed(0));
    final savingsCtrl =
        TextEditingController(text: cfg.savingsTargetPercent.toStringAsFixed(0));
    var rollover = cfg.rolloverEnabled;
    var saving = false;

    showAurumSheet(
      context: context,
      title: 'Configure Monthly & Yearly Budgets',
      subtitle: 'Set overall spending caps, rollover rules, alert thresholds, and savings rate target.',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: monthlyCtrl,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    decoration: InputDecoration(
                      labelText: 'Monthly Budget (${widget.currencySymbol})',
                      hintText: rec.recommendedMonthlyBudget > 0
                          ? rec.recommendedMonthlyBudget.toStringAsFixed(0)
                          : '15000',
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextField(
                    controller: yearlyCtrl,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    decoration: const InputDecoration(
                      labelText: 'Yearly (0=12×Mo)',
                      hintText: '0',
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: alertCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Alert Threshold (%)'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextField(
                    controller: savingsCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Target Savings (%)'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            CheckboxListTile(
              value: rollover,
              onChanged: (v) => setModalState(() => rollover = v ?? false),
              contentPadding: EdgeInsets.zero,
              controlAffinity: ListTileControlAffinity.leading,
              title: const Text('Enable Unused Budget Rollover',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
              subtitle: const Text(
                'Unspent monthly and category budgets automatically carry forward.',
                style: TextStyle(fontSize: 11, color: AurumColors.textSecondary),
              ),
            ),
            const SizedBox(height: 12),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      setModalState(() => saving = true);
                      final ok = await widget.onUpsertBudget({
                        'monthlyBudget':
                            (double.tryParse(monthlyCtrl.text) ?? 0)
                                .clamp(0, double.infinity),
                        'yearlyBudget':
                            (double.tryParse(yearlyCtrl.text) ?? 0)
                                .clamp(0, double.infinity),
                        'rolloverEnabled': rollover,
                        'alertThresholdPercent':
                            (double.tryParse(alertCtrl.text) ?? 80)
                                .clamp(10, 100),
                        'savingsTargetPercent':
                            (double.tryParse(savingsCtrl.text) ?? 20)
                                .clamp(0, 90),
                      });
                      if (ok && ctx.mounted) Navigator.of(ctx).pop();
                      if (ctx.mounted) setModalState(() => saving = false);
                    },
              style: ElevatedButton.styleFrom(
                backgroundColor: AurumColors.gold,
                foregroundColor: AurumColors.obsidian,
                padding: const EdgeInsets.symmetric(vertical: 14),
              ),
              child: Text(saving ? 'Saving...' : 'Save Budget Settings',
                  style: const TextStyle(fontWeight: FontWeight.w700)),
            ),
          ],
        ),
      ),
    );
  }

  void _openOverrideModal() {
    final cfg = widget.budget.config;
    final ctrl = TextEditingController(
      text: cfg.monthOverrideAmount != null
          ? cfg.monthOverrideAmount!.toStringAsFixed(0)
          : (widget.budget.monthly.baseBudget > 0
              ? widget.budget.monthly.baseBudget.toStringAsFixed(0)
              : ''),
    );
    var saving = false;

    showAurumSheet(
      context: context,
      title: 'Customize Budget for ${widget.activeMonth}',
      subtitle: 'Set a one-off monthly budget override (e.g., travel or festive month).',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              controller: ctrl,
              keyboardType:
                  const TextInputType.numberWithOptions(decimal: true),
              decoration: InputDecoration(
                labelText:
                    'Budget for ${widget.activeMonth} (${widget.currencySymbol})',
              ),
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                if (cfg.hasMonthOverride)
                  OutlinedButton(
                    onPressed: () async {
                      final ok =
                          await widget.onClearMonthlyOverride(widget.activeMonth);
                      if (ok && ctx.mounted) Navigator.of(ctx).pop();
                    },
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AurumColors.roseLight,
                      side: BorderSide(color: AurumColors.rose.withOpacity(0.4)),
                    ),
                    child: const Text('Clear Override'),
                  ),
                const Spacer(),
                ElevatedButton(
                  onPressed: saving
                      ? null
                      : () async {
                          setModalState(() => saving = true);
                          final amt = (double.tryParse(ctrl.text) ?? 0)
                              .clamp(0.0, double.infinity);
                          final ok = await widget.onSetMonthlyOverride(
                              widget.activeMonth, amt);
                          if (ok && ctx.mounted) Navigator.of(ctx).pop();
                          if (ctx.mounted) setModalState(() => saving = false);
                        },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AurumColors.gold,
                    foregroundColor: AurumColors.obsidian,
                  ),
                  child: Text(saving ? 'Saving...' : 'Apply Override',
                      style: const TextStyle(fontWeight: FontWeight.w700)),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  void _openCategoryLimitModal(BudgetCategoryComparison cat) {
    final ctrl = TextEditingController(
        text: cat.baseLimit > 0 ? cat.baseLimit.toStringAsFixed(0) : '');
    var rollover = cat.rolloverEnabled;
    var saving = false;

    showAurumSheet(
      context: context,
      title: 'Category Limit — ${cat.category}',
      subtitle: 'Set a monthly spending limit (0 removes the limit).',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              controller: ctrl,
              keyboardType:
                  const TextInputType.numberWithOptions(decimal: true),
              decoration: InputDecoration(
                labelText: 'Monthly Limit (${widget.currencySymbol})',
                hintText: 'e.g. 5000',
              ),
            ),
            const SizedBox(height: 10),
            CheckboxListTile(
              value: rollover,
              onChanged: (v) => setModalState(() => rollover = v ?? false),
              contentPadding: EdgeInsets.zero,
              controlAffinity: ListTileControlAffinity.leading,
              title: Text(
                'Roll over unused ${cat.category} budget to next month',
                style: const TextStyle(fontSize: 12),
              ),
            ),
            const SizedBox(height: 12),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      setModalState(() => saving = true);
                      final ok = await widget.onSetCategoryLimit({
                        'category': cat.category,
                        'monthlyLimit':
                            (double.tryParse(ctrl.text) ?? 0)
                                .clamp(0, double.infinity),
                        'rolloverEnabled': rollover,
                      });
                      if (ok && ctx.mounted) Navigator.of(ctx).pop();
                      if (ctx.mounted) setModalState(() => saving = false);
                    },
              style: ElevatedButton.styleFrom(
                backgroundColor: AurumColors.gold,
                foregroundColor: AurumColors.obsidian,
                padding: const EdgeInsets.symmetric(vertical: 14),
              ),
              child: Text(saving ? 'Saving...' : 'Save Limit',
                  style: const TextStyle(fontWeight: FontWeight.w700)),
            ),
          ],
        ),
      ),
    );
  }

  void _enterBulkEdit() {
    for (final c in _bulkCtrls.values) {
      c.dispose();
    }
    _bulkCtrls.clear();
    for (final c in widget.budget.categories) {
      _bulkCtrls[c.category] = TextEditingController(
        text: c.baseLimit > 0 ? c.baseLimit.toStringAsFixed(0) : '',
      );
    }
    setState(() => _bulkEdit = true);
  }

  Future<void> _saveBulkLimits() async {
    final limits = widget.budget.categories
        .map((c) => {
              'category': c.category,
              'monthlyLimit':
                  (double.tryParse(_bulkCtrls[c.category]?.text ?? '') ?? 0)
                      .clamp(0, double.infinity),
              'rolloverEnabled': c.rolloverEnabled,
            })
        .where((m) => (m['monthlyLimit'] as num) > 0)
        .toList();
    final ok = await widget.onUpsertBudget({'categoryLimits': limits});
    if (ok && mounted) setState(() => _bulkEdit = false);
  }

  @override
  Widget build(BuildContext context) {
    final b = widget.budget;
    final sym = widget.currencySymbol;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Advanced Budgeting & Allowance',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 3),
              const Text(
                'Monthly & yearly caps, category limits, rollover, daily allowance & savings rate',
                style:
                    TextStyle(fontSize: 11, color: AurumColors.textSecondary),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  OutlinedButton.icon(
                    onPressed: _openOverrideModal,
                    icon: const Icon(Icons.date_range_rounded, size: 15),
                    label: Text(
                      b.config.hasMonthOverride
                          ? 'Override (${widget.activeMonth})'
                          : 'Customize ${widget.activeMonth}',
                      style: const TextStyle(fontSize: 12),
                    ),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AurumColors.textPrimary,
                      side: const BorderSide(color: AurumColors.borderSubtle),
                    ),
                  ),
                  ElevatedButton.icon(
                    onPressed: _openConfigModal,
                    icon: const Icon(Icons.edit_outlined, size: 15),
                    label: const Text('Configure Budgets',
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
        const SizedBox(height: 12),

        if (b.notifications.isNotEmpty) ...[
          ...b.notifications.map((n) => Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: AurumCard(
                  borderColor: n.severity == 'CRITICAL'
                      ? AurumColors.rose.withOpacity(0.5)
                      : AurumColors.borderGold,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Text(n.title,
                                style: const TextStyle(
                                    fontSize: 13, fontWeight: FontWeight.w700)),
                          ),
                          AurumBadge(
                            label: '${n.scope} · ${n.utilizationPercent}%',
                            color: n.severity == 'CRITICAL'
                                ? AurumColors.roseLight
                                : AurumColors.gold,
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(n.message,
                          style: const TextStyle(
                              fontSize: 12, color: AurumColors.textSecondary)),
                    ],
                  ),
                ),
              )),
        ] else if (b.monthly.effectiveBudget > 0) ...[
          AurumCard(
            borderColor: AurumColors.emerald.withOpacity(0.35),
            child: Row(
              children: [
                const Icon(Icons.check_circle_outline_rounded,
                    size: 18, color: AurumColors.emeraldLight),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'No overspending alerts for ${widget.activeMonth}. All spending is within limits.',
                    style: const TextStyle(
                        fontSize: 12, color: AurumColors.emeraldLight),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
        ],

        // 4 KPI Cards
        AurumCard(
          borderColor: AurumColors.borderGold,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('MONTHLY BUDGET',
                      style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: AurumColors.gold)),
                  AurumBadge(
                    label: b.monthly.status == 'UNSET'
                        ? 'Not Set'
                        : '${b.monthly.utilizationPercent}% used',
                    color: _statusColor(b.monthly.status),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                '${formatMoney(b.monthly.actualSpent, sym)} / ${formatMoney(b.monthly.effectiveBudget, sym)}',
                style: const TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                  fontFeatures: [FontFeature.tabularFigures()],
                ),
              ),
              const SizedBox(height: 8),
              AurumProgressBar(
                percent: b.monthly.utilizationPercent,
                color: _progressColor(b.monthly.status),
              ),
              const SizedBox(height: 8),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    b.monthly.remaining >= 0
                        ? '${formatMoney(b.monthly.remaining, sym)} left'
                        : 'Over by ${formatMoney(b.monthly.remaining.abs(), sym)}',
                    style: const TextStyle(
                        fontSize: 11, color: AurumColors.textSecondary),
                  ),
                  if (b.monthly.rolloverAmount > 0)
                    Text(
                      '+${formatMoney(b.monthly.rolloverAmount, sym)} rollover',
                      style: const TextStyle(
                          fontSize: 11, color: AurumColors.emeraldLight),
                    ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 10),

        Row(
          children: [
            Expanded(
              child: AurumCard(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text('DAILY ALLOWANCE',
                            style: TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.w700,
                                color: AurumColors.textSecondary)),
                        AurumBadge(
                            label: b.dailyAllowance.paceStatus
                                .replaceAll('_', ' ')),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      '${formatMoney(b.dailyAllowance.safeDailyAllowance, sym)}/day',
                      style: const TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.w800,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Today: ${formatMoney(b.dailyAllowance.spentToday, sym)} · ${b.dailyAllowance.remainingDaysInMonth}d left',
                      style: const TextStyle(
                          fontSize: 11, color: AurumColors.textSecondary),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: AurumCard(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text('SAVINGS RATE',
                            style: TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.w700,
                                color: AurumColors.textSecondary)),
                        AurumBadge(
                          label: '${b.savingsTracking.targetSavingsPercent}%',
                          color: b.savingsTracking.onTrack
                              ? AurumColors.emeraldLight
                              : AurumColors.roseLight,
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      '${b.savingsTracking.actualSavingsPercent}%',
                      style: const TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.w800,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '${formatMoney(b.savingsTracking.actualSavings, sym)} · Yr ${b.savingsTracking.yearlySavingsPercent}%',
                      style: const TextStyle(
                          fontSize: 11, color: AurumColors.textSecondary),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),

        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text('${b.yearly.year} YEARLY BUDGET',
                      style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: AurumColors.textSecondary)),
                  AurumBadge(
                    label: b.yearly.status == 'UNSET'
                        ? 'Not Set'
                        : '${b.yearly.utilizationPercent}% YTD',
                    color: _statusColor(b.yearly.status),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                '${formatMoney(b.yearly.actualSpentYtd, sym)} / ${formatMoney(b.yearly.effectiveYearlyBudget, sym)}',
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  fontFeatures: [FontFeature.tabularFigures()],
                ),
              ),
              const SizedBox(height: 8),
              AurumProgressBar(
                percent: b.yearly.utilizationPercent,
                color: _progressColor(b.yearly.status),
              ),
              const SizedBox(height: 6),
              Text(
                'Projected year-end: ${formatMoney(b.yearly.projectedYearEndSpend, sym)}',
                style: const TextStyle(
                    fontSize: 11, color: AurumColors.textSecondary),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),

        // Recommended Budget Card
        AurumCard(
          borderColor: AurumColors.borderGold,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Row(
                children: [
                  Icon(Icons.auto_awesome_rounded,
                      size: 15, color: AurumColors.gold),
                  SizedBox(width: 6),
                  Text('RECOMMENDED MONTHLY BUDGET',
                      style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: AurumColors.gold)),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                '${formatMoney(b.recommendation.recommendedMonthlyBudget, sym)} / month',
                style: const TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                  fontFeatures: [FontFeature.tabularFigures()],
                ),
              ),
              const SizedBox(height: 4),
              Text(
                b.recommendation.rationale,
                style: const TextStyle(
                    fontSize: 12, color: AurumColors.textSecondary),
              ),
              if (b.recommendation.recommendedMonthlyBudget > 0) ...[
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    OutlinedButton(
                      onPressed: () => widget.onApplyRecommended(false),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AurumColors.textPrimary,
                        side:
                            const BorderSide(color: AurumColors.borderSubtle),
                      ),
                      child: const Text('Apply Monthly Only',
                          style: TextStyle(fontSize: 12)),
                    ),
                    ElevatedButton(
                      onPressed: () => widget.onApplyRecommended(true),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AurumColors.gold,
                        foregroundColor: AurumColors.obsidian,
                      ),
                      child: const Text('Apply Monthly + Categories',
                          style: TextStyle(
                              fontSize: 12, fontWeight: FontWeight.w700)),
                    ),
                  ],
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 12),

        // Rollover & Allocation Card
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Rollover & Allocation',
                      style:
                          TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                  ActionChip(
                    label: Text(
                      b.config.rolloverEnabled ? 'Rollover ON' : 'Rollover OFF',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: b.config.rolloverEnabled
                            ? AurumColors.emeraldLight
                            : AurumColors.textSecondary,
                      ),
                    ),
                    backgroundColor: AurumColors.obsidian,
                    onPressed: () => widget.onUpsertBudget({
                      'rolloverEnabled': !b.config.rolloverEnabled,
                    }),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              _KvRow('Base Monthly Budget', formatMoney(b.monthly.baseBudget, sym)),
              _KvRow('Carryover (${b.monthly.previousMonth})',
                  '+${formatMoney(b.monthly.rolloverAmount, sym)}',
                  valueColor: AurumColors.emeraldLight),
              _KvRow('Effective Limit', formatMoney(b.monthly.effectiveBudget, sym),
                  valueColor: AurumColors.gold),
              _KvRow('Category Limits Sum',
                  formatMoney(b.monthly.allocatedCategoryTotal, sym)),
              _KvRow('Unallocated Buffer',
                  formatMoney(b.monthly.unallocatedBudget, sym),
                  valueColor: b.monthly.unallocatedBudget < 0
                      ? AurumColors.roseLight
                      : AurumColors.textPrimary),
              if (b.config.hasMonthOverride) ...[
                const SizedBox(height: 8),
                OutlinedButton(
                  onPressed: () =>
                      widget.onClearMonthlyOverride(widget.activeMonth),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AurumColors.gold,
                    side: const BorderSide(color: AurumColors.borderGold),
                  ),
                  child: Text('Reset Override for ${widget.activeMonth}'),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 12),

        // Yearly Table vs Savings Trend Switcher
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  ChoiceChip(
                    label: Text('Budget vs Actual (${b.yearly.year})'),
                    selected: _chartTab == 'yearly',
                    selectedColor: AurumColors.gold,
                    labelStyle: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      color: _chartTab == 'yearly'
                          ? AurumColors.obsidian
                          : AurumColors.textPrimary,
                    ),
                    onSelected: (_) => setState(() => _chartTab = 'yearly'),
                  ),
                  const SizedBox(width: 8),
                  ChoiceChip(
                    label: const Text('Savings % Trend'),
                    selected: _chartTab == 'savings',
                    selectedColor: AurumColors.gold,
                    labelStyle: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      color: _chartTab == 'savings'
                          ? AurumColors.obsidian
                          : AurumColors.textPrimary,
                    ),
                    onSelected: (_) => setState(() => _chartTab = 'savings'),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              if (_chartTab == 'yearly')
                ...b.yearly.monthlyBreakdown.map((row) {
                  final over = row.budget > 0 && row.actual > row.budget;
                  return Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                    margin: const EdgeInsets.only(bottom: 6),
                    decoration: BoxDecoration(
                      color: row.month == widget.activeMonth
                          ? AurumColors.goldMuted
                          : AurumColors.obsidian,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            '${row.label} (${row.month})${row.isOverride ? ' · Custom' : ''}',
                            style: const TextStyle(
                                fontSize: 12, fontWeight: FontWeight.w600),
                          ),
                        ),
                        Text(
                          '${formatMoney(row.actual, sym)} / ${formatMoney(row.budget, sym)}',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: over
                                ? AurumColors.roseLight
                                : AurumColors.textPrimary,
                            fontFeatures: const [FontFeature.tabularFigures()],
                          ),
                        ),
                      ],
                    ),
                  );
                })
              else
                TrendAreaChart(
                  points: b.savingsTracking.monthlyTrend
                      .map((pt) => ChartPoint(
                            label: pt.month,
                            value: pt.savingsAmount < 0 ? 0 : pt.savingsAmount,
                            sublabel:
                                '${pt.savingsPercent}% saved (target ${pt.targetPercent}%)',
                          ))
                      .toList(),
                  currencySymbol: sym,
                ),
            ],
          ),
        ),
        const SizedBox(height: 12),

        // Category-Wise Spending Limits
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      'Category Limits (${widget.activeMonth})',
                      style: const TextStyle(
                          fontSize: 14, fontWeight: FontWeight.w700),
                    ),
                  ),
                  if (_bulkEdit)
                    Row(
                      children: [
                        TextButton(
                          onPressed: () => setState(() => _bulkEdit = false),
                          child: const Text('Cancel',
                              style:
                                  TextStyle(color: AurumColors.textSecondary)),
                        ),
                        ElevatedButton(
                          onPressed: _saveBulkLimits,
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AurumColors.gold,
                            foregroundColor: AurumColors.obsidian,
                          ),
                          child: const Text('Save All'),
                        ),
                      ],
                    )
                  else
                    OutlinedButton(
                      onPressed: _enterBulkEdit,
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AurumColors.gold,
                        side: const BorderSide(color: AurumColors.borderGold),
                      ),
                      child: const Text('Bulk Edit',
                          style: TextStyle(fontSize: 12)),
                    ),
                ],
              ),
              const SizedBox(height: 10),
              ...b.categories.map((cat) => Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AurumColors.obsidian,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AurumColors.borderSubtle),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Icon(getCategoryIcon(cat.icon),
                                size: 17, color: AurumColors.gold),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(cat.category,
                                  style: const TextStyle(
                                      fontSize: 13,
                                      fontWeight: FontWeight.w700)),
                            ),
                            if (!_bulkEdit)
                              TextButton(
                                onPressed: () => _openCategoryLimitModal(cat),
                                child: Text(
                                  cat.baseLimit > 0 ? 'Edit' : 'Set Limit',
                                  style: const TextStyle(
                                      fontSize: 12, color: AurumColors.gold),
                                ),
                              ),
                          ],
                        ),
                        if (_bulkEdit)
                          TextField(
                            controller: _bulkCtrls[cat.category],
                            keyboardType:
                                const TextInputType.numberWithOptions(
                                    decimal: true),
                            decoration: InputDecoration(
                              labelText: 'Monthly Limit ($sym)',
                              hintText: '0 (no limit)',
                            ),
                          )
                        else ...[
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                cat.effectiveLimit > 0
                                    ? '${formatMoney(cat.actualSpent, sym)} / ${formatMoney(cat.effectiveLimit, sym)}'
                                    : formatMoney(cat.actualSpent, sym),
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  fontFeatures: [FontFeature.tabularFigures()],
                                ),
                              ),
                              AurumBadge(
                                label: cat.status == 'NO_LIMIT'
                                    ? 'No Limit'
                                    : '${cat.utilizationPercent}%',
                                color: _statusColor(cat.status),
                              ),
                            ],
                          ),
                          if (cat.effectiveLimit > 0) ...[
                            const SizedBox(height: 6),
                            AurumProgressBar(
                              percent: cat.utilizationPercent,
                              color: _progressColor(cat.status),
                            ),
                          ],
                        ],
                      ],
                    ),
                  )),
            ],
          ),
        ),
      ],
    );
  }
}

class _KvRow extends StatelessWidget {
  final String label;
  final String value;
  final Color? valueColor;

  const _KvRow(this.label, this.value, {this.valueColor});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label,
              style: const TextStyle(
                  fontSize: 12, color: AurumColors.textSecondary)),
          Text(value,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: valueColor ?? AurumColors.textPrimary,
                fontFeatures: const [FontFeature.tabularFigures()],
              )),
        ],
      ),
    );
  }
}
