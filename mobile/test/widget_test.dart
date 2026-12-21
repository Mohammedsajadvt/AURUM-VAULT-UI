import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:aurum_vault_mobile/config/build_info.dart';
import 'package:aurum_vault_mobile/main.dart';
import 'package:aurum_vault_mobile/models/vault_models.dart';
import 'package:aurum_vault_mobile/screens/vault_shell.dart';
import 'package:aurum_vault_mobile/state/vault_controller.dart';
import 'package:aurum_vault_mobile/theme/aurum_theme.dart';

void main() {
  testWidgets('Aurum Vault app renders auth screen when signed out',
      (WidgetTester tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(const AurumVaultApp());
    await tester.pumpAndSettle();

    expect(find.text('AURUM VAULT'), findsOneWidget);
    expect(find.text('Sign In to Vault'), findsOneWidget);
    expect(find.text(BuildInfo.displayLabel), findsOneWidget);
  });

  testWidgets(
      'VaultShell renders 4 bottom nav items, AppBar actions, and Vault Hub',
      (WidgetTester tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    SharedPreferences.setMockInitialValues({});
    final controller = VaultController()
      ..authReady = true
      ..loading = false
      ..authUser = const AuthUser(
        id: 'u1',
        name: 'Mohammed Sajad VT',
        email: 'test@aurumvault.app',
      )
      ..data = const DashboardData(
        month: '2026-12',
        profile: FinanceProfile(
          id: 'p1',
          ownerName: 'Personal Vault',
          currency: 'INR',
          currencySymbol: '₹',
          currentSalary: 25000,
          salaryDay: 5,
          salaryIsFlexible: true,
          salaryCreditedMonths: [],
          salaryCreditLogs: [],
          currentBankBalance: 221,
          monthlySavingsTarget: 5000,
        ),
        categories: [
          CategoryItem(
            id: 'c1',
            name: 'Petrol',
            type: 'EXPENSE',
            icon: 'fuel',
            quickAmount: 200,
          ),
        ],
        emis: [],
        bills: [],
        debts: [],
        homeAllowances: [],
        expenses: [],
        earnings: [],
        savingsGoals: [
          SavingsGoal(
            id: 'g1',
            title: 'Fee Ignou',
            targetAmount: 7055,
            savedAmount: 2000,
            targetDate: '2027-01-10',
            priority: 'HIGH',
            isEmergencyFund: false,
            note: '',
          ),
        ],
        summary: DashboardSummary(
          currentSalary: 25000,
          salaryCreditedThisMonth: false,
          expectedSalaryIncoming: 25000,
          preSalaryEmiDue: 0,
          currentBankBalance: 221,
          monthlySavingsTarget: 5000,
          totalMonthlyEmi: 0,
          paidMonthlyEmi: 0,
          pendingMonthlyEmi: 0,
          totalMonthlyBills: 0,
          paidMonthlyBills: 0,
          pendingMonthlyBills: 0,
          totalDebtOwed: 0,
          totalDebtLent: 0,
          totalHomeAllowance: 0,
          sentHomeAllowance: 0,
          pendingHomeAllowance: 0,
          totalMonthExpenses: 0,
          expensesByCategory: {},
          totalMonthEarnings: 0,
          earningsByCategory: {},
          totalOutflow: 0,
          projectedMonthlySavings: 25000,
          savingsRatePercent: 100,
          totalGoalSaved: 2000,
          totalGoalTarget: 7055,
        ),
      );

    await tester.pumpWidget(
      MaterialApp(
        theme: AurumTheme.darkTheme(),
        home: VaultShell(controller: controller),
      ),
    );
    await tester.pumpAndSettle();

    // Verify 4 bottom navigation destinations
    expect(find.byType(NavigationDestination), findsNWidgets(4));
    expect(find.text('Home'), findsOneWidget);
    expect(find.text('Expenses'), findsOneWidget);
    expect(find.text('Goals'), findsOneWidget);
    expect(find.text('Vault'), findsOneWidget);

    // Tap Vault (4th bottom nav item) to verify Hub displays all other sections
    await tester.tap(find.text('Vault'));
    await tester.pumpAndSettle();
    expect(find.text('VAULT & INTELLIGENCE HUB'), findsOneWidget);
    expect(find.text('Earnings & Cashback'), findsOneWidget);
    expect(find.text('Budgets & Limits'), findsNothing);
    expect(find.text('EMIs & Bills'), findsOneWidget);
    expect(find.text('Debt & Home'), findsOneWidget);
    expect(find.text('Net Worth'), findsOneWidget);
    expect(find.text('Expense Analytics'), findsOneWidget);
    expect(find.text('Forecasting'), findsOneWidget);
    expect(find.text('AI Assistant'), findsOneWidget);
  });
}
