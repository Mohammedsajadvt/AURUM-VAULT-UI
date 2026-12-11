import '../models/vault_models.dart';
import '../widgets/aurum_widgets.dart';

class ParsedExpenseDraft {
  bool selected;
  String title;
  String category;
  double amount;
  String date;
  String paymentMethod;
  String note;

  ParsedExpenseDraft({
    this.selected = true,
    required this.title,
    required this.category,
    required this.amount,
    required this.date,
    required this.paymentMethod,
    required this.note,
  });
}

const List<({List<String> keywords, List<String> match})> _categoryRules = [
  (
    keywords: ['petrol', 'fuel', 'diesel', 'hpcl', 'bpcl', 'iocl', 'indian oil', 'shell'],
    match: ['petrol', 'fuel'],
  ),
  (
    keywords: ['bike', 'motorbike', 'helmet', 'tyre', 'puncture', 'service', 'garage'],
    match: ['bike', 'motorbike'],
  ),
  (
    keywords: ['tea', 'chai', 'coffee', 'cafe', 'bakery', 'snack'],
    match: ['tea', 'coffee'],
  ),
  (
    keywords: ['food', 'swiggy', 'zomato', 'restaurant', 'hotel', 'dinner', 'lunch', 'breakfast'],
    match: ['food', 'dining'],
  ),
  (
    keywords: ['uber', 'ola', 'rapido', 'metro', 'train', 'bus', 'auto', 'ticket', 'toll'],
    match: ['travel', 'transport'],
  ),
  (
    keywords: ['amazon', 'flipkart', 'myntra', 'mart', 'bazaar', 'supermarket', 'grocery', 'zepto', 'blinkit'],
    match: ['shopping', 'grocery'],
  ),
  (
    keywords: ['pharmacy', 'medical', 'clinic', 'hospital', 'doctor', 'apollo', 'health'],
    match: ['health', 'medical'],
  ),
];

String suggestExpenseCategory(String text, List<CategoryItem> categories) {
  final expCats = categories.where((c) => c.type == 'EXPENSE').toList();
  final lower = text.toLowerCase();

  for (final rule in _categoryRules) {
    if (rule.keywords.any(lower.contains)) {
      for (final cat in expCats) {
        if (rule.match.any((m) => cat.name.toLowerCase().contains(m))) {
          return cat.name;
        }
      }
    }
  }

  for (final cat in expCats) {
    if (cat.name.length > 2 && lower.contains(cat.name.toLowerCase())) {
      return cat.name;
    }
  }

  for (final cat in expCats) {
    if (cat.name.toLowerCase() == 'other') return cat.name;
  }
  return expCats.isNotEmpty ? expCats.first.name : 'Other';
}

String _normalizeDate(String? raw) {
  if (raw == null || raw.trim().isEmpty) return currentDateIso();
  final t = raw.trim();
  if (RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(t)) return t;
  final dmy = RegExp(r'^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$').firstMatch(t);
  if (dmy != null) {
    final d = dmy.group(1)!.padLeft(2, '0');
    final m = dmy.group(2)!.padLeft(2, '0');
    final yRaw = dmy.group(3)!;
    final y = yRaw.length == 2 ? '20$yRaw' : yRaw;
    final mi = int.tryParse(m) ?? 0;
    final di = int.tryParse(d) ?? 0;
    if (mi >= 1 && mi <= 12 && di >= 1 && di <= 31) return '$y-$m-$d';
  }
  return currentDateIso();
}

String _detectPaymentMethod(String text) {
  final lower = text.toLowerCase();
  if (RegExp(r'(card|visa|mastercard|rupay|pos|swipe)').hasMatch(lower)) return 'CARD';
  if (RegExp(r'(neft|imps|rtgs|netbanking|bank transfer)').hasMatch(lower)) return 'BANK';
  if (RegExp(r'\bcash\b').hasMatch(lower)) return 'CASH';
  return 'UPI';
}

double _extractAmount(String text) {
  final m1 = RegExp(r'(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)', caseSensitive: false)
      .firstMatch(text);
  if (m1 != null) {
    return double.tryParse(m1.group(1)!.replaceAll(',', '')) ?? 0;
  }
  final m2 = RegExp(
    r'(?:debited|paid|spent|sent|withdrawn)\s*(?:by|of|for)?\s*([\d,]+(?:\.\d{1,2})?)',
    caseSensitive: false,
  ).firstMatch(text);
  if (m2 != null) {
    return double.tryParse(m2.group(1)!.replaceAll(',', '')) ?? 0;
  }
  return 0;
}

String _extractTitle(String text, String fallbackCategory) {
  final toMatch = RegExp(
    r'(?:\bto\b|\bat\b|\bmerchant\b[:\s]+)\s*([A-Za-z0-9][A-Za-z0-9 &._-]{1,36})',
    caseSensitive: false,
  ).firstMatch(text);
  if (toMatch != null) {
    final cleaned = toMatch
        .group(1)!
        .replaceAll(RegExp(r'\b(on|via|for|ref|upi|avl|bal)\b.*$', caseSensitive: false), '')
        .trim();
    if (cleaned.length >= 2) return cleaned;
  }
  return '$fallbackCategory expense';
}

List<ParsedExpenseDraft> parseSmsOrCsvExpenses(
  String rawText,
  List<CategoryItem> categories,
) {
  final lines = rawText
      .split(RegExp(r'\r?\n+'))
      .map((l) => l.trim())
      .where((l) => l.isNotEmpty)
      .toList();
  final drafts = <ParsedExpenseDraft>[];

  for (final line in lines) {
    // Support simple comma-separated rows (Date,Title,Amount[,Category]) as well as SMS lines
    if (line.contains(',') && !line.toLowerCase().contains('debited') && !line.toLowerCase().contains('paid')) {
      final cells = line.split(',').map((c) => c.trim()).toList();
      if (cells.length >= 3) {
        final maybeAmt = double.tryParse(cells[2].replaceAll(RegExp(r'[₹,\s]'), ''));
        if (maybeAmt != null && maybeAmt > 0) {
          final title = cells[1].isEmpty ? 'Bank Expense' : cells[1];
          final cat = cells.length >= 4 && cells[3].isNotEmpty
              ? cells[3]
              : suggestExpenseCategory(title, categories);
          drafts.add(ParsedExpenseDraft(
            title: title,
            category: cat,
            amount: maybeAmt,
            date: _normalizeDate(cells[0]),
            paymentMethod: _detectPaymentMethod(title),
            note: 'Imported from CSV',
          ));
          continue;
        }
      }
    }

    final amt = _extractAmount(line);
    if (amt <= 0) continue;
    final lower = line.toLowerCase();
    if (lower.contains('credited') && !lower.contains('debited')) continue;

    final dateMatch = RegExp(r'(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})')
        .firstMatch(line);
    final cat = suggestExpenseCategory(line, categories);
    drafts.add(ParsedExpenseDraft(
      title: _extractTitle(line, cat),
      category: cat,
      amount: amt,
      date: _normalizeDate(dateMatch?.group(1)),
      paymentMethod: _detectPaymentMethod(line),
      note: 'Imported from SMS',
    ));
  }
  return drafts;
}

double? extractOdometerKm(String? note) {
  if (note == null || note.isEmpty) return null;
  final m = RegExp(r'\bODO\s*:\s*(\d+(?:\.\d+)?)\s*km\b', caseSensitive: false)
      .firstMatch(note);
  if (m == null) return null;
  final v = double.tryParse(m.group(1)!);
  return v != null && v > 0 ? v : null;
}

String mergeOdometerNote(String note, String odometerText) {
  final cleaned = note
      .replaceAll(RegExp(r'\s*·?\s*\bODO\s*:\s*\d+(?:\.\d+)?\s*km\b', caseSensitive: false), '')
      .trim();
  final parsed = double.tryParse(odometerText.trim());
  if (parsed == null || parsed <= 0) return cleaned;
  final tag = 'ODO: ${parsed.round()} km';
  return cleaned.isNotEmpty ? '$cleaned · $tag' : tag;
}
