import 'package:flutter/material.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../theme/aurum_theme.dart';
import '../../utils/icon_mapper.dart';
import '../../widgets/aurum_widgets.dart';
import '../../widgets/modals/manage_categories_modal.dart';

class ExpensesSection extends StatefulWidget {
  final List<Expense> expenses;
  final List<CategoryItem> Function() getCategories;
  final BudgetSummaryData? budget;
  final String currencySymbol;
  final String activeMonth;
  final Future<bool> Function(Map<String, dynamic> payload) onAddExpense;
  final Future<bool> Function(String id, Map<String, dynamic> payload) onUpdateExpense;
  final Future<bool> Function(String id) onDeleteExpense;
  final Future<bool> Function(Map<String, dynamic> payload) onCreateCategory;
  final Future<bool> Function(String id, Map<String, dynamic> payload) onUpdateCategory;
  final Future<bool> Function(String id) onDeleteCategory;

  const ExpensesSection({
    super.key,
    required this.expenses,
    required this.getCategories,
    required this.budget,
    required this.currencySymbol,
    required this.activeMonth,
    required this.onAddExpense,
    required this.onUpdateExpense,
    required this.onDeleteExpense,
    required this.onCreateCategory,
    required this.onUpdateCategory,
    required this.onDeleteCategory,
  });

  static Future<void> openExpenseModal({
    required BuildContext context,
    required List<CategoryItem> expenseCategories,
    required BudgetSummaryData? budget,
    required String currencySymbol,
    required String activeMonth,
    required Future<bool> Function(Map<String, dynamic> payload) onAddExpense,
    Future<bool> Function(String id, Map<String, dynamic> payload)? onUpdateExpense,
    Expense? existing,
    VoidCallback? onOpenManageCategories,
  }) {
    final titleCtrl = TextEditingController(text: existing?.title ?? '');
    final amountCtrl = TextEditingController(
        text: existing != null ? existing.amount.toStringAsFixed(0) : '');
    final noteCtrl = TextEditingController(text: existing?.note ?? '');
    var selectedCat = existing?.category ??
        (expenseCategories.isNotEmpty ? expenseCategories.first.name : 'Other');
    var date = existing?.date ?? '$activeMonth-01';
    var paymentMethod = existing?.paymentMethod ?? 'UPI';
    var deductFromBalance = existing?.deductedFromBalance ?? true;
    var saving = false;

    return showAurumSheet(
      context: context,
      title: existing != null ? 'Edit Personal Expense' : 'Log Personal Expense',
      subtitle: existing != null
          ? 'Update expense category, amount, date, or note.'
          : 'Pick a category and record your expense.',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setState) {
          final catBudget = budget?.categories
              .where((c) => c.category.toLowerCase() == selectedCat.toLowerCase())
              .firstOrNull;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Category',
                      style: TextStyle(
                          fontSize: 12, color: AurumColors.textSecondary)),
                  if (onOpenManageCategories != null)
                    TextButton(
                      onPressed: () {
                        Navigator.of(ctx).pop();
                        onOpenManageCategories();
                      },
                      child: const Text('+ Customize Categories',
                          style:
                              TextStyle(fontSize: 12, color: AurumColors.gold)),
                    ),
                ],
              ),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: expenseCategories.map((cat) {
                  final active = selectedCat == cat.name;
                  return ChoiceChip(
                    avatar: Icon(getCategoryIcon(cat.icon),
                        size: 14,
                        color: active ? AurumColors.obsidian : AurumColors.gold),
                    label: Text(cat.name, style: const TextStyle(fontSize: 12)),
                    selected: active,
                    selectedColor: AurumColors.gold,
                    backgroundColor: AurumColors.obsidian,
                    labelStyle: TextStyle(
                      color: active ? AurumColors.obsidian : AurumColors.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                    onSelected: (_) => setState(() => selectedCat = cat.name),
                  );
                }).toList(),
              ),
              if (catBudget != null && catBudget.effectiveLimit > 0) ...[
                const SizedBox(height: 10),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: AurumColors.obsidian,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: catBudget.status == 'OVER_BUDGET'
                          ? AurumColors.rose.withOpacity(0.5)
                          : AurumColors.borderGold,
                    ),
                  ),
                  child: Text(
                    '${catBudget.category} limit: ${formatMoney(catBudget.actualSpent, currencySymbol)} / ${formatMoney(catBudget.effectiveLimit, currencySymbol)} (${catBudget.remaining >= 0 ? '${formatMoney(catBudget.remaining, currencySymbol)} remaining' : 'over by ${formatMoney(catBudget.remaining.abs(), currencySymbol)}'})',
                    style: const TextStyle(fontSize: 11, color: AurumColors.goldSoft),
                  ),
                ),
              ],
              const SizedBox(height: 12),
              TextField(
                controller: titleCtrl,
                decoration: InputDecoration(
                  labelText: 'Title',
                  hintText: '$selectedCat expense',
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: amountCtrl,
                      keyboardType:
                          const TextInputType.numberWithOptions(decimal: true),
                      decoration: InputDecoration(
                        labelText: 'Amount ($currencySymbol)',
                        hintText: '250',
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      value: paymentMethod,
                      dropdownColor: AurumColors.elevated,
                      decoration: const InputDecoration(labelText: 'Payment Mode'),
                      items: const [
                        DropdownMenuItem(value: 'UPI', child: Text('UPI')),
                        DropdownMenuItem(value: 'CASH', child: Text('Cash')),
                        DropdownMenuItem(value: 'CARD', child: Text('Card')),
                        DropdownMenuItem(value: 'BANK', child: Text('Bank')),
                      ],
                      onChanged: (v) {
                        if (v != null) setState(() => paymentMethod = v);
                      },
                    ),
                  ),
                ],
              ),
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
                  hintText: 'Where or with whom...',
                ),
              ),
              const SizedBox(height: 12),
              if (existing != null)
                if (existing.deductedFromBalance)
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: AurumColors.goldMuted,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: AurumColors.borderGold),
                    ),
                    child: const Text(
                      'Bank balance is synced with this expense — changing the amount adjusts your balance by the difference.',
                      style:
                          TextStyle(fontSize: 11, color: AurumColors.goldSoft),
                    ),
                  )
                else
                  const SizedBox.shrink()
              else
                CheckboxListTile(
                  value: deductFromBalance,
                  onChanged: (v) => setState(() => deductFromBalance = v ?? true),
                  contentPadding: EdgeInsets.zero,
                  controlAffinity: ListTileControlAffinity.leading,
                  title: const Text(
                    'Deduct from Current Bank Balance automatically',
                    style: TextStyle(fontSize: 12),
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
                            'deductFromBalance': deductFromBalance,
                        };
                        final ok = existing != null && onUpdateExpense != null
                            ? await onUpdateExpense(existing.id, payload)
                            : await onAddExpense(payload);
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
                          ? 'Update Expense'
                          : 'Save Expense',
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
  State<ExpensesSection> createState() => _ExpensesSectionState();
}

class _ExpensesSectionState extends State<ExpensesSection> {
  String _filterCat = 'ALL';
  String _search = '';

  void _openManageCategories() {
    showManageCategoriesModal(
      context: context,
      type: 'EXPENSE',
      getCategories: widget.getCategories,
      currencySymbol: widget.currencySymbol,
      onCreate: widget.onCreateCategory,
      onUpdate: widget.onUpdateCategory,
      onDelete: widget.onDeleteCategory,
    );
  }

  Future<void> _quickLog(CategoryItem preset) async {
    final parts = widget.activeMonth.split('-');
    final yr = int.tryParse(parts[0]) ?? DateTime.now().year;
    final mo = int.tryParse(parts[1]) ?? DateTime.now().month;
    final maxDays = DateTime(yr, mo + 1, 0).day;
    final day = DateTime.now().day.clamp(1, maxDays);
    final today = '${widget.activeMonth}-${day.toString().padLeft(2, '0')}';
    await widget.onAddExpense({
      'title': preset.name,
      'category': preset.name,
      'amount': preset.quickAmount,
      'date': today,
      'paymentMethod': 'UPI',
      'note': 'Quick log',
      'deductFromBalance': true,
    });
  }

  @override
  Widget build(BuildContext context) {
    final sym = widget.currencySymbol;
    final expCats = widget
        .getCategories()
        .where((c) => c.type == 'EXPENSE')
        .toList();
    final quickPresets = expCats.where((c) => c.quickAmount > 0).toList();
    final iconByCat = {for (final c in expCats) c.name: c.icon};

    final filtered = widget.expenses.where((e) {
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
                        Text('Personal Daily Expenses',
                            style: TextStyle(
                                fontSize: 16, fontWeight: FontWeight.w700)),
                        SizedBox(height: 2),
                        Text('Track spending across your custom categories',
                            style: TextStyle(
                                fontSize: 11,
                                color: AurumColors.textSecondary)),
                      ],
                    ),
                  ),
                  Row(
                    children: [
                      IconButton(
                        onPressed: _openManageCategories,
                        tooltip: 'Manage Categories',
                        icon: const Icon(Icons.tune_rounded,
                            color: AurumColors.gold),
                      ),
                      ElevatedButton.icon(
                        onPressed: () => ExpensesSection.openExpenseModal(
                          context: context,
                          expenseCategories: expCats,
                          budget: widget.budget,
                          currencySymbol: sym,
                          activeMonth: widget.activeMonth,
                          onAddExpense: widget.onAddExpense,
                          onOpenManageCategories: _openManageCategories,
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
                ],
              ),
              if (quickPresets.isNotEmpty) ...[
                const SizedBox(height: 12),
                const Text(
                  '1-TAP QUICK LOG',
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.w700,
                    color: AurumColors.textSecondary,
                  ),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: quickPresets.map((p) {
                    return ActionChip(
                      avatar: Icon(getCategoryIcon(p.icon),
                          size: 14, color: AurumColors.gold),
                      label: Text(
                        '${p.name} +${formatMoney(p.quickAmount, sym)}',
                        style: const TextStyle(fontSize: 12),
                      ),
                      backgroundColor: AurumColors.obsidian,
                      side: const BorderSide(color: AurumColors.borderSubtle),
                      onPressed: () => _quickLog(p),
                    );
                  }).toList(),
                ),
              ],
              if (widget.budget != null &&
                  widget.budget!.monthly.effectiveBudget > 0) ...[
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
                        'Safe/day: ${formatMoney(widget.budget!.dailyAllowance.safeDailyAllowance, sym)}',
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: AurumColors.gold,
                          fontFeatures: [FontFeature.tabularFigures()],
                        ),
                      ),
                      Text(
                        '${formatMoney(widget.budget!.monthly.actualSpent, sym)} / ${formatMoney(widget.budget!.monthly.effectiveBudget, sym)} (${widget.budget!.monthly.utilizationPercent}%)',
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
            ],
          ),
        ),
        const SizedBox(height: 12),

        // Category Filter Pills
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              Padding(
                padding: const EdgeInsets.only(right: 6),
                child: ChoiceChip(
                  label: const Text('All'),
                  selected: _filterCat == 'ALL',
                  selectedColor: AurumColors.gold,
                  backgroundColor: AurumColors.surface,
                  labelStyle: TextStyle(
                    fontSize: 12,
                    color: _filterCat == 'ALL'
                        ? AurumColors.obsidian
                        : AurumColors.textPrimary,
                  ),
                  onSelected: (_) => setState(() => _filterCat = 'ALL'),
                ),
              ),
              ...expCats.map((cat) => Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: ChoiceChip(
                      label: Text(cat.name),
                      selected: _filterCat == cat.name,
                      selectedColor: AurumColors.gold,
                      backgroundColor: AurumColors.surface,
                      labelStyle: TextStyle(
                        fontSize: 12,
                        color: _filterCat == cat.name
                            ? AurumColors.obsidian
                            : AurumColors.textPrimary,
                      ),
                      onSelected: (_) => setState(() => _filterCat = cat.name),
                    ),
                  )),
            ],
          ),
        ),
        const SizedBox(height: 10),
        TextField(
          onChanged: (v) => setState(() => _search = v),
          decoration: const InputDecoration(
            hintText: 'Search expenses...',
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
                    'Total: ${formatMoney(filteredTotal, sym)}',
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: AurumColors.gold,
                      fontFeatures: [FontFeature.tabularFigures()],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              if (filtered.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 20),
                  child: Text(
                    'No expenses found for this filter.',
                    style: TextStyle(
                        fontSize: 12, color: AurumColors.textSecondary),
                  ),
                )
              else
                ...filtered.map((item) {
                  return Container(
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
                            color: AurumColors.goldMuted,
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(color: AurumColors.borderGold),
                          ),
                          child: Icon(
                            getCategoryIcon(iconByCat[item.category]),
                            size: 17,
                            color: AurumColors.gold,
                          ),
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
                                '${item.category} · ${item.date} · ${item.paymentMethod}${item.deductedFromBalance ? ' · Bank synced' : ''}${item.note.isNotEmpty ? ' · ${item.note}' : ''}',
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
                              '-${formatMoney(item.amount, sym)}',
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w700,
                                fontFeatures: [FontFeature.tabularFigures()],
                              ),
                            ),
                            Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                InkWell(
                                  onTap: () => ExpensesSection.openExpenseModal(
                                    context: context,
                                    expenseCategories: expCats,
                                    budget: widget.budget,
                                    currencySymbol: sym,
                                    activeMonth: widget.activeMonth,
                                    onAddExpense: widget.onAddExpense,
                                    onUpdateExpense: widget.onUpdateExpense,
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
                                  onTap: () => widget.onDeleteExpense(item.id),
                                  child: const Padding(
                                    padding: EdgeInsets.all(4),
                                    child: Icon(Icons.delete_outline_rounded,
                                        size: 16, color: AurumColors.textMuted),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ],
                    ),
                  );
                }),
            ],
          ),
        ),
      ],
    );
  }
}
