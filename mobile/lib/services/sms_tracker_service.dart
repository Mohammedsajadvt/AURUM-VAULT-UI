import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/vault_models.dart';
import '../utils/expense_import.dart';

class RawSmsMessage {
  final String id;
  final String sender;
  final String body;
  final int timestampMs;

  const RawSmsMessage({
    required this.id,
    required this.sender,
    required this.body,
    required this.timestampMs,
  });

  factory RawSmsMessage.fromMap(Map<dynamic, dynamic> map) {
    final tsRaw = map['timestampMs'];
    final ts = tsRaw is int
        ? tsRaw
        : tsRaw is num
            ? tsRaw.toInt()
            : int.tryParse(tsRaw?.toString() ?? '') ?? 0;
    return RawSmsMessage(
      id: (map['id'] ?? '').toString(),
      sender: (map['sender'] ?? 'SMS').toString(),
      body: (map['body'] ?? '').toString(),
      timestampMs: ts,
    );
  }
}

class SmsPaymentCandidate {
  final String id;
  final String sender;
  final String body;
  final int timestampMs;
  bool selected;
  String title;
  String category;
  double amount;
  String date;
  String paymentMethod;
  String note;

  SmsPaymentCandidate({
    required this.id,
    required this.sender,
    required this.body,
    required this.timestampMs,
    this.selected = true,
    required this.title,
    required this.category,
    required this.amount,
    required this.date,
    required this.paymentMethod,
    required this.note,
  });

  Map<String, dynamic> toExpensePayload({required bool deductFromBalance}) {
    return {
      'title': title.trim().isEmpty ? '$category expense' : title.trim(),
      'category': category,
      'amount': amount,
      'date': date,
      'paymentMethod': paymentMethod,
      'note': note,
      'deductFromBalance': deductFromBalance,
    };
  }
}

class SmsTrackerService {
  static const MethodChannel _channel =
      MethodChannel('com.aurumvault.sms_tracker');

  static const String _enabledKey = 'aurum_sms_tracking_enabled';
  static const String _lastSyncMsKey = 'aurum_sms_last_sync_ms';
  static const String _processedIdsKey = 'aurum_sms_processed_ids';
  static const String _promptedKey = 'aurum_sms_permission_prompted';
  static const int _maxProcessedIds = 500;

  static final RegExp _otpOrPromoRegex = RegExp(
    r'\b(otp|one time password|verification code|verify|login code|promo|offer|cashback up to|pre-approved|loan offer|reward points|win rs|discount)\b',
    caseSensitive: false,
  );

  static final RegExp _debitKeywordRegex = RegExp(
    r'\b(debited|debit|paid|spent|sent|withdrawn|purchase|purchased|payment of|txn|transaction|upi|pos|dr\.?|transferred|charged|deducted)\b',
    caseSensitive: false,
  );

  static final RegExp _pureCreditRegex = RegExp(
    r'\b(credited|credit|received|deposited|refunded|refund)\b',
    caseSensitive: false,
  );

  static bool get isSupportedPlatform =>
      !kIsWeb && defaultTargetPlatform == TargetPlatform.android;

  Future<bool> hasSmsPermission() async {
    if (!isSupportedPlatform) return false;
    try {
      final result = await _channel.invokeMethod<bool>('hasSmsPermission');
      return result ?? false;
    } on MissingPluginException {
      return false;
    } catch (_) {
      return false;
    }
  }

  Future<bool> requestSmsPermission() async {
    if (!isSupportedPlatform) return false;
    try {
      final result = await _channel.invokeMethod<bool>('requestSmsPermission');
      return result ?? false;
    } on MissingPluginException {
      return false;
    } catch (_) {
      return false;
    }
  }

  Future<bool> isTrackingEnabled() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getBool(_enabledKey) ?? true;
  }

  Future<void> setTrackingEnabled(bool enabled) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_enabledKey, enabled);
  }

  Future<bool> hasPromptedPermission() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getBool(_promptedKey) ?? false;
  }

  Future<void> markPromptedPermission() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_promptedKey, true);
  }

  Future<List<RawSmsMessage>> _fetchNativePendingSms({
    required int sinceMs,
    int maxItems = 80,
  }) async {
    if (!isSupportedPlatform) return const [];
    try {
      final raw = await _channel.invokeMethod<List<dynamic>>(
        'getPendingSms',
        {'sinceMs': sinceMs, 'maxItems': maxItems},
      );
      if (raw == null) return const [];
      return raw
          .whereType<Map<dynamic, dynamic>>()
          .map(RawSmsMessage.fromMap)
          .where((m) => m.id.isNotEmpty && m.body.trim().isNotEmpty)
          .toList();
    } on MissingPluginException {
      return const [];
    } catch (_) {
      return const [];
    }
  }

  Future<void> markSmsProcessed(List<String> ids) async {
    if (ids.isEmpty) return;
    final prefs = await SharedPreferences.getInstance();
    final existing = prefs.getStringList(_processedIdsKey) ?? <String>[];
    final nextSet = <String>{...ids, ...existing};
    final trimmed = nextSet.take(_maxProcessedIds).toList();
    await prefs.setStringList(_processedIdsKey, trimmed);
    await prefs.setInt(_lastSyncMsKey, DateTime.now().millisecondsSinceEpoch);

    if (isSupportedPlatform) {
      try {
        await _channel.invokeMethod('clearPendingSms', {'ids': ids});
      } catch (_) {
        // Non-fatal: SharedPreferences deduplication still protects against re-prompts.
      }
    }
  }

  Future<List<SmsPaymentCandidate>> scanPendingPayments({
    required List<CategoryItem> categories,
    int fallbackLookbackDays = 7,
  }) async {
    if (!isSupportedPlatform) return const [];
    final enabled = await isTrackingEnabled();
    if (!enabled) return const [];

    final granted = await hasSmsPermission();
    if (!granted) return const [];

    final prefs = await SharedPreferences.getInstance();
    final savedSince = prefs.getInt(_lastSyncMsKey);
    final defaultSince = DateTime.now()
        .subtract(Duration(days: fallbackLookbackDays))
        .millisecondsSinceEpoch;
    final sinceMs = (savedSince != null && savedSince > 0)
        ? savedSince - const Duration(minutes: 5).inMilliseconds
        : defaultSince;

    final processed = (prefs.getStringList(_processedIdsKey) ?? const []).toSet();
    final messages = await _fetchNativePendingSms(sinceMs: sinceMs);
    final candidates = <SmsPaymentCandidate>[];

    for (final msg in messages) {
      if (processed.contains(msg.id)) continue;
      final candidate = parseSmsToCandidate(msg, categories);
      if (candidate != null) {
        candidates.add(candidate);
      }
    }

    return candidates;
  }

  static SmsPaymentCandidate? parseSmsToCandidate(
    RawSmsMessage msg,
    List<CategoryItem> categories,
  ) {
    final text = msg.body.replaceAll(RegExp(r'\s+'), ' ').trim();
    if (text.isEmpty) return null;

    // Skip OTPs and promotional messages.
    if (_otpOrPromoRegex.hasMatch(text)) return null;

    final hasDebit = _debitKeywordRegex.hasMatch(text);
    final hasCredit = _pureCreditRegex.hasMatch(text);

    // Require debit/payment intent and skip pure credit/salary/refund alerts.
    if (!hasDebit) return null;
    if (hasCredit && !RegExp(r'\b(debited|debit|paid|spent|sent|withdrawn|purchase)\b', caseSensitive: false).hasMatch(text)) {
      return null;
    }

    final amount = _extractAmount(text);
    if (amount <= 0) return null;

    final category = suggestExpenseCategory(text, categories);
    final title = _extractMerchantTitle(text, msg.sender, category);
    final date = _extractDateIso(text, msg.timestampMs);
    final paymentMethod = _detectPaymentMethod(text);

    final senderTag = msg.sender.trim().isEmpty ? 'SMS' : msg.sender.trim();
    return SmsPaymentCandidate(
      id: msg.id,
      sender: senderTag,
      body: text,
      timestampMs: msg.timestampMs,
      selected: true,
      title: title,
      category: category,
      amount: amount,
      date: date,
      paymentMethod: paymentMethod,
      note: 'Auto-detected from SMS ($senderTag)',
    );
  }

  static double _extractAmount(String text) {
    final patterns = [
      RegExp(r'(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)', caseSensitive: false),
      RegExp(
        r'(?:debited|paid|spent|sent|withdrawn|charged|deducted)\s*(?:by|of|for|with)?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)',
        caseSensitive: false,
      ),
      RegExp(
        r'([\d,]+(?:\.\d{1,2})?)\s*(?:debited|paid|spent|deducted)',
        caseSensitive: false,
      ),
    ];

    for (final p in patterns) {
      final m = p.firstMatch(text);
      if (m != null) {
        final raw = m.group(1)?.replaceAll(',', '') ?? '';
        final val = double.tryParse(raw);
        if (val != null && val > 0 && val < 100000000) {
          return val;
        }
      }
    }
    return 0;
  }

  static String _extractMerchantTitle(
    String text,
    String sender,
    String fallbackCategory,
  ) {
    final patterns = [
      RegExp(
        r'(?:\bpaid to\b|\bsent to\b|\btransferred to\b|\bto vpa\b|\bto\b|\bat\b|\bmerchant\b[:\s]+)\s*([A-Za-z0-9][A-Za-z0-9 &._@/-]{1,40})',
        caseSensitive: false,
      ),
      RegExp(r'\bUPI[/:]([A-Za-z0-9][A-Za-z0-9 &._@-]{2,32})', caseSensitive: false),
    ];

    for (final p in patterns) {
      final match = p.firstMatch(text);
      if (match != null) {
        var cleaned = match.group(1) ?? '';
        cleaned = cleaned
            .replaceAll(
              RegExp(
                r'\b(on|via|for|ref|utr|upi|avl|bal|balance|not you|if not|call|a/c|acct|account)\b.*$',
                caseSensitive: false,
              ),
              '',
            )
            .replaceAll(RegExp(r'[.,;:]+$'), '')
            .trim();
        if (cleaned.length >= 2 &&
            !RegExp(r'^\d+$').hasMatch(cleaned) &&
            cleaned.toLowerCase() != 'your') {
          return cleaned;
        }
      }
    }

    final cleanSender = sender.replaceAll(RegExp(r'^[A-Z]{2}-'), '').trim();
    if (cleanSender.isNotEmpty && cleanSender.length <= 20) {
      return '$cleanSender Payment';
    }
    return '$fallbackCategory expense';
  }

  static String _detectPaymentMethod(String text) {
    final lower = text.toLowerCase();
    if (RegExp(r'(card|visa|mastercard|rupay|pos|swipe|credit card|debit card)').hasMatch(lower)) {
      return 'CARD';
    }
    if (RegExp(r'(neft|imps|rtgs|netbanking|bank transfer)').hasMatch(lower)) {
      return 'BANK';
    }
    if (RegExp(r'\b(atm|cash|withdrawn)\b').hasMatch(lower)) {
      return 'CASH';
    }
    return 'UPI';
  }

  static String _extractDateIso(String text, int timestampMs) {
    final dmy = RegExp(r'\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b').firstMatch(text);
    if (dmy != null) {
      final d = int.tryParse(dmy.group(1)!) ?? 0;
      final m = int.tryParse(dmy.group(2)!) ?? 0;
      final yRaw = dmy.group(3)!;
      final y = yRaw.length == 2 ? '20$yRaw' : yRaw;
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return '$y-${m.toString().padLeft(2, '0')}-${d.toString().padLeft(2, '0')}';
      }
    }
    final iso = RegExp(r'\b(\d{4}-\d{2}-\d{2})\b').firstMatch(text);
    if (iso != null) return iso.group(1)!;

    final dt = timestampMs > 0
        ? DateTime.fromMillisecondsSinceEpoch(timestampMs)
        : DateTime.now();
    return DateFormat('yyyy-MM-dd').format(dt);
  }
}
