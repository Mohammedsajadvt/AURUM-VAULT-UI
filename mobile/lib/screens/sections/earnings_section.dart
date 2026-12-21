import 'package:flutter/material.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../theme/aurum_theme.dart';
import '../../utils/quick_usage.dart';
import '../../widgets/aurum_widgets.dart';

const List<String> _earningCategories = [
  'UPI Cashback',
  'Incentive',
  'Bonus',
  'Refund',
  'Freelance',
  'Interest',
  'Gift',
  'Other',
];

const List<Map<String, dynamic>> _defaultEarningPresets = [
  {
    'title': 'GPay Cashback',
    'category': 'UPI Cashback',
    'amount': 15.0,
    'paymentMethod': 'UPI',
  },
  {
    'title': 'PhonePe Cashback',
    'category': 'UPI Cashback',
    'amount': 20.0,
    'paymentMethod': 'UPI',
  },
  {
    'title': 'Paytm Cashback',
    'category': 'UPI Cashback',
    'amount': 10.0,
    'paymentMethod': 'UPI',
  },
  {
    'title': 'CRED Reward',
    'category': 'UPI Cashback',
    'amount': 25.0,
    'paymentMethod': 'UPI',
  },
  {
    'title': 'Incentive',
    'category': 'Incentive',
    'amount': 500.0,
    'paymentMethod': 'BANK',
  },
];

const Map<String, List<double>> _fallbackAmountsByCategory = {
  'UPI Cashback': [1, 2, 5, 10, 15, 20],
  'Incentive': [250, 500, 1000, 2000],
  'Bonus': [500, 1000, 2500, 5000],
  'Refund': [50, 100, 250, 500],
};

const String _earningUsagePrefix = 'aurum_vault_earning_usage_v1';

class EarningsSection extends StatefulWidget {
  final List<Earning> earnings;
  final double currentBankBalance;
  final String currencySymbol;
  final String activeMonth;
  final String? userId;
  final List<SavingsGoal> savingsGoals;
  final Future<bool> Function(Map<String, dynamic> payload) onAddEarning;
  final Future<bool> Function(String goalId, double amount, bool deductFromBalance)?
      onRouteToGoal;
  final Future<bool> Function(String id, Map<String, dynamic> payload) onUpdateEarning;
  final Future<bool> Function(String id) onDeleteEarning;

  const EarningsSection({
    super.key,
    required this.earnings,
    required this.currentBankBalance,
    required this.currencySymbol,
    required this.activeMonth,
    this.userId,
    this.savingsGoals = const [],
    required this.onAddEarning,
    this.onRouteToGoal,
    required this.onUpdateEarning,
    required this.onDeleteEarning,
  });

  static Future<void> openEarningModal({
    required BuildContext context,
    required double currentBankBalance,
    required String currencySymbol,
    required String activeMonth,
    List<SavingsGoal> savingsGoals = const [],
    List<UsageBucket> usageBuckets = const [],
    required Future<bool> Function(Map<String, dynamic> payload) onAddEarning,
    Future<bool> Function(String goalId, double amount, bool deductFromBalance)?
        onRouteToGoal,
    Future<bool> Function(String id, Map<String, dynamic> payload)? onUpdateEarning,
    Earning? existing,
  }) {
    final titleCtrl = TextEditingController(text: existing?.title ?? '');
    final amountCtrl = TextEditingController(
        text: existing != null ? existing.amount.toStringAsFixed(0) : '');
    final noteCtrl = TextEditingController(text: existing?.note ?? '');
    var selectedCat = existing?.category ?? 'UPI Cashback';
    var date = existing?.date ?? currentDateIso();
    var paymentMethod = existing?.paymentMethod ?? 'UPI';
    var creditToBalance = existing?.creditedToBalance ?? true;
    String routeGoalId = '';
    var saving = false;
    final activeGoals =
        savingsGoals.where((g) => g.savedAmount < g.targetAmount).toList();

    return showAurumSheet(
      context: context,
      title: existing != null
          ? 'Edit Earning / Cashback'
          : 'Log Earning / Cashback',
      subtitle: existing != null
          ? 'Update source, amount, date, or note.'
          : 'Record UPI cashback, incentives, refunds, or extra income.',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setState) {
          final parsedAmt = double.tryParse(amountCtrl.text.trim()) ?? 0;
          final topUsedTitles = getTopUsedTitles(usageBuckets, limit: 5);
          final suggestedAmounts = getSuggestedAmountChips(
            usageBuckets,
            selectedCat,
            _fallbackAmountsByCategory[selectedCat] ?? [10, 20, 50, 100],
            limit: 6,
          );
          final previewBal = existing != null
              ? (existing.creditedToBalance
                  ? currentBankBalance + (parsedAmt - existing.amount)
                  : currentBankBalance)
              : (creditToBalance
                  ? currentBankBalance + parsedAmt
                  : currentBankBalance);

          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text('Earning Type',
                  style: TextStyle(
                      fontSize: 12, color: AurumColors.textSecondary)),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: _earningCategories.map((cat) {
                  final active = selectedCat == cat;
                  return ChoiceChip(
                    label: Text(cat, style: const TextStyle(fontSize: 12)),
                    selected: active,
                    selectedColor: AurumColors.emerald,
                    backgroundColor: AurumColors.obsidian,
                    labelStyle: TextStyle(
                      color: active ? AurumColors.obsidian : AurumColors.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                    onSelected: (_) => setState(() => selectedCat = cat),
                  );
                }).toList(),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: titleCtrl,
                onChanged: (_) => setState(() {}),
                decoration: const InputDecoration(
                  labelText: 'Source / Title',
                  hintText: 'GPay Scratch Card / Office Incentive',
                ),
              ),
              if (existing == null && topUsedTitles.isNotEmpty) ...[
                const SizedBox(height: 8),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: topUsedTitles.map((item) {
                    final active = titleCtrl.text.trim().toLowerCase() ==
                        item.title.toLowerCase();
                    return ChoiceChip(
                      label: Text(item.title, style: const TextStyle(fontSize: 11)),
                      selected: active,
                      selectedColor: AurumColors.emerald.withOpacity(0.25),
                      backgroundColor: AurumColors.obsidian,
                      side: BorderSide(
                        color: active
                            ? AurumColors.emeraldLight
                            : AurumColors.borderSubtle,
                      ),
                      labelStyle: TextStyle(
                        fontSize: 11,
                        color: active
                            ? AurumColors.emeraldLight
                            : AurumColors.textSecondary,
                      ),
                      onSelected: (_) => setState(() {
                        titleCtrl.text = item.title;
                        selectedCat = _earningCategories.contains(item.category)
                            ? item.category
                            : 'UPI Cashback';
                        if (const ['UPI', 'BANK', 'CASH', 'CARD']
                            .contains(item.paymentMethod)) {
                          paymentMethod = item.paymentMethod;
                        }
                      }),
                    );
                  }).toList(),
                ),
              ],
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: amountCtrl,
                      onChanged: (_) => setState(() {}),
                      keyboardType:
                          const TextInputType.numberWithOptions(decimal: true),
                      decoration: InputDecoration(
                        labelText: 'Amount ($currencySymbol)',
                        hintText: '50',
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      value: paymentMethod,
                      dropdownColor: AurumColors.elevated,
                      decoration: const InputDecoration(labelText: 'Received Via'),
                      items: const [
                        DropdownMenuItem(value: 'UPI', child: Text('UPI')),
                        DropdownMenuItem(value: 'BANK', child: Text('Bank')),
                        DropdownMenuItem(value: 'CASH', child: Text('Cash')),
                        DropdownMenuItem(value: 'CARD', child: Text('Card')),
                      ],
                      onChanged: (v) {
                        if (v != null) setState(() => paymentMethod = v);
                      },
                    ),
                  ),
                ],
              ),
              if (existing == null && suggestedAmounts.isNotEmpty) ...[
                const SizedBox(height: 8),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: suggestedAmounts.map((chip) {
                    final active = parsedAmt == chip.amount;
                    final amtStr = chip.amount == chip.amount.roundToDouble()
                        ? chip.amount.toInt().toString()
                        : chip.amount.toString();
                    return ChoiceChip(
                      label: Text(
                        chip.count > 0
                            ? '+${formatMoney(chip.amount, currencySymbol)} (${chip.count}×)'
                            : '+${formatMoney(chip.amount, currencySymbol)}',
                        style: const TextStyle(
                          fontSize: 11,
                          fontFeatures: [FontFeature.tabularFigures()],
                        ),
                      ),
                      selected: active,
                      selectedColor: AurumColors.emerald.withOpacity(0.25),
                      backgroundColor: AurumColors.obsidian,
                      side: BorderSide(
                        color: active
                            ? AurumColors.emeraldLight
                            : AurumColors.borderSubtle,
                      ),
                      labelStyle: TextStyle(
                        fontSize: 11,
                        color: active
                            ? AurumColors.emeraldLight
                            : AurumColors.textPrimary,
                      ),
                      onSelected: (_) => setState(() => amountCtrl.text = amtStr),
                    );
                  }).toList(),
                ),
              ],
              const SizedBox(height: 12),
              InkWell(
                onTap: () async {
                  final picked = await pickAurumDate(ctx, date);
                  if (picked != null) setState(() => date = picked);
                },
                child: InputDecorator(
                  decoration: const InputDecoration(
                    labelText: 'Date',
                    suffixIcon: Icon(Icons.calendar_today_rounded, size: 16),
                  ),
                  child: Text(date, style: const TextStyle(fontSize: 13)),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: noteCtrl,
                decoration: const InputDecoration(
                  labelText: 'Note (optional)',
                  hintText: 'App name, offer, or incentive details...',
                ),
              ),
              const SizedBox(height: 10),
              if (existing == null) ...[
                CheckboxListTile(
                  value: creditToBalance,
                  onChanged: (v) =>
                      setState(() => creditToBalance = v ?? true),
                  contentPadding: EdgeInsets.zero,
                  controlAffinity: ListTileControlAffinity.leading,
                  title: const Text(
                    'Add to Current Bank Balance automatically',
                    style: TextStyle(fontSize: 12),
                  ),
                ),
                if (activeGoals.isNotEmpty && onRouteToGoal != null) ...[
                  const SizedBox(height: 6),
                  DropdownButtonFormField<String>(
                    value: routeGoalId,
                    dropdownColor: AurumColors.elevated,
                    decoration: const InputDecoration(
                        labelText: 'Route to Savings Goal (optional)'),
                    items: [
                      const DropdownMenuItem(
                        value: '',
                        child: Text('None — Keep in Bank Balance'),
                      ),
                      ...activeGoals.map((g) => DropdownMenuItem(
                            value: g.id,
                            child: Text(
                              '${g.title} (${formatMoney(g.savedAmount, currencySymbol)}/${formatMoney(g.targetAmount, currencySymbol)})',
                              overflow: TextOverflow.ellipsis,
                            ),
                          )),
                    ],
                    onChanged: (v) => setState(() => routeGoalId = v ?? ''),
                  ),
                  const SizedBox(height: 8),
                ],
              ],
              if ((existing != null && existing.creditedToBalance) ||
                  (existing == null &&
                      creditToBalance &&
                      parsedAmt > 0 &&
                      routeGoalId.isEmpty))
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: AurumColors.emerald.withOpacity(0.12),
                    borderRadius: BorderRadius.circular(10),
                    border:
                        Border.all(color: AurumColors.emerald.withOpacity(0.35)),
                  ),
                  child: Text(
                    'Bank Balance Preview: ${formatMoney(previewBal, currencySymbol)}',
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: AurumColors.emeraldLight,
                    ),
                  ),
                ),
              const SizedBox(height: 14),
              ElevatedButton(
                onPressed: saving
                    ? null
                    : () async {
                        final amt = double.tryParse(amountCtrl.text.trim());
                        if (titleCtrl.text.trim().isEmpty ||
                            amt == null ||
                            amt <= 0) {
                          return;
                        }
                        setState(() => saving = true);
                        final payload = <String, dynamic>{
                          'title': titleCtrl.text.trim(),
                          'category': selectedCat,
                          'amount': amt,
                          'date': date,
                          'paymentMethod': paymentMethod,
                          'note': noteCtrl.text.trim(),
                          if (existing == null)
                            'creditToBalance': creditToBalance,
                        };
                        final ok = existing != null && onUpdateEarning != null
                            ? await onUpdateEarning(existing.id, payload)
                            : await onAddEarning(payload);
                        if (ok &&
                            existing == null &&
                            routeGoalId.isNotEmpty &&
                            onRouteToGoal != null) {
                          await onRouteToGoal(
                              routeGoalId, amt, creditToBalance);
                        }
                        if (ok && ctx.mounted) Navigator.of(ctx).pop();
                        if (ctx.mounted) setState(() => saving = false);
                      },
                style: ElevatedButton.styleFrom(
                  backgroundColor: AurumColors.gold,
                  foregroundColor: AurumColors.obsidian,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12)),
                ),
                child: Text(
                  saving
                      ? 'Saving...'
                      : existing != null
                          ? 'Update Earning'
                          : 'Save & Credit Balance',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  @override
  State<EarningsSection> createState() => _EarningsSectionState();
}

class _EarningsSectionState extends State<EarningsSection> {
  String _filterCat = 'ALL';
  String _search = '';
  Map<String, List<UsageBucket>> _cachedByMonth = {};

  @override
  void initState() {
    super.initState();
    _syncUsageCache();
  }

  @override
  void didUpdateWidget(covariant EarningsSection oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.earnings != widget.earnings ||
        oldWidget.activeMonth != widget.activeMonth ||
        oldWidget.userId != widget.userId) {
      _syncUsageCache();
    }
  }

  List<UsageBucket> get _currentMonthBuckets => summarizeEntriesToBuckets(
        widget.earnings
            .map((e) => UsageEntryInput(
                  title: e.title,
                  category: e.category,
                  amount: e.amount,
                  paymentMethod: e.paymentMethod,
                  lastDate: e.date,
                ))
            .toList(),
        'UPI Cashback',
      );

  Future<void> _syncUsageCache() async {
    final next = await persistMonthlyUsageBuckets(
      _earningUsagePrefix,
      widget.userId,
      widget.activeMonth,
      _currentMonthBuckets,
      'UPI Cashback',
    );
    if (mounted) {
      setState(() => _cachedByMonth = next);
    }
  }

  List<UsageBucket> get _mergedUsageBuckets => mergeAndRankUsageBuckets(
        activeMonth: widget.activeMonth,
        cachedByMonth: _cachedByMonth,
        currentMonthBuckets: _currentMonthBuckets,
        fallbackCategory: 'UPI Cashback',
      );

  List<Map<String, dynamic>> _buildQuickPresets(List<UsageBucket> merged) {
    final learned = merged
        .take(6)
        .map((b) => <String, dynamic>{
              'title': b.title,
              'category': b.category,
              'amount': b.amount,
              'paymentMethod': b.paymentMethod,
              'count': b.count,
              'isLearned': true,
            })
        .toList();
    if (learned.length >= 6) return learned;

    final seen = learned
        .map((e) => makeUsageBucketKey(
              e['title'] as String,
              e['category'] as String,
              e['amount'] as double,
            ))
        .toSet();
    final result = [...learned];
    final targetCount =
        learned.isNotEmpty ? 6 : _defaultEarningPresets.length;

    for (final fallback in _defaultEarningPresets) {
      if (result.length >= targetCount) break;
      final key = makeUsageBucketKey(
        fallback['title'] as String,
        fallback['category'] as String,
        fallback['amount'] as double,
      );
      if (seen.add(key)) {
        result.add(fallback);
      }
    }
    return result;
  }

  Future<void> _quickPreset(Map<String, dynamic> p) async {
    final parts = widget.activeMonth.split('-');
    final yr = int.tryParse(parts[0]) ?? DateTime.now().year;
    final mo = int.tryParse(parts[1]) ?? DateTime.now().month;
    final maxDays = DateTime(yr, mo + 1, 0).day;
    final day = DateTime.now().day.clamp(1, maxDays);
    final today = '${widget.activeMonth}-${day.toString().padLeft(2, '0')}';

    await widget.onAddEarning({
      'title': p['title'],
      'category': p['category'],
      'amount': p['amount'],
      'date': today,
      'paymentMethod': p['paymentMethod'] ?? 'UPI',
      'note': 'Quick earning log',
      'creditToBalance': true,
    });
  }

  @override
  Widget build(BuildContext context) {
    final sym = widget.currencySymbol;
    final mergedBuckets = _mergedUsageBuckets;
    final hasLearnedPresets = mergedBuckets.isNotEmpty;
    final quickPresets = _buildQuickPresets(mergedBuckets);
    final monthTotal =
        widget.earnings.fold<double>(0, (s, e) => s + e.amount);
    final filtered = widget.earnings.where((e) {
      if (_filterCat != 'ALL' && e.category != _filterCat) return false;
      if (_search.trim().isNotEmpty) {
        final q = _search.toLowerCase();
        return e.title.toLowerCase().contains(q) ||
            e.note.toLowerCase().contains(q) ||
            e.category.toLowerCase().contains(q);
      }
      return true;
    }).toList();
    final filteredTotal = filtered.fold<double>(0, (s, e) => s + e.amount);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AurumCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Earnings, Cashback & Incentives',
                            style: TextStyle(
                                fontSize: 16, fontWeight: FontWeight.w700)),
                        SizedBox(height: 2),
                        Text(
                            'Credits your Bank Balance instantly',
                            style: TextStyle(
                                fontSize: 11,
                                color: AurumColors.textSecondary)),
                      ],
                    ),
                  ),
                  ElevatedButton.icon(
                    onPressed: () => EarningsSection.openEarningModal(
                      context: context,
                      currentBankBalance: widget.currentBankBalance,
                      currencySymbol: sym,
                      activeMonth: widget.activeMonth,
                      savingsGoals: widget.savingsGoals,
                      usageBuckets: mergedBuckets,
                      onAddEarning: widget.onAddEarning,
                      onRouteToGoal: widget.onRouteToGoal,
                    ),
                    icon: const Icon(Icons.add_rounded, size: 16),
                    label: const Text('Add',
                        style: TextStyle(
                            fontSize: 12, fontWeight: FontWeight.w700)),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AurumColors.gold,
                      foregroundColor: AurumColors.obsidian,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    '1-TAP CASHBACK & INCENTIVE LOG',
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w700,
                      color: AurumColors.textSecondary,
                    ),
                  ),
                  if (hasLearnedPresets)
                    const Text(
                      'Ranked by most-used amounts',
                      style: TextStyle(
                        fontSize: 10,
                        color: AurumColors.emeraldLight,
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: quickPresets.map((p) {
                  final count = (p['count'] as int?) ?? 0;
                  final isLearned = p['isLearned'] == true;
                  return ActionChip(
                    avatar: const Icon(Icons.auto_awesome_rounded,
                        size: 14, color: AurumColors.emeraldLight),
                    label: Text(
                      isLearned && count > 0
                          ? '${p['title']} +${formatMoney(p['amount'] as double, sym)} ($count×)'
                          : '${p['title']} +${formatMoney(p['amount'] as double, sym)}',
                      style: const TextStyle(fontSize: 12),
                    ),
                    backgroundColor: AurumColors.obsidian,
                    side: const BorderSide(color: AurumColors.borderSubtle),
                    onPressed: () => _quickPreset(p),
                  );
                }).toList(),
              ),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: AurumColors.obsidian,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AurumColors.borderSubtle),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Month Total: +${formatMoney(monthTotal, sym)}',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: AurumColors.emeraldLight,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ),
                    ),
                    Text(
                      'Balance: ${formatMoney(widget.currentBankBalance, sym)}',
                      style: const TextStyle(
                        fontSize: 11,
                        color: AurumColors.textSecondary,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: ['ALL', ..._earningCategories].map((cat) {
              final selected = _filterCat == cat;
              return Padding(
                padding: const EdgeInsets.only(right: 6),
                child: ChoiceChip(
                  label: Text(cat == 'ALL' ? 'All' : cat),
                  selected: selected,
                  selectedColor: AurumColors.gold,
                  backgroundColor: AurumColors.surface,
                  labelStyle: TextStyle(
                    fontSize: 12,
                    color: selected
                        ? AurumColors.obsidian
                        : AurumColors.textPrimary,
                  ),
                  onSelected: (_) => setState(() => _filterCat = cat),
                ),
              );
            }).toList(),
          ),
        ),
        const SizedBox(height: 10),
        TextField(
          onChanged: (v) => setState(() => _search = v),
          decoration: const InputDecoration(
            hintText: 'Search earnings...',
            prefixIcon: Icon(Icons.search_rounded, size: 18),
          ),
        ),
        const SizedBox(height: 12),
        AurumCard(
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text('Showing ${filtered.length} entries',
                      style: const TextStyle(
                          fontSize: 12, color: AurumColors.textSecondary)),
                  Text(
                    'Total: +${formatMoney(filteredTotal, sym)}',
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: AurumColors.emeraldLight,
                      fontFeatures: [FontFeature.tabularFigures()],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              if (filtered.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 20),
                  child: Text('No earnings logged yet for this filter.',
                      style: TextStyle(
                          fontSize: 12, color: AurumColors.textSecondary)),
                )
              else
                ...filtered.map((item) => Container(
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
                          Container(
                            width: 38,
                            height: 38,
                            decoration: BoxDecoration(
                              color: AurumColors.emerald.withOpacity(0.12),
                              borderRadius: BorderRadius.circular(10),
                              border: Border.all(
                                  color: AurumColors.emerald.withOpacity(0.3)),
                            ),
                            child: const Icon(Icons.monetization_on_outlined,
                                size: 18, color: AurumColors.emeraldLight),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(item.title,
                                    style: const TextStyle(
                                        fontSize: 13,
                                        fontWeight: FontWeight.w600)),
                                const SizedBox(height: 2),
                                Text(
                                  '${item.category} · ${item.date} · ${item.paymentMethod}${item.creditedToBalance ? ' · Bank synced' : ''}${item.note.isNotEmpty ? ' · ${item.note}' : ''}',
                                  style: const TextStyle(
                                      fontSize: 11,
                                      color: AurumColors.textSecondary),
                                ),
                              ],
                            ),
                          ),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Text(
                                '+${formatMoney(item.amount, sym)}',
                                style: const TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                  color: AurumColors.emeraldLight,
                                  fontFeatures: [FontFeature.tabularFigures()],
                                ),
                              ),
                              Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  InkWell(
                                    onTap: () =>
                                        EarningsSection.openEarningModal(
                                      context: context,
                                      currentBankBalance:
                                          widget.currentBankBalance,
                                      currencySymbol: sym,
                                      activeMonth: widget.activeMonth,
                                      onAddEarning: widget.onAddEarning,
                                      onUpdateEarning: widget.onUpdateEarning,
                                      existing: item,
                                    ),
                                    child: const Padding(
                                      padding: EdgeInsets.all(4),
                                      child: Icon(Icons.edit_outlined,
                                          size: 16,
                                          color: AurumColors.textSecondary),
                                    ),
                                  ),
                                  InkWell(
                                    onTap: () => widget.onDeleteEarning(item.id),
                                    child: const Padding(
                                      padding: EdgeInsets.all(4),
                                      child: Icon(Icons.delete_outline_rounded,
                                          size: 16,
                                          color: AurumColors.textMuted),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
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
