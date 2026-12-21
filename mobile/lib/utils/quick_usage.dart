import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

class UsageBucket {
  String title;
  String category;
  double amount;
  String paymentMethod;
  int count;
  String lastDate;

  UsageBucket({
    required this.title,
    required this.category,
    required this.amount,
    required this.paymentMethod,
    required this.count,
    required this.lastDate,
  });

  factory UsageBucket.fromJson(Map<String, dynamic> json, String fallbackCat) =>
      UsageBucket(
        title: (json['title'] ?? '').toString(),
        category: (json['category'] ?? fallbackCat).toString(),
        amount: (json['amount'] is num)
            ? (json['amount'] as num).toDouble()
            : (double.tryParse((json['amount'] ?? '').toString()) ?? 0),
        paymentMethod: (json['paymentMethod'] ?? 'UPI').toString(),
        count: (json['count'] is num)
            ? (json['count'] as num).toInt()
            : (int.tryParse((json['count'] ?? '1').toString()) ?? 1),
        lastDate: (json['lastDate'] ?? json['date'] ?? '').toString(),
      );

  Map<String, dynamic> toJson() => {
        'title': title,
        'category': category,
        'amount': amount,
        'paymentMethod': paymentMethod,
        'count': count,
        'lastDate': lastDate,
      };
}

class UsageEntryInput {
  final String title;
  final String category;
  final double amount;
  final String paymentMethod;
  final int count;
  final String lastDate;

  const UsageEntryInput({
    required this.title,
    required this.category,
    required this.amount,
    required this.paymentMethod,
    this.count = 1,
    this.lastDate = '',
  });
}

class SuggestedTitleItem {
  String title;
  String category;
  String paymentMethod;
  int count;
  String lastDate;

  SuggestedTitleItem({
    required this.title,
    required this.category,
    required this.paymentMethod,
    required this.count,
    required this.lastDate,
  });
}

class SuggestedAmountChip {
  final double amount;
  final int count;

  const SuggestedAmountChip({required this.amount, required this.count});
}

String makeUsageBucketKey(String title, String category, double amount) {
  final amt = amount == amount.roundToDouble()
      ? amount.toInt().toString()
      : amount.toString();
  return '${title.trim().toLowerCase()}::${category.toLowerCase()}::$amt';
}

String _scopedStorageKey(String prefix, String? userId) {
  final id = (userId == null || userId.trim().isEmpty) ? 'default' : userId;
  return '$prefix:$id';
}

void _mergeUsageEntry(
  Map<String, UsageBucket> grouped,
  UsageEntryInput entry,
  String fallbackCategory,
) {
  final cleanTitle = entry.title.trim();
  final cleanAmount = (entry.amount * 100).round() / 100;
  if (cleanTitle.isEmpty || !cleanAmount.isFinite || cleanAmount <= 0) return;

  final category =
      entry.category.trim().isEmpty ? fallbackCategory : entry.category;
  final key = makeUsageBucketKey(cleanTitle, category, cleanAmount);
  final countDelta = entry.count > 0 ? entry.count : 1;
  final existing = grouped[key];

  if (existing == null) {
    grouped[key] = UsageBucket(
      title: cleanTitle,
      category: category,
      amount: cleanAmount,
      paymentMethod:
          entry.paymentMethod.trim().isEmpty ? 'UPI' : entry.paymentMethod,
      count: countDelta,
      lastDate: entry.lastDate,
    );
    return;
  }

  existing.count += countDelta;
  if (entry.lastDate.compareTo(existing.lastDate) >= 0) {
    existing.lastDate = entry.lastDate;
    existing.title = cleanTitle;
    if (entry.paymentMethod.trim().isNotEmpty) {
      existing.paymentMethod = entry.paymentMethod;
    }
  }
}

List<UsageBucket> summarizeEntriesToBuckets(
  List<UsageEntryInput> entries,
  String fallbackCategory,
) {
  final grouped = <String, UsageBucket>{};
  for (final item in entries) {
    _mergeUsageEntry(grouped, item, fallbackCategory);
  }
  return grouped.values.toList();
}

Future<Map<String, List<UsageBucket>>> loadCachedUsageBuckets(
  String storagePrefix,
  String? userId,
  String fallbackCategory,
) async {
  try {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_scopedStorageKey(storagePrefix, userId));
    if (raw == null || raw.isEmpty) return {};
    final decoded = jsonDecode(raw);
    if (decoded is! Map<String, dynamic>) return {};
    final result = <String, List<UsageBucket>>{};
    for (final entry in decoded.entries) {
      if (entry.value is List) {
        result[entry.key] = (entry.value as List)
            .whereType<Map>()
            .map((m) => UsageBucket.fromJson(
                m.cast<String, dynamic>(), fallbackCategory))
            .toList();
      }
    }
    return result;
  } catch (_) {
    return {};
  }
}

Future<Map<String, List<UsageBucket>>> persistMonthlyUsageBuckets(
  String storagePrefix,
  String? userId,
  String activeMonth,
  List<UsageBucket> buckets,
  String fallbackCategory,
) async {
  if (activeMonth.isEmpty) return {};
  final parsed =
      await loadCachedUsageBuckets(storagePrefix, userId, fallbackCategory);
  try {
    final nextList = buckets.map((b) => b.toJson()).toList();
    final prevList = (parsed[activeMonth] ?? []).map((b) => b.toJson()).toList();
    if (jsonEncode(prevList) == jsonEncode(nextList)) {
      return parsed;
    }
    parsed[activeMonth] = buckets;
    final encoded = <String, dynamic>{
      for (final e in parsed.entries)
        e.key: e.value.map((b) => b.toJson()).toList(),
    };
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _scopedStorageKey(storagePrefix, userId),
      jsonEncode(encoded),
    );
  } catch (_) {
    // ignore preference write errors
  }
  return parsed;
}

List<UsageBucket> mergeAndRankUsageBuckets({
  required String activeMonth,
  required Map<String, List<UsageBucket>> cachedByMonth,
  required List<UsageBucket> currentMonthBuckets,
  required String fallbackCategory,
  String sortMode = 'most_used',
}) {
  final combined = <String, UsageBucket>{};
  for (final entry in cachedByMonth.entries) {
    if (entry.key == activeMonth) continue;
    for (final b in entry.value) {
      _mergeUsageEntry(
        combined,
        UsageEntryInput(
          title: b.title,
          category: b.category,
          amount: b.amount,
          paymentMethod: b.paymentMethod,
          count: b.count,
          lastDate: b.lastDate,
        ),
        fallbackCategory,
      );
    }
  }
  for (final b in currentMonthBuckets) {
    _mergeUsageEntry(
      combined,
      UsageEntryInput(
        title: b.title,
        category: b.category,
        amount: b.amount,
        paymentMethod: b.paymentMethod,
        count: b.count,
        lastDate: b.lastDate,
      ),
      fallbackCategory,
    );
  }

  final list = combined.values.toList();
  list.sort((a, b) {
    if (sortMode == 'recent') {
      final dateCmp = b.lastDate.compareTo(a.lastDate);
      if (dateCmp != 0) return dateCmp;
      if (b.count != a.count) return b.count.compareTo(a.count);
      return b.amount.compareTo(a.amount);
    }
    if (b.count != a.count) return b.count.compareTo(a.count);
    final dateCmp = b.lastDate.compareTo(a.lastDate);
    if (dateCmp != 0) return dateCmp;
    return b.amount.compareTo(a.amount);
  });
  return list;
}

List<SuggestedTitleItem> getTopUsedTitles(
  List<UsageBucket> buckets, {
  int limit = 5,
}) {
  final byTitle = <String, SuggestedTitleItem>{};
  for (final b in buckets) {
    final key = b.title.trim().toLowerCase();
    final existing = byTitle[key];
    if (existing == null) {
      byTitle[key] = SuggestedTitleItem(
        title: b.title,
        category: b.category,
        paymentMethod: b.paymentMethod,
        count: b.count,
        lastDate: b.lastDate,
      );
    } else {
      existing.count += b.count;
      if (b.lastDate.compareTo(existing.lastDate) >= 0) {
        existing.lastDate = b.lastDate;
        existing.title = b.title;
        existing.category = b.category;
        existing.paymentMethod = b.paymentMethod;
      }
    }
  }
  final list = byTitle.values.toList();
  list.sort((a, b) {
    if (b.count != a.count) return b.count.compareTo(a.count);
    return b.lastDate.compareTo(a.lastDate);
  });
  return list.take(limit).toList();
}

List<SuggestedAmountChip> getSuggestedAmountChips(
  List<UsageBucket> buckets,
  String selectedCategory,
  List<double> fallbackAmounts, {
  int limit = 6,
}) {
  final byAmount = <double, _AmountStat>{};
  for (final b in buckets) {
    final sameCat = b.category.toLowerCase() == selectedCategory.toLowerCase();
    final existing = byAmount[b.amount];
    if (existing == null) {
      byAmount[b.amount] = _AmountStat(
        amount: b.amount,
        totalCount: b.count,
        categoryCount: sameCat ? b.count : 0,
        lastDate: b.lastDate,
      );
    } else {
      existing.totalCount += b.count;
      if (sameCat) existing.categoryCount += b.count;
      if (b.lastDate.compareTo(existing.lastDate) >= 0) {
        existing.lastDate = b.lastDate;
      }
    }
  }

  if (byAmount.isNotEmpty) {
    final sorted = byAmount.values.toList()
      ..sort((a, b) {
        if (b.categoryCount != a.categoryCount) {
          return b.categoryCount.compareTo(a.categoryCount);
        }
        if (b.totalCount != a.totalCount) {
          return b.totalCount.compareTo(a.totalCount);
        }
        return b.lastDate.compareTo(a.lastDate);
      });
    return sorted
        .take(limit)
        .map((e) => SuggestedAmountChip(amount: e.amount, count: e.totalCount))
        .toList();
  }

  return fallbackAmounts
      .take(limit)
      .map((a) => SuggestedAmountChip(amount: a, count: 0))
      .toList();
}

class _AmountStat {
  final double amount;
  int totalCount;
  int categoryCount;
  String lastDate;

  _AmountStat({
    required this.amount,
    required this.totalCount,
    required this.categoryCount,
    required this.lastDate,
  });
}
