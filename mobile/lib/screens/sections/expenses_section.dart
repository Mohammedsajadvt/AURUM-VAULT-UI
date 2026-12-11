import 'package:flutter/material.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../theme/aurum_theme.dart';
import '../../utils/expense_import.dart';
import '../../utils/icon_mapper.dart';
import '../../widgets/aurum_widgets.dart';
import '../../widgets/modals/manage_categories_modal.dart';

class ExpensesSection extends StatefulWidget {
  final List<Expense> expenses;
  final List<CategoryItem> Function() getCategories;
  final String currencySymbol;
  final String activeMonth;
  final Future<bool> Function(Map<String, dynamic> payload) onAddExpense;
  final Future<bool> Function(List<Map<String, dynamic>> items)? onBatchImportExpenses;
  final Future<bool> Function(Map<String, dynamic> payload)? onCreateSplitDebt;
  final Future<bool> Function(String id, Map<String, dynamic> payload) onUpdateExpense;
  final Future<bool> Function(String id) onDeleteExpense;
  final Future<bool> Function(Map<String, dynamic> payload) onCreateCategory;
  final Future<bool> Function(String id, Map<String, dynamic> payload) onUpdateCategory;
  final Future<bool> Function(String id) onDeleteCategory;

  const ExpensesSection({
    super.key,
    required this.expenses,
    required this.getCategories,
    required this.currencySymbol,
    required this.activeMonth,
    required this.onAddExpense,
    this.onBatchImportExpenses,
    this.onCreateSplitDebt,
    required this.onUpdateExpense,
    required this.onDeleteExpense,
    required this.onCreateCategory,
    required this.onUpdateCategory,
    required this.onDeleteCategory,
  });

  static Future<void> openExpenseModal({
    required BuildContext context,
    required List<CategoryItem> expenseCategories,
    required String currencySymbol,
    required String activeMonth,
    required Future<bool> Function(Map<String, dynamic> payload) onAddExpense,
    Future<bool> Function(Map<String, dynamic> payload)? onCreateSplitDebt,
    Future<bool> Function(String id, Map<String, dynamic> payload)? onUpdateExpense,
    Expense? existing,
    VoidCallback? onOpenManageCategories,
  }) {
    final titleCtrl = TextEditingController(text: existing?.title ?? '');
    final amountCtrl = TextEditingController(
        text: existing != null ? existing.amount.toStringAsFixed(0) : '');
    final existingOdo = extractOdometerKm(existing?.note);
    final odoCtrl = TextEditingController(
        text: existingOdo != null ? existingOdo.round().toString() : '');
    final cleanedNote = (existing?.note ?? '')
        .replaceAll(RegExp(r'\s*·?\s*\bODO\s*:\s*\d+(?:\.\d+)?\s*km\b', caseSensitive: false), '')
        .trim();
    final noteCtrl = TextEditingController(text: cleanedNote);
    final splitPersonCtrl = TextEditingController();
    final splitAmtCtrl = TextEditingController();
    var selectedCat = existing?.category ??
        (expenseCategories.isNotEmpty ? expenseCategories.first.name : 'Other');
    var date = existing?.date ?? currentDateIso();
    var paymentMethod = existing?.paymentMethod ?? 'UPI';
    var deductFromBalance = existing?.deductedFromBalance ?? true;
    var splitEnabled = false;
    var saving = false;

    return showAurumSheet(
      context: context,
      title: existing != null ? 'Edit Personal Expense' : 'Log Personal Expense',
      subtitle: existing != null
          ? 'Update expense category, amount, date, or note.'
          : 'Pick a category and record your expense.',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setState) {
          final isVehicleCat = RegExp(r'(bike|petrol|fuel|motorbike)', caseSensitive: false)
              .hasMatch(selectedCat);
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
                    avatar: Icon(getCategoryIcon(cat.icon, cat.name),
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
              if (isVehicleCat) ...[
                const SizedBox(height: 12),
                TextField(
                  controller: odoCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Odometer Reading (km, optional)',
                    hintText: 'e.g. 14520',
                  ),
                ),
              ],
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
              else ...[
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
                if (onCreateSplitDebt != null) ...[
                  CheckboxListTile(
                    value: splitEnabled,
                    onChanged: (v) {
                      final next = v ?? false;
                      setState(() {
                        splitEnabled = next;
                        final amt = double.tryParse(amountCtrl.text.trim()) ?? 0;
                        if (next && splitAmtCtrl.text.trim().isEmpty && amt > 0) {
                          splitAmtCtrl.text = (amt / 2).toStringAsFixed(0);
                        }
                      });
                    },
                    contentPadding: EdgeInsets.zero,
                    controlAffinity: ListTileControlAffinity.leading,
                    title: const Text(
                      'Split / Paid for someone (auto-log as LENT in Debt & Home)',
                      style: TextStyle(fontSize: 12),
                    ),
                  ),
                  if (splitEnabled) ...[
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: splitPersonCtrl,
                            decoration: const InputDecoration(
                              labelText: 'Person Name',
                              hintText: 'Friend',
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: TextField(
                            controller: splitAmtCtrl,
                            keyboardType: const TextInputType.numberWithOptions(
                                decimal: true),
                            decoration: InputDecoration(
                              labelText: 'Recoverable ($currencySymbol)',
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                  ],
                ],
              ],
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
                        final finalNote = isVehicleCat
                            ? mergeOdometerNote(noteCtrl.text, odoCtrl.text)
                            : noteCtrl.text.trim();
                        final payload = <String, dynamic>{
                          'title': titleCtrl.text.trim(),
                          'category': selectedCat,
                          'amount': amt,
                          'date': date,
                          'paymentMethod': paymentMethod,
                          'note': finalNote,
                          if (existing == null)
                            'deductFromBalance': deductFromBalance,
                        };
                        final ok = existing != null && onUpdateExpense != null
                            ? await onUpdateExpense(existing.id, payload)
                            : await onAddExpense(payload);
                        if (ok &&
                            existing == null &&
                            splitEnabled &&
                            onCreateSplitDebt != null) {
                          final splitAmt =
                              double.tryParse(splitAmtCtrl.text.trim()) ?? 0;
                          if (splitPersonCtrl.text.trim().isNotEmpty &&
                              splitAmt > 0) {
                            await onCreateSplitDebt({
                              'personOrEntity': splitPersonCtrl.text.trim(),
                              'direction': 'LENT',
                              'totalAmount': splitAmt,
                              'paidAmount': 0,
                              'dueDate': date,
                              'note': 'Split from expense: ${titleCtrl.text.trim()}',
                            });
                          }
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

  void _openImportModal(List<CategoryItem> expCats) {
    final textCtrl = TextEditingController();
    var drafts = <ParsedExpenseDraft>[];
    var deductBalance = true;
    var importing = false;

    showAurumSheet(
      context: context,
      title: 'Import UPI / Bank SMS or CSV',
      subtitle: 'Paste bank/UPI SMS alerts or CSV lines (Date,Title,Amount) to batch-log expenses.',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          final selected = drafts.where((d) => d.selected && d.amount > 0).toList();
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextField(
                controller: textCtrl,
                maxLines: 4,
                decoration: const InputDecoration(
                  labelText: 'Paste SMS or CSV lines',
                  hintText: 'Paid ₹500 to Barath Petrol via UPI on 10-12-2026',
                ),
              ),
              const SizedBox(height: 8),
              Align(
                alignment: Alignment.centerRight,
                child: OutlinedButton.icon(
                  onPressed: () {
                    setModalState(() {
                      drafts = parseSmsOrCsvExpenses(textCtrl.text, expCats);
                    });
                  },
                  icon: const Icon(Icons.auto_fix_high_rounded, size: 15),
                  label: const Text('Parse Text'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AurumColors.gold,
                    side: const BorderSide(color: AurumColors.borderGold),
                  ),
                ),
              ),
              if (drafts.isNotEmpty) ...[
                CheckboxListTile(
                  value: deductBalance,
                  onChanged: (v) => setModalState(() => deductBalance = v ?? true),
                  contentPadding: EdgeInsets.zero,
                  controlAffinity: ListTileControlAffinity.leading,
                  title: const Text('Deduct from Bank Balance',
                      style: TextStyle(fontSize: 12)),
                ),
                ...drafts.map((d) => Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: AurumColors.obsidian,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: AurumColors.borderSubtle),
                      ),
                      child: Row(
                        children: [
                          Checkbox(
                            value: d.selected,
                            activeColor: AurumColors.gold,
                            onChanged: (v) =>
                                setModalState(() => d.selected = v ?? true),
                          ),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(d.title,
                                    style: const TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w600)),
                                Text('${d.category} · ${d.date} · ${d.paymentMethod}',
                                    style: const TextStyle(
                                        fontSize: 11,
                                        color: AurumColors.textSecondary)),
                              ],
                            ),
                          ),
                          Text(
                            formatMoney(d.amount, widget.currencySymbol),
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: AurumColors.gold,
                            ),
                          ),
                        ],
                      ),
                    )),
              ],
              const SizedBox(height: 12),
              ElevatedButton(
                onPressed: importing || selected.isEmpty
                    ? null
                    : () async {
                        setModalState(() => importing = true);
                        final items = selected
                            .map((d) => {
                                  'title': d.title,
                                  'category': d.category,
                                  'amount': d.amount,
                                  'date': d.date,
                                  'paymentMethod': d.paymentMethod,
                                  'note': d.note,
                                  'deductFromBalance': deductBalance,
                                })
                            .toList();
                        var ok = false;
                        if (widget.onBatchImportExpenses != null) {
                          ok = await widget.onBatchImportExpenses!(items);
                        } else {
                          for (final item in items) {
                            ok = await widget.onAddExpense(item);
                          }
                        }
                        if (ok && ctx.mounted) Navigator.of(ctx).pop();
                        if (ctx.mounted) setModalState(() => importing = false);
                      },
                style: ElevatedButton.styleFrom(
                  backgroundColor: AurumColors.gold,
                  foregroundColor: AurumColors.obsidian,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                ),
                child: Text(
                  importing
                      ? 'Importing...'
                      : 'Import ${selected.length} Selected',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ],
          );
        },
      ),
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

    final vehicleEntries = widget.expenses
        .where((e) => RegExp(r'(bike|petrol|fuel|motorbike)', caseSensitive: false)
            .hasMatch(e.category))
        .toList();
    final fuelSpend = vehicleEntries
        .where((e) =>
            RegExp(r'(petrol|fuel)', caseSensitive: false).hasMatch(e.category))
        .fold<double>(0, (s, e) => s + e.amount);
    final bikeSpend = vehicleEntries
        .where((e) =>
            RegExp(r'(bike|motorbike)', caseSensitive: false).hasMatch(e.category))
        .fold<double>(0, (s, e) => s + e.amount);
    final odoList = vehicleEntries
        .map((e) => extractOdometerKm(e.note))
        .whereType<double>()
        .toList()
      ..sort();
    final latestOdo = odoList.isNotEmpty ? odoList.last : null;
    final odoDistance = odoList.length >= 2 ? odoList.last - odoList.first : 0.0;
    final costPerKm =
        odoDistance > 0 ? (fuelSpend + bikeSpend) / odoDistance : null;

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
                        onPressed: () => _openImportModal(expCats),
                        tooltip: 'Import SMS / CSV',
                        icon: const Icon(Icons.upload_file_rounded,
                            color: AurumColors.gold),
                      ),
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
                          currencySymbol: sym,
                          activeMonth: widget.activeMonth,
                          onAddExpense: widget.onAddExpense,
                          onCreateSplitDebt: widget.onCreateSplitDebt,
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
                      avatar: Icon(getCategoryIcon(p.icon, p.name),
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
              if (vehicleEntries.isNotEmpty) ...[
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: AurumColors.obsidian,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AurumColors.borderSubtle),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Row(
                        children: [
                          Icon(Icons.pedal_bike_rounded,
                              size: 14, color: AurumColors.gold),
                          SizedBox(width: 6),
                          Text('Bike & Fuel Pulse',
                              style: TextStyle(
                                  fontSize: 11, fontWeight: FontWeight.w700)),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Wrap(
                        spacing: 12,
                        runSpacing: 4,
                        children: [
                          Text('Fuel: ${formatMoney(fuelSpend, sym)}',
                              style: const TextStyle(
                                  fontSize: 11,
                                  color: AurumColors.textSecondary)),
                          Text('Bike: ${formatMoney(bikeSpend, sym)}',
                              style: const TextStyle(
                                  fontSize: 11,
                                  color: AurumColors.textSecondary)),
                          if (latestOdo != null)
                            Text('ODO: ${latestOdo.round()} km',
                                style: const TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w700,
                                    color: AurumColors.gold)),
                          if (costPerKm != null)
                            Text(
                                '$sym${costPerKm.toStringAsFixed(2)}/km (${odoDistance.round()} km)',
                                style: const TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w700,
                                    color: AurumColors.emeraldLight)),
                        ],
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
                            getCategoryIcon(
                                iconByCat[item.category], item.category),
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
