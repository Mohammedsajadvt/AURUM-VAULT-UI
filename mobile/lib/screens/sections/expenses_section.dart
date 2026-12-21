import 'dart:math' as math;
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../models/vault_models.dart';
import '../../services/api_service.dart';
import '../../theme/aurum_theme.dart';
import '../../utils/expense_import.dart';
import '../../utils/icon_mapper.dart';
import '../../utils/quick_usage.dart';
import '../../widgets/aurum_widgets.dart';
import '../../widgets/modals/manage_categories_modal.dart';

const String _expenseUsagePrefix = 'aurum_vault_expense_usage_v1';

// Figma Expense Management UI Kit (Dark) tokens
const Color _fxCanvas = Color(0xFF242D35);
const Color _fxSurface = Color(0xFF0F1B26);
const Color _fxSurfaceAlt = Color(0xFF1F2933);
const Color _fxDivider = Color(0xFF3E4C59);
const Color _fxTextPrimary = Color(0xFFF5F6F7);
const Color _fxTextSecondary = Color(0xFFB0B8BF);
const Color _fxTextMuted = Color(0xFF9BA1A8);
const Color _fxBrandBlue = Color(0xFF0E33F3);
const Color _fxBrandLight = Color(0xFF2F51FF);
const Color _fxTabBlue = Color(0xFF1262FB);
const Color _fxFocusBlue = Color(0xFF37ABFF);
const Color _fxDangerRed = Color(0xFFEF4E4E);

const List<Color> _fxChartPalette = [
  Color(0xFF0E33F3),
  Color(0xFF57A4F2),
  Color(0xFFA0CCF8),
  Color(0xFF37ABFF),
  Color(0xFF6C7CFF),
  Color(0xFF38BDF8),
  Color(0xFF2F51FF),
  Color(0xFF93C5FD),
];

const LinearGradient _fxBrandGradient = LinearGradient(
  begin: Alignment.topRight,
  end: Alignment.bottomLeft,
  colors: [_fxBrandLight, _fxBrandBlue],
);

const List<String> _weekdayLabels = ['Mo', 'Tu', 'We', 'Th', 'Fri', 'Sa', 'Su'];

DateTime _parseDateKey(String key) {
  final parts = key.split('-');
  if (parts.length == 3) {
    final y = int.tryParse(parts[0]);
    final m = int.tryParse(parts[1]);
    final d = int.tryParse(parts[2]);
    if (y != null && m != null && d != null) {
      return DateTime(y, m, d);
    }
  }
  return DateTime.now();
}

String _toDateKey(DateTime dt) {
  final y = dt.year.toString().padLeft(4, '0');
  final m = dt.month.toString().padLeft(2, '0');
  final d = dt.day.toString().padLeft(2, '0');
  return '$y-$m-$d';
}

DateTime _mondayOfWeek(DateTime anchor) {
  final diff = anchor.weekday - DateTime.monday;
  return DateTime(anchor.year, anchor.month, anchor.day - diff);
}

String _defaultAnchorDateKey(String activeMonth) {
  final today = currentDateIso();
  if (today.startsWith(activeMonth)) return today;
  return '$activeMonth-01';
}

String _formatMonthYear(DateTime dt) {
  return '${DateFormat('MMMM').format(dt)} - ${dt.year}';
}

String _formatReadableDate(String dateKey) {
  final parts = dateKey.split('-');
  if (parts.length != 3) return dateKey;
  final y = int.tryParse(parts[0]);
  final m = int.tryParse(parts[1]);
  final d = int.tryParse(parts[2]);
  if (y == null || m == null || d == null) return dateKey;
  return DateFormat('dd MMM yyyy').format(DateTime(y, m, d));
}

String _formatPaymentLabel(String method) {
  switch (method.toUpperCase()) {
    case 'CASH':
      return 'Cash';
    case 'CARD':
      return 'Card';
    case 'BANK':
      return 'Bank Transfer';
    default:
      return 'UPI';
  }
}

InputDecoration _fxInputDecoration({
  required String label,
  String? hint,
  Widget? suffix,
  Widget? prefixIcon,
}) {
  return InputDecoration(
    labelText: label.isEmpty ? null : label,
    hintText: hint,
    labelStyle: const TextStyle(color: _fxTextSecondary, fontSize: 13),
    hintStyle: const TextStyle(color: _fxTextMuted, fontSize: 14),
    filled: true,
    fillColor: _fxSurface,
    suffixIcon: suffix,
    prefixIcon: prefixIcon,
    contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
    border: OutlineInputBorder(
      borderRadius: BorderRadius.circular(14),
      borderSide: const BorderSide(color: _fxDivider),
    ),
    enabledBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(14),
      borderSide: const BorderSide(color: _fxDivider),
    ),
    focusedBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(14),
      borderSide: const BorderSide(color: _fxFocusBlue, width: 1.4),
    ),
  );
}

class ExpensesSection extends StatefulWidget {
  final List<Expense> expenses;
  final List<CategoryItem> Function() getCategories;
  final String currencySymbol;
  final String activeMonth;
  final double monthlyBudget;
  final String? userId;
  final Future<bool> Function(Map<String, dynamic> payload) onAddExpense;
  final Future<bool> Function(List<Map<String, dynamic>> items)?
      onBatchImportExpenses;
  final Future<bool> Function(Map<String, dynamic> payload)? onCreateSplitDebt;
  final Future<bool> Function(String id, Map<String, dynamic> payload)
      onUpdateExpense;
  final Future<bool> Function(String id) onDeleteExpense;
  final Future<bool> Function(Map<String, dynamic> payload) onCreateCategory;
  final Future<bool> Function(String id, Map<String, dynamic> payload)
      onUpdateCategory;
  final Future<bool> Function(String id) onDeleteCategory;

  const ExpensesSection({
    super.key,
    required this.expenses,
    required this.getCategories,
    required this.currencySymbol,
    required this.activeMonth,
    this.monthlyBudget = 0,
    this.userId,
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
    List<UsageBucket> usageBuckets = const [],
    required Future<bool> Function(Map<String, dynamic> payload) onAddExpense,
    Future<bool> Function(Map<String, dynamic> payload)? onCreateSplitDebt,
    Future<bool> Function(String id, Map<String, dynamic> payload)?
        onUpdateExpense,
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
        .replaceAll(
            RegExp(r'\s*·?\s*\bODO\s*:\s*\d+(?:\.\d+)?\s*km\b',
                caseSensitive: false),
            '')
        .trim();
    final noteCtrl = TextEditingController(text: cleanedNote);
    final splitPersonCtrl = TextEditingController();
    final splitAmtCtrl = TextEditingController();
    var selectedCat = existing?.category ??
        (expenseCategories.isNotEmpty ? expenseCategories.first.name : 'Other');
    var date = existing?.date ?? currentDateIso();
    var modalWeekAnchor = date;
    var paymentMethod = existing?.paymentMethod ?? 'UPI';
    var deductFromBalance = existing?.deductedFromBalance ?? true;
    var splitEnabled = false;
    var saving = false;

    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: _fxCanvas,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) {
        final bottomInset = MediaQuery.of(ctx).viewInsets.bottom;
        return Padding(
          padding: EdgeInsets.only(bottom: bottomInset),
          child: StatefulBuilder(
            builder: (ctx, setState) {
              final isVehicleCat = RegExp(r'(bike|petrol|fuel|motorbike)',
                      caseSensitive: false)
                  .hasMatch(selectedCat);
              final topUsedTitles = getTopUsedTitles(usageBuckets, limit: 5);
              CategoryItem? activeCatItem;
              for (final c in expenseCategories) {
                if (c.name == selectedCat) {
                  activeCatItem = c;
                  break;
                }
              }
              final fallbackAmounts =
                  (activeCatItem != null && activeCatItem.quickAmount > 0)
                      ? <double>[
                          activeCatItem.quickAmount,
                          ...<double>[25, 50, 100, 200, 500]
                              .where((n) => n != activeCatItem!.quickAmount),
                        ].take(5).toList()
                      : <double>[25, 50, 100, 200, 500];
              final suggestedAmounts = getSuggestedAmountChips(
                usageBuckets,
                selectedCat,
                fallbackAmounts,
                limit: 6,
              );
              final parsedAmt = double.tryParse(amountCtrl.text.trim()) ?? 0;

              return SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(20, 16, 20, 28),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    // Figma 02-06 Top Nav Bar
                    SizedBox(
                      height: 40,
                      child: Stack(
                        alignment: Alignment.center,
                        children: [
                          Align(
                            alignment: Alignment.centerLeft,
                            child: InkWell(
                              onTap: () => Navigator.of(ctx).pop(),
                              borderRadius: BorderRadius.circular(100),
                              child: Container(
                                width: 34,
                                height: 34,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  border: Border.all(
                                    color: _fxTextMuted.withValues(alpha: 0.6),
                                    width: 0.8,
                                  ),
                                ),
                                child: const Icon(
                                  Icons.chevron_left_rounded,
                                  color: _fxTextPrimary,
                                  size: 22,
                                ),
                              ),
                            ),
                          ),
                          Text(
                            existing != null ? 'Edit Expense' : 'Add Expense',
                            style: const TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.w600,
                              color: _fxTextPrimary,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 18),

                    // Week Date Picker Card inside Add Expense sheet
                    _WeekCalendarCard(
                      compact: true,
                      weekAnchorKey: modalWeekAnchor,
                      selectedDateKey: date,
                      activeMonth: date.substring(0, 7),
                      expenseDateSet: const {},
                      onShiftWeek: (delta) => setState(() {
                        final cur = _parseDateKey(modalWeekAnchor);
                        modalWeekAnchor = _toDateKey(
                          DateTime(cur.year, cur.month, cur.day + delta * 7),
                        );
                      }),
                      onSelectDate: (pickedKey) => setState(() {
                        date = pickedKey;
                        modalWeekAnchor = pickedKey;
                      }),
                    ),
                    const SizedBox(height: 18),

                    // Expense Title
                    const Text(
                      'Expense Title',
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                        color: _fxTextSecondary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: titleCtrl,
                      onChanged: (_) => setState(() {}),
                      style: const TextStyle(color: _fxTextPrimary, fontSize: 15),
                      decoration: _fxInputDecoration(
                        label: '',
                        hint: '$selectedCat expense',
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
                            label: Text(item.title,
                                style: const TextStyle(fontSize: 11)),
                            selected: active,
                            selectedColor: _fxBrandBlue.withValues(alpha: 0.25),
                            backgroundColor: _fxSurface,
                            side: BorderSide(
                              color: active ? _fxFocusBlue : _fxDivider,
                            ),
                            labelStyle: TextStyle(
                              fontSize: 11,
                              color: active ? Colors.white : _fxTextSecondary,
                            ),
                            onSelected: (_) => setState(() {
                              titleCtrl.text = item.title;
                              if (expenseCategories
                                  .any((c) => c.name == item.category)) {
                                selectedCat = item.category;
                              }
                              if (const ['UPI', 'CASH', 'CARD', 'BANK']
                                  .contains(item.paymentMethod)) {
                                paymentMethod = item.paymentMethod;
                              }
                            }),
                          );
                        }).toList(),
                      ),
                    ],
                    const SizedBox(height: 16),

                    // Amount
                    const Text(
                      'Amount',
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                        color: _fxTextSecondary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: amountCtrl,
                      onChanged: (_) => setState(() {}),
                      keyboardType:
                          const TextInputType.numberWithOptions(decimal: true),
                      style: const TextStyle(
                        color: _fxTextPrimary,
                        fontSize: 15,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ),
                      decoration: _fxInputDecoration(
                        label: '',
                        hint: '250',
                        suffix: Padding(
                          padding: const EdgeInsets.only(right: 14),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Text(
                                currencySymbol,
                                style: const TextStyle(
                                  fontSize: 15,
                                  fontWeight: FontWeight.w600,
                                  color: _fxTextSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    if (existing == null && suggestedAmounts.isNotEmpty) ...[
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: suggestedAmounts.map((chip) {
                          final active = parsedAmt == chip.amount;
                          final amtStr =
                              chip.amount == chip.amount.roundToDouble()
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
                            selectedColor: _fxBrandBlue.withValues(alpha: 0.25),
                            backgroundColor: _fxSurface,
                            side: BorderSide(
                              color: active ? _fxFocusBlue : _fxDivider,
                            ),
                            labelStyle: TextStyle(
                              fontSize: 11,
                              color: active ? Colors.white : _fxTextSecondary,
                            ),
                            onSelected: (_) =>
                                setState(() => amountCtrl.text = amtStr),
                          );
                        }).toList(),
                      ),
                    ],
                    const SizedBox(height: 16),

                    // Expense Category Cards (Figma 02-06 dashed + button & category cards)
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Expense Category',
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                            color: _fxTextSecondary,
                          ),
                        ),
                        if (onOpenManageCategories != null)
                          TextButton(
                            onPressed: () {
                              Navigator.of(ctx).pop();
                              onOpenManageCategories();
                            },
                            child: const Text(
                              '+ Customize',
                              style: TextStyle(
                                fontSize: 12,
                                color: Color(0xFF57A4F2),
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      child: Row(
                        children: [
                          if (onOpenManageCategories != null)
                            Padding(
                              padding: const EdgeInsets.only(right: 12),
                              child: InkWell(
                                onTap: () {
                                  Navigator.of(ctx).pop();
                                  onOpenManageCategories();
                                },
                                borderRadius: BorderRadius.circular(16),
                                child: CustomPaint(
                                  painter: _DashedBorderPainter(
                                    color: _fxTextMuted,
                                    radius: 16,
                                  ),
                                  child: Container(
                                    width: 56,
                                    height: 56,
                                    decoration: BoxDecoration(
                                      color: _fxSurfaceAlt,
                                      borderRadius: BorderRadius.circular(16),
                                    ),
                                    child: const Icon(
                                      Icons.add_rounded,
                                      color: _fxTextPrimary,
                                      size: 20,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ...expenseCategories.map((cat) {
                            final active = selectedCat == cat.name;
                            return Padding(
                              padding: const EdgeInsets.only(right: 12),
                              child: InkWell(
                                onTap: () =>
                                    setState(() => selectedCat = cat.name),
                                borderRadius: BorderRadius.circular(20),
                                child: Container(
                                  height: 56,
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 18),
                                  decoration: BoxDecoration(
                                    color: active ? null : _fxSurface,
                                    gradient: active ? _fxBrandGradient : null,
                                    borderRadius: BorderRadius.circular(20),
                                    border: active
                                        ? null
                                        : Border.all(
                                            color:
                                                _fxDivider.withValues(alpha: 0.45),
                                          ),
                                    boxShadow: active
                                        ? [
                                            BoxShadow(
                                              color: const Color(0xFF1D41F9)
                                                  .withValues(alpha: 0.45),
                                              blurRadius: 16,
                                              offset: const Offset(0, 6),
                                            ),
                                          ]
                                        : null,
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Icon(
                                        getCategoryIcon(cat.icon, cat.name),
                                        size: 16,
                                        color: active
                                            ? Colors.white
                                            : const Color(0xFF57A4F2),
                                      ),
                                      const SizedBox(width: 8),
                                      Text(
                                        cat.name,
                                        style: TextStyle(
                                          fontSize: 13,
                                          fontWeight: active
                                              ? FontWeight.w600
                                              : FontWeight.w500,
                                          color: active
                                              ? Colors.white
                                              : _fxTextPrimary,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            );
                          }),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),

                    // Exact Date & Payment Mode
                    Row(
                      children: [
                        Expanded(
                          child: InkWell(
                            onTap: () async {
                              final picked = await pickAurumDate(ctx, date);
                              if (picked != null) {
                                setState(() {
                                  date = picked;
                                  modalWeekAnchor = picked;
                                });
                              }
                            },
                            child: InputDecorator(
                              decoration: _fxInputDecoration(
                                label: 'Exact Date',
                                suffix: const Icon(
                                  Icons.calendar_today_rounded,
                                  size: 16,
                                  color: _fxTextSecondary,
                                ),
                              ),
                              child: Text(
                                date,
                                style: const TextStyle(
                                  fontSize: 13,
                                  color: _fxTextPrimary,
                                ),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: DropdownButtonFormField<String>(
                            value: paymentMethod,
                            dropdownColor: _fxSurface,
                            style: const TextStyle(
                                color: _fxTextPrimary, fontSize: 13),
                            decoration: _fxInputDecoration(label: 'Payment Mode'),
                            items: const [
                              DropdownMenuItem(value: 'UPI', child: Text('UPI')),
                              DropdownMenuItem(
                                  value: 'CASH', child: Text('Cash')),
                              DropdownMenuItem(
                                  value: 'CARD', child: Text('Card')),
                              DropdownMenuItem(
                                  value: 'BANK', child: Text('Bank')),
                            ],
                            onChanged: (v) {
                              if (v != null) setState(() => paymentMethod = v);
                            },
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),

                    TextField(
                      controller: noteCtrl,
                      style: const TextStyle(color: _fxTextPrimary, fontSize: 14),
                      decoration: _fxInputDecoration(
                        label: 'Note (optional)',
                        hint: 'Where or with whom...',
                      ),
                    ),
                    if (isVehicleCat) ...[
                      const SizedBox(height: 12),
                      TextField(
                        controller: odoCtrl,
                        keyboardType: TextInputType.number,
                        style: const TextStyle(
                            color: _fxTextPrimary, fontSize: 14),
                        decoration: _fxInputDecoration(
                          label: 'Odometer Reading (km, optional)',
                          hint: 'e.g. 14520',
                        ),
                      ),
                    ],
                    const SizedBox(height: 12),

                    if (existing != null)
                      if (existing.deductedFromBalance)
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: _fxSurface,
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(
                                color: _fxFocusBlue.withValues(alpha: 0.45)),
                          ),
                          child: const Text(
                            'Bank balance is synced with this expense — changing the amount adjusts your balance by the difference.',
                            style: TextStyle(
                                fontSize: 11, color: Color(0xFFA0CCF8)),
                          ),
                        )
                      else
                        const SizedBox.shrink()
                    else ...[
                      CheckboxListTile(
                        value: deductFromBalance,
                        activeColor: _fxBrandBlue,
                        onChanged: (v) =>
                            setState(() => deductFromBalance = v ?? true),
                        contentPadding: EdgeInsets.zero,
                        controlAffinity: ListTileControlAffinity.leading,
                        title: const Text(
                          'Deduct from Current Bank Balance automatically',
                          style: TextStyle(fontSize: 12, color: _fxTextPrimary),
                        ),
                      ),
                      if (onCreateSplitDebt != null) ...[
                        CheckboxListTile(
                          value: splitEnabled,
                          activeColor: _fxBrandBlue,
                          onChanged: (v) {
                            final next = v ?? false;
                            setState(() {
                              splitEnabled = next;
                              final amt =
                                  double.tryParse(amountCtrl.text.trim()) ?? 0;
                              if (next &&
                                  splitAmtCtrl.text.trim().isEmpty &&
                                  amt > 0) {
                                splitAmtCtrl.text = (amt / 2).toStringAsFixed(0);
                              }
                            });
                          },
                          contentPadding: EdgeInsets.zero,
                          controlAffinity: ListTileControlAffinity.leading,
                          title: const Text(
                            'Split / Paid for someone (auto-log as LENT in Debt & Home)',
                            style:
                                TextStyle(fontSize: 12, color: _fxTextPrimary),
                          ),
                        ),
                        if (splitEnabled) ...[
                          Row(
                            children: [
                              Expanded(
                                child: TextField(
                                  controller: splitPersonCtrl,
                                  style: const TextStyle(
                                      color: _fxTextPrimary, fontSize: 13),
                                  decoration: _fxInputDecoration(
                                    label: 'Person Name',
                                    hint: 'Friend',
                                  ),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: TextField(
                                  controller: splitAmtCtrl,
                                  keyboardType:
                                      const TextInputType.numberWithOptions(
                                          decimal: true),
                                  style: const TextStyle(
                                      color: _fxTextPrimary, fontSize: 13),
                                  decoration: _fxInputDecoration(
                                    label: 'Recoverable ($currencySymbol)',
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                        ],
                      ],
                    ],
                    const SizedBox(height: 16),

                    // Full-width gradient CTA button (Figma 02-06 ADD EXPENSE)
                    Container(
                      height: 50,
                      decoration: BoxDecoration(
                        gradient: _fxBrandGradient,
                        borderRadius: BorderRadius.circular(14),
                        boxShadow: [
                          BoxShadow(
                            color:
                                const Color(0xFF1D41F9).withValues(alpha: 0.48),
                            blurRadius: 18,
                            offset: const Offset(0, 8),
                          ),
                        ],
                      ),
                      child: ElevatedButton(
                        onPressed: saving
                            ? null
                            : () async {
                                final amt =
                                    double.tryParse(amountCtrl.text.trim());
                                if (titleCtrl.text.trim().isEmpty ||
                                    amt == null ||
                                    amt <= 0) {
                                  return;
                                }
                                setState(() => saving = true);
                                final finalNote = isVehicleCat
                                    ? mergeOdometerNote(
                                        noteCtrl.text, odoCtrl.text)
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
                                final ok = existing != null &&
                                        onUpdateExpense != null
                                    ? await onUpdateExpense(
                                        existing.id, payload)
                                    : await onAddExpense(payload);
                                if (ok &&
                                    existing == null &&
                                    splitEnabled &&
                                    onCreateSplitDebt != null) {
                                  final splitAmt = double.tryParse(
                                          splitAmtCtrl.text.trim()) ??
                                      0;
                                  if (splitPersonCtrl.text.trim().isNotEmpty &&
                                      splitAmt > 0) {
                                    await onCreateSplitDebt({
                                      'personOrEntity':
                                          splitPersonCtrl.text.trim(),
                                      'direction': 'LENT',
                                      'totalAmount': splitAmt,
                                      'paidAmount': 0,
                                      'dueDate': date,
                                      'note':
                                          'Split from expense: ${titleCtrl.text.trim()}',
                                    });
                                  }
                                }
                                if (ok && ctx.mounted) Navigator.of(ctx).pop();
                                if (ctx.mounted) setState(() => saving = false);
                              },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: Colors.transparent,
                          shadowColor: Colors.transparent,
                          foregroundColor: Colors.white,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14),
                          ),
                        ),
                        child: Text(
                          saving
                              ? 'SAVING...'
                              : existing != null
                                  ? 'UPDATE EXPENSE'
                                  : 'ADD EXPENSE',
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                            letterSpacing: 0.6,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              );
            },
          ),
        );
      },
    );
  }

  @override
  State<ExpensesSection> createState() => _ExpensesSectionState();
}

class _ExpensesSectionState extends State<ExpensesSection> {
  String _filterCat = 'ALL';
  bool _todayOnly = false;
  String? _selectedDayKey;
  late String _weekAnchorKey;
  String _subTab = 'spends'; // 'spends' | 'categories'
  String _search = '';
  String _quickSortMode = 'most_used';
  Map<String, List<UsageBucket>> _cachedByMonth = {};

  @override
  void initState() {
    super.initState();
    _weekAnchorKey = _defaultAnchorDateKey(widget.activeMonth);
    _syncUsageCache();
  }

  @override
  void didUpdateWidget(covariant ExpensesSection oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.activeMonth != widget.activeMonth) {
      _weekAnchorKey = _defaultAnchorDateKey(widget.activeMonth);
      _selectedDayKey = null;
    }
    if (oldWidget.expenses != widget.expenses ||
        oldWidget.activeMonth != widget.activeMonth ||
        oldWidget.userId != widget.userId) {
      _syncUsageCache();
    }
  }

  List<UsageBucket> get _currentMonthBuckets => summarizeEntriesToBuckets(
        widget.expenses
            .map((e) => UsageEntryInput(
                  title: e.title,
                  category: e.category,
                  amount: e.amount,
                  paymentMethod: e.paymentMethod,
                  lastDate: e.date,
                ))
            .toList(),
        'Other',
      );

  Future<void> _syncUsageCache() async {
    final next = await persistMonthlyUsageBuckets(
      _expenseUsagePrefix,
      widget.userId,
      widget.activeMonth,
      _currentMonthBuckets,
      'Other',
    );
    if (mounted) {
      setState(() => _cachedByMonth = next);
    }
  }

  List<UsageBucket> get _mergedUsageBuckets => mergeAndRankUsageBuckets(
        activeMonth: widget.activeMonth,
        cachedByMonth: _cachedByMonth,
        currentMonthBuckets: _currentMonthBuckets,
        fallbackCategory: 'Other',
        sortMode: _quickSortMode,
      );

  List<Map<String, dynamic>> _buildQuickPresets(
    List<UsageBucket> merged,
    List<CategoryItem> expCats,
    Map<String, String> iconByCat,
  ) {
    final learned = merged
        .take(6)
        .map((b) => <String, dynamic>{
              'title': b.title,
              'category': b.category,
              'amount': b.amount,
              'icon': iconByCat[b.category],
              'paymentMethod': b.paymentMethod,
              'count': b.count,
              'lastDate': b.lastDate,
              'isLearned': true,
            })
        .toList();
    if (learned.length >= 6) return learned;

    final categoryFallbacks = expCats
        .where((c) => c.quickAmount > 0)
        .map((c) => <String, dynamic>{
              'title': c.name,
              'category': c.name,
              'amount': c.quickAmount,
              'icon': c.icon,
              'paymentMethod': 'UPI',
              'isLearned': false,
            })
        .toList();

    final seen = learned
        .map((e) => makeUsageBucketKey(
              e['title'] as String,
              e['category'] as String,
              e['amount'] as double,
            ))
        .toSet();
    final result = [...learned];
    final targetCount = learned.isNotEmpty ? 6 : categoryFallbacks.length;

    for (final fallback in categoryFallbacks) {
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
      subtitle:
          'Paste bank/UPI SMS alerts or CSV lines (Date,Title,Amount) to batch-log expenses.',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          final selected =
              drafts.where((d) => d.selected && d.amount > 0).toList();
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
                    foregroundColor: _fxFocusBlue,
                    side: const BorderSide(color: _fxFocusBlue),
                  ),
                ),
              ),
              if (drafts.isNotEmpty) ...[
                CheckboxListTile(
                  value: deductBalance,
                  onChanged: (v) =>
                      setModalState(() => deductBalance = v ?? true),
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
                            activeColor: _fxBrandBlue,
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
                                Text(
                                    '${d.category} · ${d.date} · ${d.paymentMethod}',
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
                              color: Color(0xFF57A4F2),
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
                  backgroundColor: _fxBrandBlue,
                  foregroundColor: Colors.white,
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

  Future<void> _quickLog(Map<String, dynamic> preset) async {
    final parts = widget.activeMonth.split('-');
    final yr = int.tryParse(parts[0]) ?? DateTime.now().year;
    final mo = int.tryParse(parts[1]) ?? DateTime.now().month;
    final maxDays = DateTime(yr, mo + 1, 0).day;
    final day = DateTime.now().day.clamp(1, maxDays);
    final today = '${widget.activeMonth}-${day.toString().padLeft(2, '0')}';
    await widget.onAddExpense({
      'title': preset['title'],
      'category': preset['category'],
      'amount': preset['amount'],
      'date': today,
      'paymentMethod': preset['paymentMethod'] ?? 'UPI',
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
    final iconByCat = {for (final c in expCats) c.name: c.icon};
    final mergedBuckets = _mergedUsageBuckets;
    final hasLearnedPresets = mergedBuckets.isNotEmpty;
    final quickPresets = _buildQuickPresets(mergedBuckets, expCats, iconByCat);

    final todayKey = currentDateIso();
    final expenseDates = widget.expenses.map((e) => e.date).toSet();
    final todayEntries =
        widget.expenses.where((e) => e.date == todayKey).toList();
    final todayTotal = todayEntries.fold<double>(0, (s, e) => s + e.amount);
    final monthTotal =
        widget.expenses.fold<double>(0, (s, e) => s + e.amount);

    final dateScopedEntries = widget.expenses.where((e) {
      if (_todayOnly && e.date != todayKey) return false;
      if (!_todayOnly && _selectedDayKey != null && e.date != _selectedDayKey) {
        return false;
      }
      return true;
    }).toList();

    final filtered = dateScopedEntries.where((e) {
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

    // Category breakdown for the Categories tab semi-circular gauge
    final catTotals = <String, double>{};
    var catGrandTotal = 0.0;
    for (final e in dateScopedEntries) {
      catTotals[e.category] = (catTotals[e.category] ?? 0) + e.amount;
      catGrandTotal += e.amount;
    }
    final sortedCatEntries = catTotals.entries.toList()
      ..sort((a, b) => b.value.compareTo(a.value));
    final categorySlices = <_CatSlice>[];
    for (var i = 0; i < sortedCatEntries.length; i++) {
      final entry = sortedCatEntries[i];
      categorySlices.add(_CatSlice(
        category: entry.key,
        amount: entry.value,
        percent: catGrandTotal > 0 ? (entry.value / catGrandTotal) * 100 : 0,
        color: _fxChartPalette[i % _fxChartPalette.length],
      ));
    }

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

    final heroDisplayAmount =
        (_todayOnly || _selectedDayKey != null) ? filteredTotal : monthTotal;

    return Container(
      decoration: BoxDecoration(
        color: _fxCanvas,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: _fxDivider.withValues(alpha: 0.45)),
      ),
      padding: const EdgeInsets.fromLTRB(14, 16, 14, 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Top Header Row
          Row(
            children: [
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Total Expenses',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                        color: _fxTextPrimary,
                      ),
                    ),
                    SizedBox(height: 2),
                    Text(
                      'Daily spend, weekly calendar & category insights',
                      style: TextStyle(fontSize: 11, color: _fxTextSecondary),
                    ),
                  ],
                ),
              ),
              IconButton(
                onPressed: () => _openImportModal(expCats),
                tooltip: 'Import SMS / CSV',
                icon: const Icon(Icons.upload_file_rounded,
                    color: Color(0xFF57A4F2), size: 21),
              ),
              IconButton(
                onPressed: _openManageCategories,
                tooltip: 'Manage Categories',
                icon: const Icon(Icons.tune_rounded,
                    color: Color(0xFF57A4F2), size: 21),
              ),
              Container(
                decoration: BoxDecoration(
                  gradient: _fxBrandGradient,
                  borderRadius: BorderRadius.circular(12),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF1D41F9).withValues(alpha: 0.4),
                      blurRadius: 12,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: ElevatedButton.icon(
                  onPressed: () => ExpensesSection.openExpenseModal(
                    context: context,
                    expenseCategories: expCats,
                    currencySymbol: sym,
                    activeMonth: widget.activeMonth,
                    usageBuckets: mergedBuckets,
                    onAddExpense: widget.onAddExpense,
                    onCreateSplitDebt: widget.onCreateSplitDebt,
                    onOpenManageCategories: _openManageCategories,
                  ),
                  icon: const Icon(Icons.add_rounded, size: 16),
                  label: const Text(
                    'Add',
                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.transparent,
                    shadowColor: Colors.transparent,
                    foregroundColor: Colors.white,
                    padding:
                        const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),

          // Figma 02-02 Week Calendar Card
          _WeekCalendarCard(
            weekAnchorKey: _weekAnchorKey,
            selectedDateKey: _todayOnly ? todayKey : _selectedDayKey,
            activeMonth: widget.activeMonth,
            expenseDateSet: expenseDates,
            onShiftWeek: (delta) => setState(() {
              final cur = _parseDateKey(_weekAnchorKey);
              _weekAnchorKey = _toDateKey(
                DateTime(cur.year, cur.month, cur.day + delta * 7),
              );
            }),
            onSelectDate: (dayKey) => setState(() {
              _todayOnly = false;
              _weekAnchorKey = dayKey;
              _selectedDayKey = _selectedDayKey == dayKey ? null : dayKey;
            }),
          ),
          const SizedBox(height: 22),

          // Figma 02-02 Circular Budget / Spend Progress Ring
          _BudgetRingHero(
            spentAmount: heroDisplayAmount,
            budgetAmount: widget.monthlyBudget,
            currencySymbol: sym,
            fallbackLabel: _todayOnly
                ? "Today's total spend"
                : _selectedDayKey != null
                    ? 'Spent on ${_formatReadableDate(_selectedDayKey!)}'
                    : 'Total spend this month',
          ),
          const SizedBox(height: 18),

          // Today's Expense Value Card (preserves Today's Expense + Show Today / Today Only)
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            decoration: BoxDecoration(
              color: _fxSurface,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: _fxDivider.withValues(alpha: 0.45)),
            ),
            child: Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    color: _fxDivider.withValues(alpha: 0.65),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(Icons.calendar_today_rounded,
                      size: 18, color: Color(0xFF57A4F2)),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(
                        spacing: 6,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          const Text(
                            "TODAY'S EXPENSE",
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.5,
                              color: _fxTextSecondary,
                            ),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 7, vertical: 2),
                            decoration: BoxDecoration(
                              color: _fxSurfaceAlt,
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              todayKey,
                              style: const TextStyle(
                                fontSize: 10,
                                color: _fxTextMuted,
                                fontFeatures: [FontFeature.tabularFigures()],
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Wrap(
                        spacing: 8,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          Text(
                            formatMoney(todayTotal, sym),
                            style: const TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.w800,
                              color: _fxTextPrimary,
                              fontFeatures: [FontFeature.tabularFigures()],
                            ),
                          ),
                          Text(
                            '${todayEntries.length} ${todayEntries.length == 1 ? 'entry' : 'entries'} today',
                            style: const TextStyle(
                              fontSize: 11,
                              color: _fxTextMuted,
                              fontFeatures: [FontFeature.tabularFigures()],
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                OutlinedButton.icon(
                  onPressed: () => setState(() {
                    _selectedDayKey = null;
                    _todayOnly = !_todayOnly;
                  }),
                  icon: const Icon(Icons.calendar_today_rounded, size: 13),
                  label: Text(
                    _todayOnly ? 'Today Only' : 'Show Today',
                    style: const TextStyle(
                        fontSize: 11, fontWeight: FontWeight.w700),
                  ),
                  style: OutlinedButton.styleFrom(
                    backgroundColor: _todayOnly ? _fxBrandBlue : _fxSurfaceAlt,
                    foregroundColor: Colors.white,
                    side: BorderSide(
                      color: _todayOnly ? _fxBrandBlue : _fxDivider,
                    ),
                    padding:
                        const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12)),
                  ),
                ),
              ],
            ),
          ),

          if (quickPresets.isNotEmpty || vehicleEntries.isNotEmpty) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: _fxSurface,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: _fxDivider.withValues(alpha: 0.45)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (quickPresets.isNotEmpty) ...[
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          '1-TAP QUICK LOG',
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w700,
                            color: _fxTextSecondary,
                          ),
                        ),
                        if (hasLearnedPresets)
                          Container(
                            padding: const EdgeInsets.all(2),
                            decoration: BoxDecoration(
                              color: _fxSurfaceAlt,
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                _SortModePill(
                                  label: 'Most Used',
                                  active: _quickSortMode == 'most_used',
                                  onTap: () => setState(
                                      () => _quickSortMode = 'most_used'),
                                ),
                                _SortModePill(
                                  label: 'Recent',
                                  active: _quickSortMode == 'recent',
                                  onTap: () =>
                                      setState(() => _quickSortMode = 'recent'),
                                ),
                              ],
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: quickPresets.map((p) {
                        final cat = p['category'] as String;
                        final title = p['title'] as String;
                        final amt = p['amount'] as double;
                        final count = (p['count'] as int?) ?? 0;
                        final isLearned = p['isLearned'] == true;
                        return ActionChip(
                          avatar: Icon(
                              getCategoryIcon(p['icon'] as String?, cat),
                              size: 14,
                              color: const Color(0xFF57A4F2)),
                          label: Text(
                            isLearned && count > 0
                                ? '$title +${formatMoney(amt, sym)} ($count×)'
                                : '$title +${formatMoney(amt, sym)}',
                            style: const TextStyle(
                                fontSize: 12, color: _fxTextPrimary),
                          ),
                          backgroundColor: _fxSurfaceAlt,
                          side: const BorderSide(color: _fxDivider),
                          onPressed: () => _quickLog(p),
                        );
                      }).toList(),
                    ),
                  ],
                  if (vehicleEntries.isNotEmpty) ...[
                    if (quickPresets.isNotEmpty) const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: _fxSurfaceAlt,
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Row(
                            children: [
                              Icon(Icons.pedal_bike_rounded,
                                  size: 14, color: Color(0xFF57A4F2)),
                              SizedBox(width: 6),
                              Text('Bike & Fuel Pulse',
                                  style: TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w700,
                                      color: _fxTextPrimary)),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Wrap(
                            spacing: 12,
                            runSpacing: 4,
                            children: [
                              Text('Fuel: ${formatMoney(fuelSpend, sym)}',
                                  style: const TextStyle(
                                      fontSize: 11, color: _fxTextSecondary)),
                              Text('Bike: ${formatMoney(bikeSpend, sym)}',
                                  style: const TextStyle(
                                      fontSize: 11, color: _fxTextSecondary)),
                              if (latestOdo != null)
                                Text('ODO: ${latestOdo.round()} km',
                                    style: const TextStyle(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w700,
                                        color: Color(0xFF57A4F2))),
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
          ],
          const SizedBox(height: 16),

          // Figma 02-02 / 02-03 Elevated Panel with Spends | Categories Tabs
          Container(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 20),
            decoration: BoxDecoration(
              color: _fxSurface,
              borderRadius: BorderRadius.circular(24),
              border: Border.all(color: _fxDivider.withValues(alpha: 0.4)),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF1B2025).withValues(alpha: 0.65),
                  blurRadius: 24,
                  offset: const Offset(0, 8),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Spends | Categories Tab Bar
                Container(
                  decoration: BoxDecoration(
                    border: Border(
                      bottom: BorderSide(
                          color: _fxDivider.withValues(alpha: 0.68), width: 1),
                    ),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: InkWell(
                          onTap: () => setState(() => _subTab = 'spends'),
                          child: Container(
                            padding: const EdgeInsets.only(bottom: 14),
                            decoration: BoxDecoration(
                              border: _subTab == 'spends'
                                  ? const Border(
                                      bottom: BorderSide(
                                          color: _fxTabBlue, width: 4),
                                    )
                                  : null,
                            ),
                            child: Text(
                              'Spends',
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w600,
                                color: _subTab == 'spends'
                                    ? _fxTextPrimary
                                    : _fxTextSecondary,
                              ),
                            ),
                          ),
                        ),
                      ),
                      Expanded(
                        child: InkWell(
                          onTap: () => setState(() => _subTab = 'categories'),
                          child: Container(
                            padding: const EdgeInsets.only(bottom: 14),
                            decoration: BoxDecoration(
                              border: _subTab == 'categories'
                                  ? const Border(
                                      bottom: BorderSide(
                                          color: _fxTabBlue, width: 4),
                                    )
                                  : null,
                            ),
                            child: Text(
                              'Categories',
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w600,
                                color: _subTab == 'categories'
                                    ? _fxTextPrimary
                                    : _fxTextSecondary,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),

                if (_subTab == 'categories') ...[
                  const SizedBox(height: 18),
                  _CategoryGaugeCard(
                    slices: categorySlices,
                    currencySymbol: sym,
                    activeCategory: _filterCat,
                    onSelectCategory: (cat) => setState(() {
                      _filterCat = _filterCat == cat ? 'ALL' : cat;
                    }),
                  ),
                ],

                const SizedBox(height: 16),

                // Category Filter Pills
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      if (_selectedDayKey != null && !_todayOnly)
                        Padding(
                          padding: const EdgeInsets.only(right: 6),
                          child: ActionChip(
                            label: const Text('All Month',
                                style: TextStyle(
                                    fontSize: 11, color: Colors.white)),
                            backgroundColor: _fxSurfaceAlt,
                            side: const BorderSide(color: _fxFocusBlue),
                            onPressed: () =>
                                setState(() => _selectedDayKey = null),
                          ),
                        ),
                      Padding(
                        padding: const EdgeInsets.only(right: 6),
                        child: ChoiceChip(
                          label: const Text('All'),
                          selected: _filterCat == 'ALL',
                          selectedColor: _fxBrandBlue,
                          backgroundColor: _fxSurfaceAlt,
                          side: BorderSide(
                            color:
                                _filterCat == 'ALL' ? _fxBrandBlue : _fxDivider,
                          ),
                          labelStyle: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: _filterCat == 'ALL'
                                ? Colors.white
                                : _fxTextSecondary,
                          ),
                          onSelected: (_) =>
                              setState(() => _filterCat = 'ALL'),
                        ),
                      ),
                      ...expCats.map((cat) => Padding(
                            padding: const EdgeInsets.only(right: 6),
                            child: ChoiceChip(
                              label: Text(cat.name),
                              selected: _filterCat == cat.name,
                              selectedColor: _fxBrandBlue,
                              backgroundColor: _fxSurfaceAlt,
                              side: BorderSide(
                                color: _filterCat == cat.name
                                    ? _fxBrandBlue
                                    : _fxDivider,
                              ),
                              labelStyle: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: _filterCat == cat.name
                                    ? Colors.white
                                    : _fxTextSecondary,
                              ),
                              onSelected: (_) =>
                                  setState(() => _filterCat = cat.name),
                            ),
                          )),
                    ],
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  onChanged: (v) => setState(() => _search = v),
                  style: const TextStyle(color: _fxTextPrimary, fontSize: 13),
                  decoration: _fxInputDecoration(
                    label: '',
                    hint: 'Search expenses...',
                    prefixIcon: const Icon(Icons.search_rounded,
                        size: 18, color: _fxTextMuted),
                  ),
                ),
                const SizedBox(height: 14),

                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Showing ${filtered.length} entries',
                      style: const TextStyle(
                          fontSize: 12, color: _fxTextSecondary),
                    ),
                    Text(
                      'Total: ${formatMoney(filteredTotal, sym)}',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF57A4F2),
                        fontFeatures: [FontFeature.tabularFigures()],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),

                if (filtered.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 24),
                    child: Text(
                      'No expenses found for this filter.',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 12, color: _fxTextMuted),
                    ),
                  )
                else
                  ...filtered.map((item) {
                    return Container(
                      padding: const EdgeInsets.symmetric(vertical: 10),
                      decoration: BoxDecoration(
                        border: Border(
                          bottom: BorderSide(
                              color: _fxDivider.withValues(alpha: 0.35)),
                        ),
                      ),
                      child: Row(
                        children: [
                          Container(
                            width: 44,
                            height: 44,
                            decoration: BoxDecoration(
                              color: _fxDivider,
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Icon(
                              getCategoryIcon(
                                  iconByCat[item.category], item.category),
                              size: 20,
                              color: _fxTextPrimary,
                            ),
                          ),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  item.title,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w600,
                                    color: _fxTextPrimary,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  '${_formatReadableDate(item.date)} · ${item.category}${item.note.isNotEmpty ? ' · ${item.note}' : ''}',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                      fontSize: 12, color: _fxTextSecondary),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Text(
                                '- ${formatMoney(item.amount, sym)}',
                                style: const TextStyle(
                                  fontSize: 15,
                                  fontWeight: FontWeight.w600,
                                  color: _fxTextPrimary,
                                  fontFeatures: [FontFeature.tabularFigures()],
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                '${_formatPaymentLabel(item.paymentMethod)}${item.deductedFromBalance ? ' · Synced' : ''}',
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: _fxTextSecondary,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(width: 6),
                          Column(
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
                                      size: 16, color: _fxTextSecondary),
                                ),
                              ),
                              InkWell(
                                onTap: () => widget.onDeleteExpense(item.id),
                                child: const Padding(
                                  padding: EdgeInsets.all(4),
                                  child: Icon(Icons.delete_outline_rounded,
                                      size: 16, color: _fxDangerRed),
                                ),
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
      ),
    );
  }
}

class _WeekCalendarCard extends StatelessWidget {
  final String weekAnchorKey;
  final String? selectedDateKey;
  final String activeMonth;
  final Set<String> expenseDateSet;
  final ValueChanged<int> onShiftWeek;
  final ValueChanged<String> onSelectDate;
  final bool compact;

  const _WeekCalendarCard({
    required this.weekAnchorKey,
    required this.selectedDateKey,
    required this.activeMonth,
    required this.expenseDateSet,
    required this.onShiftWeek,
    required this.onSelectDate,
    this.compact = false,
  });

  @override
  Widget build(BuildContext context) {
    final anchor = _parseDateKey(weekAnchorKey);
    final monday = _mondayOfWeek(anchor);
    final headerDate =
        selectedDateKey != null ? _parseDateKey(selectedDateKey!) : anchor;
    final days = List.generate(7, (i) {
      final d = DateTime(monday.year, monday.month, monday.day + i);
      final key = _toDateKey(d);
      return (
        date: d,
        key: key,
        inMonth: key.startsWith(activeMonth),
      );
    });

    return Container(
      padding: EdgeInsets.all(compact ? 12 : 16),
      decoration: BoxDecoration(
        color: _fxSurface,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: _fxDivider.withValues(alpha: 0.4)),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF1B2025).withValues(alpha: 0.8),
            blurRadius: 28,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              InkWell(
                onTap: () => onShiftWeek(-1),
                borderRadius: BorderRadius.circular(10),
                child: Container(
                  padding: const EdgeInsets.all(5),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: _fxTextMuted.withValues(alpha: 0.65),
                      width: 0.6,
                    ),
                  ),
                  child: const Icon(Icons.chevron_left_rounded,
                      size: 20, color: _fxTextPrimary),
                ),
              ),
              Text(
                _formatMonthYear(headerDate),
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: _fxTextPrimary,
                ),
              ),
              InkWell(
                onTap: () => onShiftWeek(1),
                borderRadius: BorderRadius.circular(10),
                child: Container(
                  padding: const EdgeInsets.all(5),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: _fxTextMuted.withValues(alpha: 0.65),
                      width: 0.6,
                    ),
                  ),
                  child: const Icon(Icons.chevron_right_rounded,
                      size: 20, color: _fxTextPrimary),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: _weekdayLabels
                .map((w) => Expanded(
                      child: Text(
                        w,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: _fxTextPrimary,
                        ),
                      ),
                    ))
                .toList(),
          ),
          const SizedBox(height: 8),
          Row(
            children: days.map((day) {
              final selected = selectedDateKey == day.key;
              final hasExpense = expenseDateSet.contains(day.key);
              return Expanded(
                child: GestureDetector(
                  onTap: () => onSelectDate(day.key),
                  child: Container(
                    height: 38,
                    margin: const EdgeInsets.symmetric(horizontal: 2),
                    decoration: BoxDecoration(
                      color: selected ? _fxBrandBlue : Colors.transparent,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          '${day.date.day}',
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight:
                                selected ? FontWeight.w600 : FontWeight.w400,
                            color: selected
                                ? Colors.white
                                : day.inMonth
                                    ? _fxTextPrimary
                                    : _fxTextMuted,
                            fontFeatures: const [FontFeature.tabularFigures()],
                          ),
                        ),
                        if (hasExpense)
                          Container(
                            margin: const EdgeInsets.only(top: 2),
                            width: 4,
                            height: 4,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: selected
                                  ? Colors.white
                                  : const Color(0xFF57A4F2),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }
}

class _BudgetRingHero extends StatelessWidget {
  final double spentAmount;
  final double budgetAmount;
  final String currencySymbol;
  final String fallbackLabel;

  const _BudgetRingHero({
    required this.spentAmount,
    required this.budgetAmount,
    required this.currencySymbol,
    required this.fallbackLabel,
  });

  @override
  Widget build(BuildContext context) {
    final hasBudget = budgetAmount > 0;
    final denominator =
        hasBudget ? budgetAmount : (spentAmount > 0 ? spentAmount : 1.0);
    final pct = ((spentAmount / denominator) * 100).round();
    final fraction = (spentAmount / denominator).clamp(0.0, 1.0);

    return Column(
      children: [
        SizedBox(
          width: 162,
          height: 162,
          child: CustomPaint(
            painter: _BudgetRingPainter(fraction: fraction),
            child: Center(
              child: Container(
                width: 118,
                height: 118,
                padding: const EdgeInsets.symmetric(horizontal: 8),
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: _fxBrandGradient,
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF1D41F9).withValues(alpha: 0.42),
                      blurRadius: 22,
                      offset: const Offset(0, 8),
                    ),
                  ],
                ),
                child: Center(
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(
                      formatMoney(spentAmount, currencySymbol),
                      style: const TextStyle(
                        fontSize: 23,
                        fontWeight: FontWeight.w500,
                        color: Colors.white,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 14),
        SizedBox(
          width: 210,
          child: Text(
            hasBudget
                ? 'You have spent $pct% of your budget'
                : fallbackLabel,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontSize: 14,
              fontWeight: FontWeight.w600,
              color: _fxTextPrimary,
              height: 1.4,
            ),
          ),
        ),
      ],
    );
  }
}

class _BudgetRingPainter extends CustomPainter {
  final double fraction;

  const _BudgetRingPainter({required this.fraction});

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = size.width / 2 - 8;

    final trackPaint = Paint()
      ..color = _fxDivider.withValues(alpha: 0.65)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 11
      ..strokeCap = StrokeCap.round;
    canvas.drawCircle(center, radius, trackPaint);

    if (fraction > 0) {
      final arcPaint = Paint()
        ..shader = const SweepGradient(
          startAngle: -math.pi / 2,
          endAngle: 1.5 * math.pi,
          colors: [Color(0xFF57A4F2), _fxBrandBlue],
        ).createShader(Rect.fromCircle(center: center, radius: radius))
        ..style = PaintingStyle.stroke
        ..strokeWidth = 11
        ..strokeCap = StrokeCap.round;

      canvas.drawArc(
        Rect.fromCircle(center: center, radius: radius),
        -math.pi / 2,
        2 * math.pi * fraction,
        false,
        arcPaint,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _BudgetRingPainter oldDelegate) =>
      oldDelegate.fraction != fraction;
}

class _CatSlice {
  final String category;
  final double amount;
  final double percent;
  final Color color;

  const _CatSlice({
    required this.category,
    required this.amount,
    required this.percent,
    required this.color,
  });
}

class _CategoryGaugeCard extends StatelessWidget {
  final List<_CatSlice> slices;
  final String currencySymbol;
  final String activeCategory;
  final ValueChanged<String> onSelectCategory;

  const _CategoryGaugeCard({
    required this.slices,
    required this.currencySymbol,
    required this.activeCategory,
    required this.onSelectCategory,
  });

  @override
  Widget build(BuildContext context) {
    if (slices.isEmpty) {
      return Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: _fxCanvas,
          borderRadius: BorderRadius.circular(20),
        ),
        child: const Text(
          'Log expenses to view category breakdown.',
          textAlign: TextAlign.center,
          style: TextStyle(fontSize: 12, color: _fxTextMuted),
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 18),
      decoration: BoxDecoration(
        color: _fxCanvas,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: _fxDivider.withValues(alpha: 0.4)),
      ),
      child: Column(
        children: [
          SizedBox(
            width: 240,
            height: 136,
            child: CustomPaint(
              painter: _SemiGaugePainter(
                slices: slices,
                activeCategory: activeCategory,
              ),
            ),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 16,
            runSpacing: 10,
            alignment: WrapAlignment.center,
            children: slices.map((s) {
              final active = activeCategory == s.category;
              return InkWell(
                onTap: () => onSelectCategory(s.category),
                borderRadius: BorderRadius.circular(999),
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(
                    color: active ? _fxSurface : Colors.transparent,
                    borderRadius: BorderRadius.circular(999),
                    border: active ? Border.all(color: _fxFocusBlue) : null,
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: 14,
                        height: 14,
                        decoration: BoxDecoration(
                          color: s.color,
                          shape: BoxShape.circle,
                        ),
                      ),
                      const SizedBox(width: 7),
                      Text(
                        s.category,
                        style: const TextStyle(
                          fontSize: 13,
                          color: _fxTextPrimary,
                        ),
                      ),
                      const SizedBox(width: 5),
                      Text(
                        formatMoney(s.amount, currencySymbol),
                        style: const TextStyle(
                          fontSize: 11,
                          color: _fxTextSecondary,
                          fontFeatures: [FontFeature.tabularFigures()],
                        ),
                      ),
                    ],
                  ),
                ),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }
}

class _SemiGaugePainter extends CustomPainter {
  final List<_CatSlice> slices;
  final String activeCategory;

  const _SemiGaugePainter({
    required this.slices,
    required this.activeCategory,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height - 14);
    final radius = size.width * 0.39;
    final totalGap = slices.length > 1 ? 0.05 * (slices.length - 1) : 0.0;
    final usableSweep = math.max(0.4, math.pi - totalGap);
    var cursor = math.pi;

    for (final s in slices) {
      final sweep = math.max(0.06, (s.percent / 100) * usableSweep);
      final isSelected = activeCategory == s.category;
      final paint = Paint()
        ..color = s.color
        ..style = PaintingStyle.stroke
        ..strokeWidth = isSelected ? 26 : 22
        ..strokeCap = StrokeCap.round;

      canvas.drawArc(
        Rect.fromCircle(center: center, radius: radius),
        cursor,
        sweep,
        false,
        paint,
      );

      if (s.percent >= 7) {
        final mid = cursor + sweep / 2;
        final labelRadius = radius - 30;
        final pos = Offset(
          center.dx + labelRadius * math.cos(mid),
          center.dy + labelRadius * math.sin(mid),
        );
        final tp = TextPainter(
          text: TextSpan(
            text: '${s.percent.round()}%',
            style: const TextStyle(
              color: _fxTextSecondary,
              fontSize: 12,
              fontWeight: FontWeight.w600,
            ),
          ),
          textDirection: ui.TextDirection.ltr,
        )..layout();
        tp.paint(canvas, pos - Offset(tp.width / 2, tp.height / 2));
      }

      cursor += sweep + 0.05;
    }

    // Center dot from Figma 02-03
    canvas.drawCircle(
      center - const Offset(0, 8),
      8,
      Paint()..color = const Color(0xFF6B7580),
    );
    canvas.drawCircle(
      center - const Offset(0, 8),
      8,
      Paint()
        ..color = _fxTextMuted
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2,
    );
  }

  @override
  bool shouldRepaint(covariant _SemiGaugePainter oldDelegate) =>
      oldDelegate.slices != slices ||
      oldDelegate.activeCategory != activeCategory;
}

class _DashedBorderPainter extends CustomPainter {
  final Color color;
  final double radius;

  const _DashedBorderPainter({required this.color, required this.radius});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = 1.2
      ..style = PaintingStyle.stroke;

    final path = Path()
      ..addRRect(RRect.fromRectAndRadius(
        Offset.zero & size,
        Radius.circular(radius),
      ));

    for (final metric in path.computeMetrics()) {
      var dist = 0.0;
      while (dist < metric.length) {
        final next = math.min(dist + 5.0, metric.length);
        canvas.drawPath(metric.extractPath(dist, next), paint);
        dist += 9.0;
      }
    }
  }

  @override
  bool shouldRepaint(covariant _DashedBorderPainter oldDelegate) =>
      oldDelegate.color != color || oldDelegate.radius != radius;
}

class _SortModePill extends StatelessWidget {
  final String label;
  final bool active;
  final VoidCallback onTap;

  const _SortModePill({
    required this.label,
    required this.active,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
        decoration: BoxDecoration(
          color: active ? _fxBrandBlue : Colors.transparent,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 10,
            fontWeight: FontWeight.w600,
            color: active ? Colors.white : _fxTextSecondary,
          ),
        ),
      ),
    );
  }
}
