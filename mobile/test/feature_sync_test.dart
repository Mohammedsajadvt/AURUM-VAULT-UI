import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:aurum_vault_mobile/models/vault_models.dart';
import 'package:aurum_vault_mobile/screens/auth_screen.dart';
import 'package:aurum_vault_mobile/screens/sections/expenses_section.dart';
import 'package:aurum_vault_mobile/services/api_service.dart';
import 'package:aurum_vault_mobile/state/vault_controller.dart';
import 'package:aurum_vault_mobile/theme/aurum_theme.dart';
import 'package:aurum_vault_mobile/utils/quick_usage.dart';
import 'package:aurum_vault_mobile/widgets/aurum_widgets.dart';

void main() {
  test('quickUsage ranks most_used and recent buckets and suggests chips', () {
    final buckets = summarizeEntriesToBuckets([
      const UsageEntryInput(
        title: 'Tea',
        category: 'Food',
        amount: 20,
        paymentMethod: 'UPI',
        lastDate: '2026-12-10',
      ),
      const UsageEntryInput(
        title: 'Tea',
        category: 'Food',
        amount: 20,
        paymentMethod: 'UPI',
        lastDate: '2026-12-14',
      ),
      const UsageEntryInput(
        title: 'Petrol',
        category: 'Fuel',
        amount: 300,
        paymentMethod: 'UPI',
        lastDate: '2026-12-16',
      ),
    ], 'Other');

    final mostUsed = mergeAndRankUsageBuckets(
      activeMonth: '2026-12',
      cachedByMonth: const {},
      currentMonthBuckets: buckets,
      fallbackCategory: 'Other',
      sortMode: 'most_used',
    );
    expect(mostUsed.first.title, 'Tea');
    expect(mostUsed.first.count, 2);

    final recent = mergeAndRankUsageBuckets(
      activeMonth: '2026-12',
      cachedByMonth: const {},
      currentMonthBuckets: buckets,
      fallbackCategory: 'Other',
      sortMode: 'recent',
    );
    expect(recent.first.title, 'Petrol');

    final topTitles = getTopUsedTitles(mostUsed, limit: 5);
    expect(topTitles.map((e) => e.title), containsAll(['Tea', 'Petrol']));

    final amountChips = getSuggestedAmountChips(
      mostUsed,
      'Food',
      const [50, 100],
    );
    expect(amountChips.first.amount, 20);
    expect(amountChips.first.count, 2);
  });

  test('Debt.fromJson parses WhatsApp and payment receipt fields', () {
    final debt = Debt.fromJson({
      '_id': 'd1',
      'personOrEntity': 'Friend',
      'direction': 'OWED',
      'totalAmount': 5000,
      'paidAmount': 2000,
      'dueDate': '2026-12-30',
      'note': 'Loan',
      'whatsappNumber': '+919876543210',
      'autoSendWhatsappReceipt': true,
      'status': 'ACTIVE',
      'paymentHistory': [
        {
          'date': '2026-12-16',
          'amount': 2000,
          'paidTotalAfter': 2000,
          'remainingAfter': 3000,
          'receiptRef': 'AV-DEBT-01',
          'transactionId': 'UTR123456',
          'paymentMethod': 'UPI',
          'paymentApp': 'GPay',
          'whatsappStatus': 'SENT',
        },
      ],
    });
    expect(debt.whatsappNumber, '+919876543210');
    expect(debt.paymentHistory.length, 1);
    expect(debt.paymentHistory.first.transactionId, 'UTR123456');
    expect(debt.paymentHistory.first.whatsappStatus, 'SENT');
  });

  testWidgets('AuthScreen reset mode displays 6 OTP boxes and Send New Code',
      (tester) async {
    SharedPreferences.setMockInitialValues({});
    final controller = VaultController();
    await tester.pumpWidget(
      MaterialApp(
        theme: AurumTheme.darkTheme(),
        home: AuthScreen(controller: controller),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('Have a reset code?'));
    await tester.pumpAndSettle();

    expect(find.text('Verification Code (6 Digits)'), findsOneWidget);
    expect(find.text('Send New Code'), findsOneWidget);
    // Email + 6 OTP boxes + New Password + Confirm New Password = 9 TextFields
    expect(find.byType(TextField), findsNWidgets(9));
  });

  testWidgets('ExpensesSection renders Today Expense card and toggles today filter',
      (tester) async {
    SharedPreferences.setMockInitialValues({});
    final today = currentDateIso();
    final expenses = [
      Expense(
        id: 'e1',
        title: 'Today Coffee',
        category: 'Food',
        amount: 120,
        date: today,
        month: today.substring(0, 7),
        paymentMethod: 'UPI',
        deductedFromBalance: true,
        note: '',
      ),
      Expense(
        id: 'e2',
        title: 'Old Expense',
        category: 'Food',
        amount: 500,
        date: '2026-12-01',
        month: '2026-12',
        paymentMethod: 'UPI',
        deductedFromBalance: true,
        note: '',
      ),
    ];

    await tester.pumpWidget(
      MaterialApp(
        theme: AurumTheme.darkTheme(),
        home: Scaffold(
          body: SingleChildScrollView(
            child: ExpensesSection(
              expenses: expenses,
              getCategories: () => const [
                CategoryItem(
                  id: 'c1',
                  name: 'Food',
                  type: 'EXPENSE',
                  icon: 'utensils',
                  quickAmount: 100,
                ),
              ],
              currencySymbol: '₹',
              activeMonth: today.substring(0, 7),
              onAddExpense: (_) async => true,
              onUpdateExpense: (_, __) async => true,
              onDeleteExpense: (_) async => true,
              onCreateCategory: (_) async => true,
              onUpdateCategory: (_, __) async => true,
              onDeleteCategory: (_) async => true,
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text("TODAY'S EXPENSE"), findsOneWidget);
    expect(find.text('Showing 2 entries'), findsOneWidget);
    expect(find.text('Old Expense'), findsOneWidget);

    await tester.tap(find.text('Show Today'));
    await tester.pumpAndSettle();

    expect(find.text('Today Only'), findsOneWidget);
    expect(find.text('Showing 1 entries'), findsOneWidget);
    expect(find.text('Today Coffee'), findsOneWidget);
    expect(find.text('Old Expense'), findsNothing);
  });

  test('VaultController preserves 7-day session on transient error and auto-logouts after expiry or 401', () async {
    String buildJwt(int expEpochSeconds) {
      final header = base64Url.encode(utf8.encode('{"alg":"HS256","typ":"JWT"}')).replaceAll('=', '');
      final payload = base64Url
          .encode(utf8.encode(jsonEncode({
            'sub': 'u-7d',
            'name': 'Vault User',
            'email': 'vault@example.com',
            'exp': expEpochSeconds,
          })))
          .replaceAll('=', '');
      return '$header.$payload.sig';
    }

    final futureExp = DateTime.now().add(const Duration(days: 7)).millisecondsSinceEpoch ~/ 1000;
    final validToken = buildJwt(futureExp);

    // 1. Transient cold-start error should keep user logged in
    SharedPreferences.setMockInitialValues({
      'aurum_vault_token': validToken,
      'aurum_vault_user': jsonEncode({
        'id': 'u-7d',
        'name': 'Vault User',
        'email': 'vault@example.com',
      }),
    });
    final offlineApi = _FakeSessionApiService(
      meBehavior: () async => throw const ApiException('Server waking up', 502),
      dashboardBehavior: () async => throw const ApiException('Server waking up', 502),
    );
    final c1 = VaultController(api: offlineApi);
    await c1.initialize();
    expect(c1.authReady, isTrue);
    expect(c1.authUser, isNotNull);
    expect(c1.authUser!.email, 'vault@example.com');
    expect(offlineApi.token, validToken);
    c1.dispose();

    // 2. Backend 401 Unauthorized must log out and clear session
    SharedPreferences.setMockInitialValues({
      'aurum_vault_token': validToken,
      'aurum_vault_user': jsonEncode({
        'id': 'u-7d',
        'name': 'Vault User',
        'email': 'vault@example.com',
      }),
    });
    final unauthorizedApi = _FakeSessionApiService(
      meBehavior: () async => throw const UnauthorizedException('Expired'),
    );
    final c2 = VaultController(api: unauthorizedApi);
    await c2.initialize();
    expect(c2.authReady, isTrue);
    expect(c2.authUser, isNull);
    expect(unauthorizedApi.token, isNull);
    c2.dispose();

    // 3. Expired (> 7 days) local JWT must auto-logout immediately
    final pastExp = DateTime.now().subtract(const Duration(minutes: 1)).millisecondsSinceEpoch ~/ 1000;
    final expiredToken = buildJwt(pastExp);
    SharedPreferences.setMockInitialValues({
      'aurum_vault_token': expiredToken,
      'aurum_vault_user': jsonEncode({
        'id': 'u-7d',
        'name': 'Vault User',
        'email': 'vault@example.com',
      }),
    });
    final expiredApi = _FakeSessionApiService();
    final c3 = VaultController(api: expiredApi);
    await c3.initialize();
    expect(c3.authReady, isTrue);
    expect(c3.authUser, isNull);
    expect(expiredApi.token, isNull);
    c3.dispose();
  });
}

class _FakeSessionApiService extends ApiService {
  final Future<AuthUser> Function()? meBehavior;
  final Future<DashboardData> Function()? dashboardBehavior;

  _FakeSessionApiService({
    this.meBehavior,
    this.dashboardBehavior,
  });

  @override
  Future<AuthUser> me() async {
    if (meBehavior != null) return meBehavior!();
    return const AuthUser(id: 'u-7d', name: 'Vault User', email: 'vault@example.com');
  }

  @override
  Future<DashboardData> getDashboard(String month) async {
    if (dashboardBehavior != null) return dashboardBehavior!();
    throw const ApiException('Not stubbed');
  }

  @override
  Future<IntelligenceData> getIntelligence(String month) async {
    throw const ApiException('Not stubbed');
  }
}
