enum VaultNavTab {
  overview,
  expenses,
  earnings,
  commitments,
  debtHome,
  goals,
  hobby,
  netWorth,
  analytics,
  forecast,
  assistant,
}

double _asDouble(dynamic v, [double fallback = 0]) {
  if (v == null) return fallback;
  if (v is num) return v.toDouble();
  return double.tryParse(v.toString()) ?? fallback;
}

int _asInt(dynamic v, [int fallback = 0]) {
  if (v == null) return fallback;
  if (v is num) return v.toInt();
  return int.tryParse(v.toString()) ?? fallback;
}

String _asString(dynamic v, [String fallback = '']) {
  if (v == null) return fallback;
  return v.toString();
}

bool _asBool(dynamic v, [bool fallback = false]) {
  if (v == null) return fallback;
  if (v is bool) return v;
  return v.toString().toLowerCase() == 'true';
}

class AuthUser {
  final String id;
  final String name;
  final String email;
  final String? expiresAt;

  const AuthUser({
    required this.id,
    required this.name,
    required this.email,
    this.expiresAt,
  });

  factory AuthUser.fromJson(Map<String, dynamic> json) => AuthUser(
        id: _asString(json['id'] ?? json['_id']),
        name: _asString(json['name']),
        email: _asString(json['email']),
        expiresAt: json['expiresAt']?.toString(),
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'email': email,
        if (expiresAt != null) 'expiresAt': expiresAt,
      };
}

class AuthResponse {
  final String accessToken;
  final String? expiresAt;
  final int? expiresInSeconds;
  final AuthUser user;

  const AuthResponse({
    required this.accessToken,
    required this.user,
    this.expiresAt,
    this.expiresInSeconds,
  });

  factory AuthResponse.fromJson(Map<String, dynamic> json) => AuthResponse(
        accessToken: _asString(json['accessToken']),
        expiresAt: json['expiresAt']?.toString(),
        expiresInSeconds: json['expiresInSeconds'] == null
            ? null
            : _asInt(json['expiresInSeconds']),
        user: AuthUser.fromJson(
          (json['user'] as Map<String, dynamic>?) ?? const {},
        ),
      );
}

class CategoryItem {
  final String id;
  final String name;
  final String type; // EXPENSE | BILL
  final String icon;
  final double quickAmount;

  const CategoryItem({
    required this.id,
    required this.name,
    required this.type,
    required this.icon,
    required this.quickAmount,
  });

  factory CategoryItem.fromJson(Map<String, dynamic> json) => CategoryItem(
        id: _asString(json['_id'] ?? json['id']),
        name: _asString(json['name']),
        type: _asString(json['type'], 'EXPENSE'),
        icon: _asString(json['icon'], 'tag'),
        quickAmount: _asDouble(json['quickAmount']),
      );
}

class SalaryCreditLog {
  final String month;
  final String creditedDate;
  final double amount;

  const SalaryCreditLog({
    required this.month,
    required this.creditedDate,
    required this.amount,
  });

  factory SalaryCreditLog.fromJson(Map<String, dynamic> json) =>
      SalaryCreditLog(
        month: _asString(json['month']),
        creditedDate: _asString(json['creditedDate']),
        amount: _asDouble(json['amount']),
      );
}

class FinanceProfile {
  final String id;
  final String? userId;
  final String ownerName;
  final String currency;
  final String currencySymbol;
  final double currentSalary;
  final int salaryDay;
  final bool salaryIsFlexible;
  final List<String> salaryCreditedMonths;
  final List<SalaryCreditLog> salaryCreditLogs;
  final double currentBankBalance;
  final double monthlySavingsTarget;

  const FinanceProfile({
    required this.id,
    this.userId,
    required this.ownerName,
    required this.currency,
    required this.currencySymbol,
    required this.currentSalary,
    required this.salaryDay,
    required this.salaryIsFlexible,
    required this.salaryCreditedMonths,
    required this.salaryCreditLogs,
    required this.currentBankBalance,
    required this.monthlySavingsTarget,
  });

  factory FinanceProfile.fromJson(Map<String, dynamic> json) => FinanceProfile(
        id: _asString(json['_id'] ?? json['id']),
        userId: json['userId']?.toString(),
        ownerName: _asString(json['ownerName'], 'Personal Vault'),
        currency: _asString(json['currency'], 'INR'),
        currencySymbol: _asString(json['currencySymbol'], '₹'),
        currentSalary: _asDouble(json['currentSalary']),
        salaryDay: _asInt(json['salaryDay'], 5),
        salaryIsFlexible: json['salaryIsFlexible'] == null
            ? true
            : _asBool(json['salaryIsFlexible'], true),
        salaryCreditedMonths: ((json['salaryCreditedMonths'] as List?) ?? [])
            .map((e) => e.toString())
            .toList(),
        salaryCreditLogs: ((json['salaryCreditLogs'] as List?) ?? [])
            .map((e) => SalaryCreditLog.fromJson(e as Map<String, dynamic>))
            .toList(),
        currentBankBalance: _asDouble(json['currentBankBalance']),
        monthlySavingsTarget: _asDouble(json['monthlySavingsTarget']),
      );
}

class EmiPaymentRecord {
  final String date;
  final String month;
  final double amount;
  final double principalPaid;
  final double interestPaid;

  const EmiPaymentRecord({
    required this.date,
    required this.month,
    required this.amount,
    required this.principalPaid,
    required this.interestPaid,
  });

  factory EmiPaymentRecord.fromJson(Map<String, dynamic> json) =>
      EmiPaymentRecord(
        date: _asString(json['date']),
        month: _asString(json['month']),
        amount: _asDouble(json['amount']),
        principalPaid: _asDouble(json['principalPaid']),
        interestPaid: _asDouble(json['interestPaid']),
      );
}

class Emi {
  final String id;
  final String title;
  final String lender;
  final double monthlyAmount;
  final int totalMonths;
  final int remainingMonths;
  final int dueDay;
  final bool paidCurrentMonth;
  final bool active;
  final double interestRateAnnual;
  final double principalAmount;
  final List<EmiPaymentRecord> paymentHistory;

  const Emi({
    required this.id,
    required this.title,
    required this.lender,
    required this.monthlyAmount,
    required this.totalMonths,
    required this.remainingMonths,
    required this.dueDay,
    required this.paidCurrentMonth,
    required this.active,
    required this.interestRateAnnual,
    required this.principalAmount,
    required this.paymentHistory,
  });

  factory Emi.fromJson(Map<String, dynamic> json) => Emi(
        id: _asString(json['_id'] ?? json['id']),
        title: _asString(json['title']),
        lender: _asString(json['lender']),
        monthlyAmount: _asDouble(json['monthlyAmount']),
        totalMonths: _asInt(json['totalMonths'], 12),
        remainingMonths: _asInt(json['remainingMonths'], 12),
        dueDay: _asInt(json['dueDay'], 5),
        paidCurrentMonth: _asBool(json['paidCurrentMonth']),
        active: json['active'] == null ? true : _asBool(json['active'], true),
        interestRateAnnual: _asDouble(json['interestRateAnnual']),
        principalAmount: _asDouble(json['principalAmount']),
        paymentHistory: ((json['paymentHistory'] as List?) ?? [])
            .map((e) => EmiPaymentRecord.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}

class Bill {
  final String id;
  final String title;
  final String category;
  final double amount;
  final int dueDay;
  final bool paidCurrentMonth;
  final bool autopay;

  const Bill({
    required this.id,
    required this.title,
    required this.category,
    required this.amount,
    required this.dueDay,
    required this.paidCurrentMonth,
    required this.autopay,
  });

  factory Bill.fromJson(Map<String, dynamic> json) => Bill(
        id: _asString(json['_id'] ?? json['id']),
        title: _asString(json['title']),
        category: _asString(json['category'], 'Utility'),
        amount: _asDouble(json['amount']),
        dueDay: _asInt(json['dueDay']),
        paidCurrentMonth: _asBool(json['paidCurrentMonth']),
        autopay: _asBool(json['autopay']),
      );
}

class WhatsAppSessionStatus {
  final String status; // DISCONNECTED | CONNECTING | QR_READY | CONNECTED
  final String phoneNumber;
  final String displayName;
  final String? qrDataUrl;
  final String lastError;
  final String? connectedAt;

  const WhatsAppSessionStatus({
    required this.status,
    required this.phoneNumber,
    required this.displayName,
    this.qrDataUrl,
    required this.lastError,
    this.connectedAt,
  });

  factory WhatsAppSessionStatus.fromJson(Map<String, dynamic> json) =>
      WhatsAppSessionStatus(
        status: _asString(json['status'], 'DISCONNECTED'),
        phoneNumber: _asString(json['phoneNumber']),
        displayName: _asString(json['displayName']),
        qrDataUrl: json['qrDataUrl']?.toString(),
        lastError: _asString(json['lastError']),
        connectedAt: json['connectedAt']?.toString(),
      );
}

class WhatsAppDeliveryResult {
  final bool attempted;
  final bool sent;
  final String status; // SENT | NOT_LINKED | INVALID_NUMBER | FAILED | SKIPPED
  final String? messageId;
  final String? recipientNumber;
  final String? error;

  const WhatsAppDeliveryResult({
    required this.attempted,
    required this.sent,
    required this.status,
    this.messageId,
    this.recipientNumber,
    this.error,
  });

  factory WhatsAppDeliveryResult.fromJson(Map<String, dynamic> json) =>
      WhatsAppDeliveryResult(
        attempted: _asBool(json['attempted']),
        sent: _asBool(json['sent']),
        status: _asString(json['status'], 'SKIPPED'),
        messageId: json['messageId']?.toString(),
        recipientNumber: json['recipientNumber']?.toString(),
        error: json['error']?.toString(),
      );
}

class DebtPaymentHistoryItem {
  final String date;
  final double amount;
  final double paidTotalAfter;
  final double remainingAfter;
  final String receiptRef;
  final String transactionId;
  final String paymentMethod;
  final String paymentApp;
  final String proofImageDataUrl;
  final String whatsappStatus;
  final String? whatsappError;

  const DebtPaymentHistoryItem({
    required this.date,
    required this.amount,
    required this.paidTotalAfter,
    required this.remainingAfter,
    required this.receiptRef,
    this.transactionId = '',
    this.paymentMethod = '',
    this.paymentApp = '',
    this.proofImageDataUrl = '',
    this.whatsappStatus = 'SKIPPED',
    this.whatsappError,
  });

  factory DebtPaymentHistoryItem.fromJson(Map<String, dynamic> json) =>
      DebtPaymentHistoryItem(
        date: _asString(json['date']),
        amount: _asDouble(json['amount']),
        paidTotalAfter: _asDouble(json['paidTotalAfter']),
        remainingAfter: _asDouble(json['remainingAfter']),
        receiptRef: _asString(json['receiptRef']),
        transactionId: _asString(json['transactionId']),
        paymentMethod: _asString(json['paymentMethod']),
        paymentApp: _asString(json['paymentApp']),
        proofImageDataUrl: _asString(json['proofImageDataUrl']),
        whatsappStatus: _asString(json['whatsappStatus'], 'SKIPPED'),
        whatsappError: json['whatsappError']?.toString(),
      );
}

class AnalyzedReceiptData {
  final double? amount;
  final String transactionId;
  final String paymentMethod;
  final String paymentApp;
  final String paymentDate;
  final String payeeName;
  final String rawTextPreview;
  final String source;

  const AnalyzedReceiptData({
    this.amount,
    required this.transactionId,
    required this.paymentMethod,
    required this.paymentApp,
    required this.paymentDate,
    required this.payeeName,
    required this.rawTextPreview,
    required this.source,
  });

  factory AnalyzedReceiptData.fromJson(Map<String, dynamic> json) =>
      AnalyzedReceiptData(
        amount: json['amount'] == null ? null : _asDouble(json['amount']),
        transactionId: _asString(json['transactionId']),
        paymentMethod: _asString(json['paymentMethod'], 'UPI'),
        paymentApp: _asString(json['paymentApp']),
        paymentDate: _asString(json['paymentDate']),
        payeeName: _asString(json['payeeName']),
        rawTextPreview: _asString(json['rawTextPreview']),
        source: _asString(json['source'], 'ocr'),
      );
}

class Debt {
  final String id;
  final String personOrEntity;
  final String direction; // OWED | LENT
  final double totalAmount;
  final double paidAmount;
  final String dueDate;
  final String note;
  final String whatsappNumber;
  final bool autoSendWhatsappReceipt;
  final List<DebtPaymentHistoryItem> paymentHistory;
  final DebtPaymentHistoryItem? lastPayment;
  final WhatsAppDeliveryResult? lastReceiptDelivery;
  final String status; // ACTIVE | SETTLED

  const Debt({
    required this.id,
    required this.personOrEntity,
    required this.direction,
    required this.totalAmount,
    required this.paidAmount,
    required this.dueDate,
    required this.note,
    this.whatsappNumber = '',
    this.autoSendWhatsappReceipt = true,
    this.paymentHistory = const [],
    this.lastPayment,
    this.lastReceiptDelivery,
    required this.status,
  });

  factory Debt.fromJson(Map<String, dynamic> json) => Debt(
        id: _asString(json['_id'] ?? json['id']),
        personOrEntity: _asString(json['personOrEntity']),
        direction: _asString(json['direction'], 'OWED'),
        totalAmount: _asDouble(json['totalAmount']),
        paidAmount: _asDouble(json['paidAmount']),
        dueDate: _asString(json['dueDate']),
        note: _asString(json['note']),
        whatsappNumber: _asString(json['whatsappNumber']),
        autoSendWhatsappReceipt: json['autoSendWhatsappReceipt'] == null
            ? true
            : _asBool(json['autoSendWhatsappReceipt'], true),
        paymentHistory: ((json['paymentHistory'] as List?) ?? [])
            .whereType<Map>()
            .map((e) =>
                DebtPaymentHistoryItem.fromJson(e.cast<String, dynamic>()))
            .toList(),
        lastPayment: json['lastPayment'] is Map
            ? DebtPaymentHistoryItem.fromJson(
                (json['lastPayment'] as Map).cast<String, dynamic>())
            : null,
        lastReceiptDelivery: json['lastReceiptDelivery'] is Map
            ? WhatsAppDeliveryResult.fromJson(
                (json['lastReceiptDelivery'] as Map).cast<String, dynamic>())
            : null,
        status: _asString(json['status'], 'ACTIVE'),
      );
}

class HomeAllowance {
  final String id;
  final String recipient;
  final double amount;
  final String frequency; // MONTHLY | BI_MONTHLY | EVERY_3_MONTHS | CUSTOM | ONE_TIME
  final int intervalMonths;
  final String month;
  final bool sentThisMonth;
  final String note;

  const HomeAllowance({
    required this.id,
    required this.recipient,
    required this.amount,
    required this.frequency,
    required this.intervalMonths,
    required this.month,
    required this.sentThisMonth,
    required this.note,
  });

  factory HomeAllowance.fromJson(Map<String, dynamic> json) => HomeAllowance(
        id: _asString(json['_id'] ?? json['id']),
        recipient: _asString(json['recipient']),
        amount: _asDouble(json['amount']),
        frequency: _asString(json['frequency'], 'MONTHLY'),
        intervalMonths: _asInt(json['intervalMonths'], 1),
        month: _asString(json['month']),
        sentThisMonth: _asBool(json['sentThisMonth']),
        note: _asString(json['note']),
      );
}

class Expense {
  final String id;
  final String title;
  final String category;
  final double amount;
  final String date;
  final String month;
  final String paymentMethod; // UPI | CASH | CARD | BANK
  final bool deductedFromBalance;
  final String note;

  const Expense({
    required this.id,
    required this.title,
    required this.category,
    required this.amount,
    required this.date,
    required this.month,
    required this.paymentMethod,
    required this.deductedFromBalance,
    required this.note,
  });

  factory Expense.fromJson(Map<String, dynamic> json) => Expense(
        id: _asString(json['_id'] ?? json['id']),
        title: _asString(json['title']),
        category: _asString(json['category'], 'Other'),
        amount: _asDouble(json['amount']),
        date: _asString(json['date']),
        month: _asString(json['month']),
        paymentMethod: _asString(json['paymentMethod'], 'UPI'),
        deductedFromBalance: json['deductedFromBalance'] == null
            ? true
            : _asBool(json['deductedFromBalance'], true),
        note: _asString(json['note']),
      );
}

class Earning {
  final String id;
  final String title;
  final String category;
  final double amount;
  final String date;
  final String month;
  final String paymentMethod;
  final bool creditedToBalance;
  final String note;

  const Earning({
    required this.id,
    required this.title,
    required this.category,
    required this.amount,
    required this.date,
    required this.month,
    required this.paymentMethod,
    required this.creditedToBalance,
    required this.note,
  });

  factory Earning.fromJson(Map<String, dynamic> json) => Earning(
        id: _asString(json['_id'] ?? json['id']),
        title: _asString(json['title']),
        category: _asString(json['category'], 'UPI Cashback'),
        amount: _asDouble(json['amount']),
        date: _asString(json['date']),
        month: _asString(json['month']),
        paymentMethod: _asString(json['paymentMethod'], 'UPI'),
        creditedToBalance: json['creditedToBalance'] == null
            ? true
            : _asBool(json['creditedToBalance'], true),
        note: _asString(json['note']),
      );
}

class SavingsGoal {
  final String id;
  final String title;
  final double targetAmount;
  final double savedAmount;
  final String targetDate;
  final String priority; // HIGH | MEDIUM | LOW
  final bool isEmergencyFund;
  final String note;

  const SavingsGoal({
    required this.id,
    required this.title,
    required this.targetAmount,
    required this.savedAmount,
    required this.targetDate,
    required this.priority,
    required this.isEmergencyFund,
    required this.note,
  });

  factory SavingsGoal.fromJson(Map<String, dynamic> json) => SavingsGoal(
        id: _asString(json['_id'] ?? json['id']),
        title: _asString(json['title']),
        targetAmount: _asDouble(json['targetAmount']),
        savedAmount: _asDouble(json['savedAmount']),
        targetDate: _asString(json['targetDate']),
        priority: _asString(json['priority'], 'HIGH'),
        isEmergencyFund: _asBool(json['isEmergencyFund']),
        note: _asString(json['note']),
      );
}

class AssetItem {
  final String id;
  final String name;
  final String category; // CASH | BANK | INVESTMENT | GOLD | PROPERTY | OTHER
  final double value;
  final String note;

  const AssetItem({
    required this.id,
    required this.name,
    required this.category,
    required this.value,
    required this.note,
  });

  factory AssetItem.fromJson(Map<String, dynamic> json) => AssetItem(
        id: _asString(json['_id'] ?? json['id']),
        name: _asString(json['name']),
        category: _asString(json['category'], 'INVESTMENT'),
        value: _asDouble(json['value']),
        note: _asString(json['note']),
      );
}

class DashboardSummary {
  final double currentSalary;
  final bool salaryCreditedThisMonth;
  final String? salaryCreditedDate;
  final double expectedSalaryIncoming;
  final double preSalaryEmiDue;
  final double currentBankBalance;
  final double monthlySavingsTarget;
  final double totalMonthlyEmi;
  final double paidMonthlyEmi;
  final double pendingMonthlyEmi;
  final double totalMonthlyBills;
  final double paidMonthlyBills;
  final double pendingMonthlyBills;
  final double totalDebtOwed;
  final double totalDebtLent;
  final double totalHomeAllowance;
  final double sentHomeAllowance;
  final double pendingHomeAllowance;
  final double totalMonthExpenses;
  final Map<String, double> expensesByCategory;
  final double totalMonthEarnings;
  final Map<String, double> earningsByCategory;
  final double totalOutflow;
  final double projectedMonthlySavings;
  final double savingsRatePercent;
  final double totalGoalSaved;
  final double totalGoalTarget;

  const DashboardSummary({
    required this.currentSalary,
    required this.salaryCreditedThisMonth,
    this.salaryCreditedDate,
    required this.expectedSalaryIncoming,
    required this.preSalaryEmiDue,
    required this.currentBankBalance,
    required this.monthlySavingsTarget,
    required this.totalMonthlyEmi,
    required this.paidMonthlyEmi,
    required this.pendingMonthlyEmi,
    required this.totalMonthlyBills,
    required this.paidMonthlyBills,
    required this.pendingMonthlyBills,
    required this.totalDebtOwed,
    required this.totalDebtLent,
    required this.totalHomeAllowance,
    required this.sentHomeAllowance,
    required this.pendingHomeAllowance,
    required this.totalMonthExpenses,
    required this.expensesByCategory,
    required this.totalMonthEarnings,
    required this.earningsByCategory,
    required this.totalOutflow,
    required this.projectedMonthlySavings,
    required this.savingsRatePercent,
    required this.totalGoalSaved,
    required this.totalGoalTarget,
  });

  factory DashboardSummary.fromJson(Map<String, dynamic> json) {
    final expMap = <String, double>{};
    if (json['expensesByCategory'] is Map) {
      (json['expensesByCategory'] as Map).forEach((k, v) {
        expMap[k.toString()] = _asDouble(v);
      });
    }
    final earnMap = <String, double>{};
    if (json['earningsByCategory'] is Map) {
      (json['earningsByCategory'] as Map).forEach((k, v) {
        earnMap[k.toString()] = _asDouble(v);
      });
    }
    return DashboardSummary(
      currentSalary: _asDouble(json['currentSalary']),
      salaryCreditedThisMonth: _asBool(json['salaryCreditedThisMonth']),
      salaryCreditedDate: json['salaryCreditedDate']?.toString(),
      expectedSalaryIncoming: _asDouble(json['expectedSalaryIncoming']),
      preSalaryEmiDue: _asDouble(json['preSalaryEmiDue']),
      currentBankBalance: _asDouble(json['currentBankBalance']),
      monthlySavingsTarget: _asDouble(json['monthlySavingsTarget']),
      totalMonthlyEmi: _asDouble(json['totalMonthlyEmi']),
      paidMonthlyEmi: _asDouble(json['paidMonthlyEmi']),
      pendingMonthlyEmi: _asDouble(json['pendingMonthlyEmi']),
      totalMonthlyBills: _asDouble(json['totalMonthlyBills']),
      paidMonthlyBills: _asDouble(json['paidMonthlyBills']),
      pendingMonthlyBills: _asDouble(json['pendingMonthlyBills']),
      totalDebtOwed: _asDouble(json['totalDebtOwed']),
      totalDebtLent: _asDouble(json['totalDebtLent']),
      totalHomeAllowance: _asDouble(json['totalHomeAllowance']),
      sentHomeAllowance: _asDouble(json['sentHomeAllowance']),
      pendingHomeAllowance: _asDouble(json['pendingHomeAllowance']),
      totalMonthExpenses: _asDouble(json['totalMonthExpenses']),
      expensesByCategory: expMap,
      totalMonthEarnings: _asDouble(json['totalMonthEarnings']),
      earningsByCategory: earnMap,
      totalOutflow: _asDouble(json['totalOutflow']),
      projectedMonthlySavings: _asDouble(json['projectedMonthlySavings']),
      savingsRatePercent: _asDouble(json['savingsRatePercent']),
      totalGoalSaved: _asDouble(json['totalGoalSaved']),
      totalGoalTarget: _asDouble(json['totalGoalTarget']),
    );
  }
}

class DashboardData {
  final String month;
  final FinanceProfile profile;
  final List<CategoryItem> categories;
  final List<Emi> emis;
  final List<Bill> bills;
  final List<Debt> debts;
  final List<HomeAllowance> homeAllowances;
  final List<Expense> expenses;
  final List<Earning> earnings;
  final List<SavingsGoal> savingsGoals;
  final DashboardSummary summary;

  const DashboardData({
    required this.month,
    required this.profile,
    required this.categories,
    required this.emis,
    required this.bills,
    required this.debts,
    required this.homeAllowances,
    required this.expenses,
    required this.earnings,
    required this.savingsGoals,
    required this.summary,
  });

  factory DashboardData.fromJson(Map<String, dynamic> json) => DashboardData(
        month: _asString(json['month']),
        profile: FinanceProfile.fromJson(
            (json['profile'] as Map<String, dynamic>?) ?? const {}),
        categories: ((json['categories'] as List?) ?? [])
            .map((e) => CategoryItem.fromJson(e as Map<String, dynamic>))
            .toList(),
        emis: ((json['emis'] as List?) ?? [])
            .map((e) => Emi.fromJson(e as Map<String, dynamic>))
            .toList(),
        bills: ((json['bills'] as List?) ?? [])
            .map((e) => Bill.fromJson(e as Map<String, dynamic>))
            .toList(),
        debts: ((json['debts'] as List?) ?? [])
            .map((e) => Debt.fromJson(e as Map<String, dynamic>))
            .toList(),
        homeAllowances: ((json['homeAllowances'] as List?) ?? [])
            .map((e) => HomeAllowance.fromJson(e as Map<String, dynamic>))
            .toList(),
        expenses: ((json['expenses'] as List?) ?? [])
            .map((e) => Expense.fromJson(e as Map<String, dynamic>))
            .toList(),
        earnings: ((json['earnings'] as List?) ?? [])
            .map((e) => Earning.fromJson(e as Map<String, dynamic>))
            .toList(),
        savingsGoals: ((json['savingsGoals'] as List?) ?? [])
            .map((e) => SavingsGoal.fromJson(e as Map<String, dynamic>))
            .toList(),
        summary: DashboardSummary.fromJson(
            (json['summary'] as Map<String, dynamic>?) ?? const {}),
      );
}

// Intelligence Data Models
class EarlyRepaymentScenario {
  final String label;
  final double extraMonthly;
  final int newMonthsToPayoff;
  final int monthsSaved;
  final double interestSaved;
  final String completionMonth;

  const EarlyRepaymentScenario({
    required this.label,
    required this.extraMonthly,
    required this.newMonthsToPayoff,
    required this.monthsSaved,
    required this.interestSaved,
    required this.completionMonth,
  });

  factory EarlyRepaymentScenario.fromJson(Map<String, dynamic> json) =>
      EarlyRepaymentScenario(
        label: _asString(json['label']),
        extraMonthly: _asDouble(json['extraMonthly']),
        newMonthsToPayoff: _asInt(json['newMonthsToPayoff']),
        monthsSaved: _asInt(json['monthsSaved']),
        interestSaved: _asDouble(json['interestSaved']),
        completionMonth: _asString(json['completionMonth']),
      );
}

class LoanAnalytics {
  final String id;
  final String title;
  final String lender;
  final double monthlyAmount;
  final int totalMonths;
  final int remainingMonths;
  final int dueDay;
  final bool paidCurrentMonth;
  final double interestRateAnnual;
  final double principalAmount;
  final double estimatedPrincipalLeft;
  final double estimatedInterestLeft;
  final double totalPayableRemaining;
  final double principalSharePercent;
  final double interestSharePercent;
  final String predictedCompletionMonth;
  final List<EmiPaymentRecord> paymentHistory;
  final List<EarlyRepaymentScenario> earlyRepaymentScenarios;

  const LoanAnalytics({
    required this.id,
    required this.title,
    required this.lender,
    required this.monthlyAmount,
    required this.totalMonths,
    required this.remainingMonths,
    required this.dueDay,
    required this.paidCurrentMonth,
    required this.interestRateAnnual,
    required this.principalAmount,
    required this.estimatedPrincipalLeft,
    required this.estimatedInterestLeft,
    required this.totalPayableRemaining,
    required this.principalSharePercent,
    required this.interestSharePercent,
    required this.predictedCompletionMonth,
    required this.paymentHistory,
    required this.earlyRepaymentScenarios,
  });

  factory LoanAnalytics.fromJson(Map<String, dynamic> json) => LoanAnalytics(
        id: _asString(json['id'] ?? json['_id']),
        title: _asString(json['title']),
        lender: _asString(json['lender']),
        monthlyAmount: _asDouble(json['monthlyAmount']),
        totalMonths: _asInt(json['totalMonths']),
        remainingMonths: _asInt(json['remainingMonths']),
        dueDay: _asInt(json['dueDay']),
        paidCurrentMonth: _asBool(json['paidCurrentMonth']),
        interestRateAnnual: _asDouble(json['interestRateAnnual']),
        principalAmount: _asDouble(json['principalAmount']),
        estimatedPrincipalLeft: _asDouble(json['estimatedPrincipalLeft']),
        estimatedInterestLeft: _asDouble(json['estimatedInterestLeft']),
        totalPayableRemaining: _asDouble(json['totalPayableRemaining']),
        principalSharePercent: _asDouble(json['principalSharePercent']),
        interestSharePercent: _asDouble(json['interestSharePercent']),
        predictedCompletionMonth: _asString(json['predictedCompletionMonth']),
        paymentHistory: ((json['paymentHistory'] as List?) ?? [])
            .map((e) => EmiPaymentRecord.fromJson(e as Map<String, dynamic>))
            .toList(),
        earlyRepaymentScenarios:
            ((json['earlyRepaymentScenarios'] as List?) ?? [])
                .map((e) => EarlyRepaymentScenario.fromJson(
                    e as Map<String, dynamic>))
                .toList(),
      );
}

class NetWorthHistoryPoint {
  final String month;
  final double netWorth;
  final double totalAssets;
  final double totalLiabilities;
  final double bankBalance;

  const NetWorthHistoryPoint({
    required this.month,
    required this.netWorth,
    required this.totalAssets,
    required this.totalLiabilities,
    required this.bankBalance,
  });

  factory NetWorthHistoryPoint.fromJson(Map<String, dynamic> json) =>
      NetWorthHistoryPoint(
        month: _asString(json['month']),
        netWorth: _asDouble(json['netWorth']),
        totalAssets: _asDouble(json['totalAssets']),
        totalLiabilities: _asDouble(json['totalLiabilities']),
        bankBalance: _asDouble(json['bankBalance']),
      );
}

class NetWorthSummary {
  final double bankBalance;
  final double assetsTotal;
  final Map<String, double> assetsByCategory;
  final double receivables;
  final double goalReserves;
  final double totalAssets;
  final double debtOwed;
  final double loanOutstanding;
  final double totalLiabilities;
  final double netWorth;
  final double monthlyGrowthAmount;
  final double monthlyGrowthPercent;
  final List<NetWorthHistoryPoint> history;

  const NetWorthSummary({
    required this.bankBalance,
    required this.assetsTotal,
    required this.assetsByCategory,
    required this.receivables,
    required this.goalReserves,
    required this.totalAssets,
    required this.debtOwed,
    required this.loanOutstanding,
    required this.totalLiabilities,
    required this.netWorth,
    required this.monthlyGrowthAmount,
    required this.monthlyGrowthPercent,
    required this.history,
  });

  factory NetWorthSummary.fromJson(Map<String, dynamic> json) {
    final byCat = <String, double>{};
    if (json['assetsByCategory'] is Map) {
      (json['assetsByCategory'] as Map).forEach((k, v) {
        byCat[k.toString()] = _asDouble(v);
      });
    }
    return NetWorthSummary(
      bankBalance: _asDouble(json['bankBalance']),
      assetsTotal: _asDouble(json['assetsTotal']),
      assetsByCategory: byCat,
      receivables: _asDouble(json['receivables']),
      goalReserves: _asDouble(json['goalReserves']),
      totalAssets: _asDouble(json['totalAssets']),
      debtOwed: _asDouble(json['debtOwed']),
      loanOutstanding: _asDouble(json['loanOutstanding']),
      totalLiabilities: _asDouble(json['totalLiabilities']),
      netWorth: _asDouble(json['netWorth']),
      monthlyGrowthAmount: _asDouble(json['monthlyGrowthAmount']),
      monthlyGrowthPercent: _asDouble(json['monthlyGrowthPercent']),
      history: ((json['history'] as List?) ?? [])
          .map((e) => NetWorthHistoryPoint.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

class DailyReportItem {
  final String date;
  final int day;
  final double amount;
  final int count;

  const DailyReportItem({
    required this.date,
    required this.day,
    required this.amount,
    required this.count,
  });

  factory DailyReportItem.fromJson(Map<String, dynamic> json) =>
      DailyReportItem(
        date: _asString(json['date']),
        day: _asInt(json['day']),
        amount: _asDouble(json['amount']),
        count: _asInt(json['count']),
      );
}

class WeeklyReportItem {
  final String label;
  final double amount;
  final int count;

  const WeeklyReportItem({
    required this.label,
    required this.amount,
    required this.count,
  });

  factory WeeklyReportItem.fromJson(Map<String, dynamic> json) =>
      WeeklyReportItem(
        label: _asString(json['label']),
        amount: _asDouble(json['amount']),
        count: _asInt(json['count']),
      );
}

class MonthlyReportItem {
  final String month;
  final double total;
  final int count;
  final double changePercent;

  const MonthlyReportItem({
    required this.month,
    required this.total,
    required this.count,
    required this.changePercent,
  });

  factory MonthlyReportItem.fromJson(Map<String, dynamic> json) =>
      MonthlyReportItem(
        month: _asString(json['month']),
        total: _asDouble(json['total']),
        count: _asInt(json['count']),
        changePercent: _asDouble(json['changePercent']),
      );
}

class CategoryComparisonItem {
  final String category;
  final double currentAmount;
  final double previousAmount;
  final double sharePercent;
  final double changePercent;

  const CategoryComparisonItem({
    required this.category,
    required this.currentAmount,
    required this.previousAmount,
    required this.sharePercent,
    required this.changePercent,
  });

  factory CategoryComparisonItem.fromJson(Map<String, dynamic> json) =>
      CategoryComparisonItem(
        category: _asString(json['category']),
        currentAmount: _asDouble(json['currentAmount']),
        previousAmount: _asDouble(json['previousAmount']),
        sharePercent: _asDouble(json['sharePercent']),
        changePercent: _asDouble(json['changePercent']),
      );
}

class AnomalyItem {
  final String id;
  final String type;
  final String title;
  final String category;
  final double amount;
  final double baselineAmount;
  final String severity;
  final String reason;

  const AnomalyItem({
    required this.id,
    required this.type,
    required this.title,
    required this.category,
    required this.amount,
    required this.baselineAmount,
    required this.severity,
    required this.reason,
  });

  factory AnomalyItem.fromJson(Map<String, dynamic> json) => AnomalyItem(
        id: _asString(json['id']),
        type: _asString(json['type']),
        title: _asString(json['title']),
        category: _asString(json['category']),
        amount: _asDouble(json['amount']),
        baselineAmount: _asDouble(json['baselineAmount']),
        severity: _asString(json['severity'], 'MEDIUM'),
        reason: _asString(json['reason']),
      );
}

class AnalyticsSummary {
  final double totalThisMonth;
  final double totalPrevMonth;
  final double momChangePercent;
  final double monthlyAverageTotal;
  final double avgDailySpend;
  final List<DailyReportItem> dailyReport;
  final List<WeeklyReportItem> weeklyReport;
  final List<MonthlyReportItem> monthlyReport;
  final List<CategoryComparisonItem> categoryComparison;
  final List<CategoryComparisonItem> topCategories;
  final List<AnomalyItem> anomalies;

  const AnalyticsSummary({
    required this.totalThisMonth,
    required this.totalPrevMonth,
    required this.momChangePercent,
    required this.monthlyAverageTotal,
    required this.avgDailySpend,
    required this.dailyReport,
    required this.weeklyReport,
    required this.monthlyReport,
    required this.categoryComparison,
    required this.topCategories,
    required this.anomalies,
  });

  factory AnalyticsSummary.fromJson(Map<String, dynamic> json) =>
      AnalyticsSummary(
        totalThisMonth: _asDouble(json['totalThisMonth']),
        totalPrevMonth: _asDouble(json['totalPrevMonth']),
        momChangePercent: _asDouble(json['momChangePercent']),
        monthlyAverageTotal: _asDouble(json['monthlyAverageTotal']),
        avgDailySpend: _asDouble(json['avgDailySpend']),
        dailyReport: ((json['dailyReport'] as List?) ?? [])
            .map((e) => DailyReportItem.fromJson(e as Map<String, dynamic>))
            .toList(),
        weeklyReport: ((json['weeklyReport'] as List?) ?? [])
            .map((e) => WeeklyReportItem.fromJson(e as Map<String, dynamic>))
            .toList(),
        monthlyReport: ((json['monthlyReport'] as List?) ?? [])
            .map((e) => MonthlyReportItem.fromJson(e as Map<String, dynamic>))
            .toList(),
        categoryComparison: ((json['categoryComparison'] as List?) ?? [])
            .map((e) =>
                CategoryComparisonItem.fromJson(e as Map<String, dynamic>))
            .toList(),
        topCategories: ((json['topCategories'] as List?) ?? [])
            .map((e) =>
                CategoryComparisonItem.fromJson(e as Map<String, dynamic>))
            .toList(),
        anomalies: ((json['anomalies'] as List?) ?? [])
            .map((e) => AnomalyItem.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}

class GoalPlannerItem {
  final String id;
  final String title;
  final String priority;
  final bool isEmergencyFund;
  final double targetAmount;
  final double savedAmount;
  final double remainingAmount;
  final String targetDate;
  final int? monthsToTargetDate;
  final double? requiredMonthlyContribution;
  final double recommendedMonthlyAllocation;
  final int? predictedMonthsAtCurrentPace;
  final String? predictedCompletionMonth;
  final bool onTrack;

  const GoalPlannerItem({
    required this.id,
    required this.title,
    required this.priority,
    required this.isEmergencyFund,
    required this.targetAmount,
    required this.savedAmount,
    required this.remainingAmount,
    required this.targetDate,
    this.monthsToTargetDate,
    this.requiredMonthlyContribution,
    required this.recommendedMonthlyAllocation,
    this.predictedMonthsAtCurrentPace,
    this.predictedCompletionMonth,
    required this.onTrack,
  });

  factory GoalPlannerItem.fromJson(Map<String, dynamic> json) =>
      GoalPlannerItem(
        id: _asString(json['id']),
        title: _asString(json['title']),
        priority: _asString(json['priority'], 'HIGH'),
        isEmergencyFund: _asBool(json['isEmergencyFund']),
        targetAmount: _asDouble(json['targetAmount']),
        savedAmount: _asDouble(json['savedAmount']),
        remainingAmount: _asDouble(json['remainingAmount']),
        targetDate: _asString(json['targetDate']),
        monthsToTargetDate: json['monthsToTargetDate'] != null
            ? _asInt(json['monthsToTargetDate'])
            : null,
        requiredMonthlyContribution:
            json['requiredMonthlyContribution'] != null
                ? _asDouble(json['requiredMonthlyContribution'])
                : null,
        recommendedMonthlyAllocation:
            _asDouble(json['recommendedMonthlyAllocation']),
        predictedMonthsAtCurrentPace:
            json['predictedMonthsAtCurrentPace'] != null
                ? _asInt(json['predictedMonthsAtCurrentPace'])
                : null,
        predictedCompletionMonth:
            json['predictedCompletionMonth']?.toString(),
        onTrack: _asBool(json['onTrack']),
      );
}

class SavingsRecommendationItem {
  final String title;
  final double impactAmount;
  final String detail;
  final String priority;

  const SavingsRecommendationItem({
    required this.title,
    required this.impactAmount,
    required this.detail,
    required this.priority,
  });

  factory SavingsRecommendationItem.fromJson(Map<String, dynamic> json) =>
      SavingsRecommendationItem(
        title: _asString(json['title']),
        impactAmount: _asDouble(json['impactAmount']),
        detail: _asString(json['detail']),
        priority: _asString(json['priority'], 'MEDIUM'),
      );
}

class SavingsPlannerSummary {
  final double monthlySurplus;
  final double essentialMonthlyNeed;
  final int recommendedEmergencyMonths;
  final double emergencyTargetAmount;
  final double emergencyGoalSaved;
  final double totalLiquidSafetyNet;
  final double liquidCoverageMonths;
  final List<GoalPlannerItem> goals;
  final List<SavingsRecommendationItem> recommendations;

  const SavingsPlannerSummary({
    required this.monthlySurplus,
    required this.essentialMonthlyNeed,
    required this.recommendedEmergencyMonths,
    required this.emergencyTargetAmount,
    required this.emergencyGoalSaved,
    required this.totalLiquidSafetyNet,
    required this.liquidCoverageMonths,
    required this.goals,
    required this.recommendations,
  });

  factory SavingsPlannerSummary.fromJson(Map<String, dynamic> json) =>
      SavingsPlannerSummary(
        monthlySurplus: _asDouble(json['monthlySurplus']),
        essentialMonthlyNeed: _asDouble(json['essentialMonthlyNeed']),
        recommendedEmergencyMonths: _asInt(json['recommendedEmergencyMonths'], 6),
        emergencyTargetAmount: _asDouble(json['emergencyTargetAmount']),
        emergencyGoalSaved: _asDouble(json['emergencyGoalSaved']),
        totalLiquidSafetyNet: _asDouble(json['totalLiquidSafetyNet']),
        liquidCoverageMonths: _asDouble(json['liquidCoverageMonths']),
        goals: ((json['goals'] as List?) ?? [])
            .map((e) => GoalPlannerItem.fromJson(e as Map<String, dynamic>))
            .toList(),
        recommendations: ((json['recommendations'] as List?) ?? [])
            .map((e) =>
                SavingsRecommendationItem.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}

class DebtManagerSummary {
  final double totalLoanOutstanding;
  final double totalMonthlyEmi;
  final double totalRemainingInterest;
  final double totalRemainingPrincipal;
  final double debtToIncomePercent;
  final List<LoanAnalytics> loans;

  const DebtManagerSummary({
    required this.totalLoanOutstanding,
    required this.totalMonthlyEmi,
    required this.totalRemainingInterest,
    required this.totalRemainingPrincipal,
    required this.debtToIncomePercent,
    required this.loans,
  });

  factory DebtManagerSummary.fromJson(Map<String, dynamic> json) =>
      DebtManagerSummary(
        totalLoanOutstanding: _asDouble(json['totalLoanOutstanding']),
        totalMonthlyEmi: _asDouble(json['totalMonthlyEmi']),
        totalRemainingInterest: _asDouble(json['totalRemainingInterest']),
        totalRemainingPrincipal: _asDouble(json['totalRemainingPrincipal']),
        debtToIncomePercent: _asDouble(json['debtToIncomePercent']),
        loans: ((json['loans'] as List?) ?? [])
            .map((e) => LoanAnalytics.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}

class UpcomingDeductionItem {
  final String id;
  final String type; // EMI | BILL | HOME
  final String title;
  final int? dueDay;
  final String? scheduleType;
  final String? phase; // PRE_SALARY | POST_SALARY
  final double amount;

  const UpcomingDeductionItem({
    required this.id,
    required this.type,
    required this.title,
    this.dueDay,
    this.scheduleType,
    this.phase,
    required this.amount,
  });

  factory UpcomingDeductionItem.fromJson(Map<String, dynamic> json) =>
      UpcomingDeductionItem(
        id: _asString(json['id']),
        type: _asString(json['type']),
        title: _asString(json['title']),
        dueDay: json['dueDay'] != null ? _asInt(json['dueDay']) : null,
        scheduleType: json['scheduleType']?.toString(),
        phase: json['phase']?.toString(),
        amount: _asDouble(json['amount']),
      );
}

class LowBalanceWarningItem {
  final String severity; // CRITICAL | WARNING
  final String title;
  final String detail;

  const LowBalanceWarningItem({
    required this.severity,
    required this.title,
    required this.detail,
  });

  factory LowBalanceWarningItem.fromJson(Map<String, dynamic> json) =>
      LowBalanceWarningItem(
        severity: _asString(json['severity'], 'WARNING'),
        title: _asString(json['title']),
        detail: _asString(json['detail']),
      );
}

class ForecastProjectionItem {
  final int horizonMonth;
  final String month;
  final double projectedBalance;
  final double projectedNetWorth;
  final double projectedSavings;
  final double activeEmiOutflow;
  final String notes;

  const ForecastProjectionItem({
    required this.horizonMonth,
    required this.month,
    required this.projectedBalance,
    required this.projectedNetWorth,
    required this.projectedSavings,
    required this.activeEmiOutflow,
    required this.notes,
  });

  factory ForecastProjectionItem.fromJson(Map<String, dynamic> json) =>
      ForecastProjectionItem(
        horizonMonth: _asInt(json['horizonMonth']),
        month: _asString(json['month']),
        projectedBalance: _asDouble(json['projectedBalance']),
        projectedNetWorth: _asDouble(json['projectedNetWorth']),
        projectedSavings: _asDouble(json['projectedSavings']),
        activeEmiOutflow: _asDouble(json['activeEmiOutflow']),
        notes: _asString(json['notes']),
      );
}

class ForecastingSummary {
  final bool salaryCreditedThisMonth;
  final double expectedSalaryIncoming;
  final int salaryCutoffDay;
  final double preSalaryDuesTotal;
  final double postSalaryDuesTotal;
  final double availableWithExpectedSalary;
  final double endOfCurrentMonthBalance;
  final double nextMonthBalance;
  final List<UpcomingDeductionItem> upcomingDeductions;
  final double totalUpcomingDeductions;
  final double expectedMonthlySavings;
  final double avgMonthlyExpense;
  final List<LowBalanceWarningItem> lowBalanceWarnings;
  final List<ForecastProjectionItem> projections;

  const ForecastingSummary({
    required this.salaryCreditedThisMonth,
    required this.expectedSalaryIncoming,
    required this.salaryCutoffDay,
    required this.preSalaryDuesTotal,
    required this.postSalaryDuesTotal,
    required this.availableWithExpectedSalary,
    required this.endOfCurrentMonthBalance,
    required this.nextMonthBalance,
    required this.upcomingDeductions,
    required this.totalUpcomingDeductions,
    required this.expectedMonthlySavings,
    required this.avgMonthlyExpense,
    required this.lowBalanceWarnings,
    required this.projections,
  });

  factory ForecastingSummary.fromJson(Map<String, dynamic> json) =>
      ForecastingSummary(
        salaryCreditedThisMonth: _asBool(json['salaryCreditedThisMonth']),
        expectedSalaryIncoming: _asDouble(json['expectedSalaryIncoming']),
        salaryCutoffDay: _asInt(json['salaryCutoffDay'], 5),
        preSalaryDuesTotal: _asDouble(json['preSalaryDuesTotal']),
        postSalaryDuesTotal: _asDouble(json['postSalaryDuesTotal']),
        availableWithExpectedSalary:
            _asDouble(json['availableWithExpectedSalary']),
        endOfCurrentMonthBalance: _asDouble(json['endOfCurrentMonthBalance']),
        nextMonthBalance: _asDouble(json['nextMonthBalance']),
        upcomingDeductions: ((json['upcomingDeductions'] as List?) ?? [])
            .map((e) =>
                UpcomingDeductionItem.fromJson(e as Map<String, dynamic>))
            .toList(),
        totalUpcomingDeductions: _asDouble(json['totalUpcomingDeductions']),
        expectedMonthlySavings: _asDouble(json['expectedMonthlySavings']),
        avgMonthlyExpense: _asDouble(json['avgMonthlyExpense']),
        lowBalanceWarnings: ((json['lowBalanceWarnings'] as List?) ?? [])
            .map((e) =>
                LowBalanceWarningItem.fromJson(e as Map<String, dynamic>))
            .toList(),
        projections: ((json['projections'] as List?) ?? [])
            .map((e) =>
                ForecastProjectionItem.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}

class IntelligenceData {
  final String month;
  final List<AssetItem> assets;
  final NetWorthSummary netWorth;
  final AnalyticsSummary analytics;
  final SavingsPlannerSummary savingsPlanner;
  final DebtManagerSummary debtManager;
  final ForecastingSummary forecasting;

  const IntelligenceData({
    required this.month,
    required this.assets,
    required this.netWorth,
    required this.analytics,
    required this.savingsPlanner,
    required this.debtManager,
    required this.forecasting,
  });

  factory IntelligenceData.fromJson(Map<String, dynamic> json) =>
      IntelligenceData(
        month: _asString(json['month']),
        assets: ((json['assets'] as List?) ?? [])
            .map((e) => AssetItem.fromJson(e as Map<String, dynamic>))
            .toList(),
        netWorth: NetWorthSummary.fromJson(
            (json['netWorth'] as Map<String, dynamic>?) ?? const {}),
        analytics: AnalyticsSummary.fromJson(
            (json['analytics'] as Map<String, dynamic>?) ?? const {}),
        savingsPlanner: SavingsPlannerSummary.fromJson(
            (json['savingsPlanner'] as Map<String, dynamic>?) ?? const {}),
        debtManager: DebtManagerSummary.fromJson(
            (json['debtManager'] as Map<String, dynamic>?) ?? const {}),
        forecasting: ForecastingSummary.fromJson(
            (json['forecasting'] as Map<String, dynamic>?) ?? const {}),
      );
}

class AssistantResponse {
  final String answer;
  final List<String> highlights;
  final List<String> suggestedFollowUps;
  final String generatedAt;

  const AssistantResponse({
    required this.answer,
    required this.highlights,
    required this.suggestedFollowUps,
    required this.generatedAt,
  });

  factory AssistantResponse.fromJson(Map<String, dynamic> json) =>
      AssistantResponse(
        answer: _asString(json['answer']),
        highlights: ((json['highlights'] as List?) ?? [])
            .map((e) => e.toString())
            .toList(),
        suggestedFollowUps: ((json['suggestedFollowUps'] as List?) ?? [])
            .map((e) => e.toString())
            .toList(),
        generatedAt: _asString(json['generatedAt']),
      );
}

class HobbyItem {
  final String id;
  final String title;
  final String category; // MOVIE | TRAVEL | SERIES | BOOK | GAME | OTHER
  final String status; // COMPLETED | IN_PROGRESS | WISHLIST
  final String imageUrl;
  final String subtitle;
  final String date;
  final int rating;
  final double spentAmount;
  final String sourceUrl;
  final String note;

  const HobbyItem({
    required this.id,
    required this.title,
    required this.category,
    required this.status,
    required this.imageUrl,
    required this.subtitle,
    required this.date,
    required this.rating,
    required this.spentAmount,
    required this.sourceUrl,
    required this.note,
  });

  factory HobbyItem.fromJson(Map<String, dynamic> json) => HobbyItem(
        id: _asString(json['_id'] ?? json['id']),
        title: _asString(json['title']),
        category: _asString(json['category'], 'MOVIE'),
        status: _asString(json['status'], 'COMPLETED'),
        imageUrl: _asString(json['imageUrl']),
        subtitle: _asString(json['subtitle']),
        date: _asString(json['date']),
        rating: _asInt(json['rating']),
        spentAmount: _asDouble(json['spentAmount']),
        sourceUrl: _asString(json['sourceUrl']),
        note: _asString(json['note']),
      );
}

class HobbySearchResult {
  final String id;
  final String title;
  final String subtitle;
  final String category;
  final String imageUrl;
  final String summary;
  final String sourceUrl;
  final String googleSearchUrl;
  final String source;

  const HobbySearchResult({
    required this.id,
    required this.title,
    required this.subtitle,
    required this.category,
    required this.imageUrl,
    required this.summary,
    required this.sourceUrl,
    required this.googleSearchUrl,
    required this.source,
  });

  factory HobbySearchResult.fromJson(Map<String, dynamic> json) =>
      HobbySearchResult(
        id: _asString(json['id']),
        title: _asString(json['title']),
        subtitle: _asString(json['subtitle']),
        category: _asString(json['category'], 'MOVIE'),
        imageUrl: _asString(json['imageUrl']),
        summary: _asString(json['summary']),
        sourceUrl: _asString(json['sourceUrl']),
        googleSearchUrl: _asString(json['googleSearchUrl']),
        source: _asString(json['source']),
      );
}

// Budget Models
class BudgetCategoryComparison {
  final String category;
  final String icon;
  final double baseLimit;
  final double rolloverAmount;
  final double effectiveLimit;
  final bool rolloverEnabled;
  final double actualSpent;
  final double previousMonthSpent;
  final double remaining;
  final double utilizationPercent;
  final double yearlyLimit;
  final double yearlySpent;
  final String status; // NO_LIMIT | ON_TRACK | NEAR_LIMIT | OVER_BUDGET

  const BudgetCategoryComparison({
    required this.category,
    required this.icon,
    required this.baseLimit,
    required this.rolloverAmount,
    required this.effectiveLimit,
    required this.rolloverEnabled,
    required this.actualSpent,
    required this.previousMonthSpent,
    required this.remaining,
    required this.utilizationPercent,
    required this.yearlyLimit,
    required this.yearlySpent,
    required this.status,
  });

  factory BudgetCategoryComparison.fromJson(Map<String, dynamic> json) =>
      BudgetCategoryComparison(
        category: _asString(json['category']),
        icon: _asString(json['icon'], 'tag'),
        baseLimit: _asDouble(json['baseLimit']),
        rolloverAmount: _asDouble(json['rolloverAmount']),
        effectiveLimit: _asDouble(json['effectiveLimit']),
        rolloverEnabled: _asBool(json['rolloverEnabled']),
        actualSpent: _asDouble(json['actualSpent']),
        previousMonthSpent: _asDouble(json['previousMonthSpent']),
        remaining: _asDouble(json['remaining']),
        utilizationPercent: _asDouble(json['utilizationPercent']),
        yearlyLimit: _asDouble(json['yearlyLimit']),
        yearlySpent: _asDouble(json['yearlySpent']),
        status: _asString(json['status'], 'NO_LIMIT'),
      );
}

class BudgetNotification {
  final String id;
  final String scope;
  final String severity;
  final String title;
  final String message;
  final String? category;
  final double budgetAmount;
  final double actualAmount;
  final double overByAmount;
  final double utilizationPercent;

  const BudgetNotification({
    required this.id,
    required this.scope,
    required this.severity,
    required this.title,
    required this.message,
    this.category,
    required this.budgetAmount,
    required this.actualAmount,
    required this.overByAmount,
    required this.utilizationPercent,
  });

  factory BudgetNotification.fromJson(Map<String, dynamic> json) =>
      BudgetNotification(
        id: _asString(json['id']),
        scope: _asString(json['scope']),
        severity: _asString(json['severity'], 'WARNING'),
        title: _asString(json['title']),
        message: _asString(json['message']),
        category: json['category']?.toString(),
        budgetAmount: _asDouble(json['budgetAmount']),
        actualAmount: _asDouble(json['actualAmount']),
        overByAmount: _asDouble(json['overByAmount']),
        utilizationPercent: _asDouble(json['utilizationPercent']),
      );
}

class YearlyMonthBreakdown {
  final String month;
  final String label;
  final double budget;
  final double actual;
  final double variance;
  final double utilizationPercent;
  final bool isOverride;

  const YearlyMonthBreakdown({
    required this.month,
    required this.label,
    required this.budget,
    required this.actual,
    required this.variance,
    required this.utilizationPercent,
    required this.isOverride,
  });

  factory YearlyMonthBreakdown.fromJson(Map<String, dynamic> json) =>
      YearlyMonthBreakdown(
        month: _asString(json['month']),
        label: _asString(json['label']),
        budget: _asDouble(json['budget']),
        actual: _asDouble(json['actual']),
        variance: _asDouble(json['variance']),
        utilizationPercent: _asDouble(json['utilizationPercent']),
        isOverride: _asBool(json['isOverride']),
      );
}

class BudgetConfig {
  final double monthlyBudget;
  final double yearlyBudget;
  final bool rolloverEnabled;
  final String rolloverStartMonth;
  final double alertThresholdPercent;
  final double savingsTargetPercent;
  final bool hasMonthOverride;
  final double? monthOverrideAmount;

  const BudgetConfig({
    required this.monthlyBudget,
    required this.yearlyBudget,
    required this.rolloverEnabled,
    required this.rolloverStartMonth,
    required this.alertThresholdPercent,
    required this.savingsTargetPercent,
    required this.hasMonthOverride,
    this.monthOverrideAmount,
  });

  factory BudgetConfig.fromJson(Map<String, dynamic> json) => BudgetConfig(
        monthlyBudget: _asDouble(json['monthlyBudget']),
        yearlyBudget: _asDouble(json['yearlyBudget']),
        rolloverEnabled: _asBool(json['rolloverEnabled']),
        rolloverStartMonth: _asString(json['rolloverStartMonth']),
        alertThresholdPercent: _asDouble(json['alertThresholdPercent'], 80),
        savingsTargetPercent: _asDouble(json['savingsTargetPercent'], 20),
        hasMonthOverride: _asBool(json['hasMonthOverride']),
        monthOverrideAmount: json['monthOverrideAmount'] != null
            ? _asDouble(json['monthOverrideAmount'])
            : null,
      );
}

class BudgetMonthlySummary {
  final double baseBudget;
  final double rolloverAmount;
  final double effectiveBudget;
  final double actualSpent;
  final double remaining;
  final double variance;
  final double utilizationPercent;
  final String status;
  final String previousMonth;
  final double previousMonthBudget;
  final double previousMonthSpent;
  final double allocatedCategoryTotal;
  final double unallocatedBudget;

  const BudgetMonthlySummary({
    required this.baseBudget,
    required this.rolloverAmount,
    required this.effectiveBudget,
    required this.actualSpent,
    required this.remaining,
    required this.variance,
    required this.utilizationPercent,
    required this.status,
    required this.previousMonth,
    required this.previousMonthBudget,
    required this.previousMonthSpent,
    required this.allocatedCategoryTotal,
    required this.unallocatedBudget,
  });

  factory BudgetMonthlySummary.fromJson(Map<String, dynamic> json) =>
      BudgetMonthlySummary(
        baseBudget: _asDouble(json['baseBudget']),
        rolloverAmount: _asDouble(json['rolloverAmount']),
        effectiveBudget: _asDouble(json['effectiveBudget']),
        actualSpent: _asDouble(json['actualSpent']),
        remaining: _asDouble(json['remaining']),
        variance: _asDouble(json['variance']),
        utilizationPercent: _asDouble(json['utilizationPercent']),
        status: _asString(json['status'], 'UNSET'),
        previousMonth: _asString(json['previousMonth']),
        previousMonthBudget: _asDouble(json['previousMonthBudget']),
        previousMonthSpent: _asDouble(json['previousMonthSpent']),
        allocatedCategoryTotal: _asDouble(json['allocatedCategoryTotal']),
        unallocatedBudget: _asDouble(json['unallocatedBudget']),
      );
}

class BudgetYearlySummary {
  final String year;
  final double configuredYearlyBudget;
  final double effectiveYearlyBudget;
  final bool isCustomYearly;
  final double actualSpentYtd;
  final double remaining;
  final double variance;
  final double utilizationPercent;
  final double projectedYearEndSpend;
  final int monthsWithData;
  final String status;
  final List<YearlyMonthBreakdown> monthlyBreakdown;

  const BudgetYearlySummary({
    required this.year,
    required this.configuredYearlyBudget,
    required this.effectiveYearlyBudget,
    required this.isCustomYearly,
    required this.actualSpentYtd,
    required this.remaining,
    required this.variance,
    required this.utilizationPercent,
    required this.projectedYearEndSpend,
    required this.monthsWithData,
    required this.status,
    required this.monthlyBreakdown,
  });

  factory BudgetYearlySummary.fromJson(Map<String, dynamic> json) =>
      BudgetYearlySummary(
        year: _asString(json['year']),
        configuredYearlyBudget: _asDouble(json['configuredYearlyBudget']),
        effectiveYearlyBudget: _asDouble(json['effectiveYearlyBudget']),
        isCustomYearly: _asBool(json['isCustomYearly']),
        actualSpentYtd: _asDouble(json['actualSpentYtd']),
        remaining: _asDouble(json['remaining']),
        variance: _asDouble(json['variance']),
        utilizationPercent: _asDouble(json['utilizationPercent']),
        projectedYearEndSpend: _asDouble(json['projectedYearEndSpend']),
        monthsWithData: _asInt(json['monthsWithData']),
        status: _asString(json['status'], 'UNSET'),
        monthlyBreakdown: ((json['monthlyBreakdown'] as List?) ?? [])
            .map((e) =>
                YearlyMonthBreakdown.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}

class BudgetDailyAllowance {
  final int daysInMonth;
  final int daysElapsed;
  final int remainingDaysInMonth;
  final double dailyBaseAllowance;
  final double dailyAllowanceForToday;
  final double safeDailyAllowance;
  final double spentToday;
  final double todayRemaining;
  final double expectedSpendToDate;
  final double paceDelta;
  final String paceStatus;

  const BudgetDailyAllowance({
    required this.daysInMonth,
    required this.daysElapsed,
    required this.remainingDaysInMonth,
    required this.dailyBaseAllowance,
    required this.dailyAllowanceForToday,
    required this.safeDailyAllowance,
    required this.spentToday,
    required this.todayRemaining,
    required this.expectedSpendToDate,
    required this.paceDelta,
    required this.paceStatus,
  });

  factory BudgetDailyAllowance.fromJson(Map<String, dynamic> json) =>
      BudgetDailyAllowance(
        daysInMonth: _asInt(json['daysInMonth'], 30),
        daysElapsed: _asInt(json['daysElapsed'], 1),
        remainingDaysInMonth: _asInt(json['remainingDaysInMonth'], 1),
        dailyBaseAllowance: _asDouble(json['dailyBaseAllowance']),
        dailyAllowanceForToday: _asDouble(json['dailyAllowanceForToday']),
        safeDailyAllowance: _asDouble(json['safeDailyAllowance']),
        spentToday: _asDouble(json['spentToday']),
        todayRemaining: _asDouble(json['todayRemaining']),
        expectedSpendToDate: _asDouble(json['expectedSpendToDate']),
        paceDelta: _asDouble(json['paceDelta']),
        paceStatus: _asString(json['paceStatus'], 'UNSET'),
      );
}

class BudgetRecommendation {
  final double monthlyIncome;
  final double fixedCommitments;
  final double disposableAfterFixed;
  final double recommendedSavingsAmount;
  final double recommendedMonthlyBudget;
  final double recommendedYearlyBudget;
  final double historicalAvgExpense;
  final String rationale;

  const BudgetRecommendation({
    required this.monthlyIncome,
    required this.fixedCommitments,
    required this.disposableAfterFixed,
    required this.recommendedSavingsAmount,
    required this.recommendedMonthlyBudget,
    required this.recommendedYearlyBudget,
    required this.historicalAvgExpense,
    required this.rationale,
  });

  factory BudgetRecommendation.fromJson(Map<String, dynamic> json) =>
      BudgetRecommendation(
        monthlyIncome: _asDouble(json['monthlyIncome']),
        fixedCommitments: _asDouble(json['fixedCommitments']),
        disposableAfterFixed: _asDouble(json['disposableAfterFixed']),
        recommendedSavingsAmount: _asDouble(json['recommendedSavingsAmount']),
        recommendedMonthlyBudget: _asDouble(json['recommendedMonthlyBudget']),
        recommendedYearlyBudget: _asDouble(json['recommendedYearlyBudget']),
        historicalAvgExpense: _asDouble(json['historicalAvgExpense']),
        rationale: _asString(json['rationale']),
      );
}

class SavingsTrendPoint {
  final String month;
  final double income;
  final double outflow;
  final double expenses;
  final double savingsAmount;
  final double savingsPercent;
  final double targetPercent;

  const SavingsTrendPoint({
    required this.month,
    required this.income,
    required this.outflow,
    required this.expenses,
    required this.savingsAmount,
    required this.savingsPercent,
    required this.targetPercent,
  });

  factory SavingsTrendPoint.fromJson(Map<String, dynamic> json) =>
      SavingsTrendPoint(
        month: _asString(json['month']),
        income: _asDouble(json['income']),
        outflow: _asDouble(json['outflow']),
        expenses: _asDouble(json['expenses']),
        savingsAmount: _asDouble(json['savingsAmount']),
        savingsPercent: _asDouble(json['savingsPercent']),
        targetPercent: _asDouble(json['targetPercent']),
      );
}

class BudgetSavingsTracking {
  final double monthlyIncome;
  final double fixedCommitments;
  final double totalOutflow;
  final double actualSavings;
  final double actualSavingsPercent;
  final double budgetedSavings;
  final double budgetedSavingsPercent;
  final double targetSavingsPercent;
  final double targetSavingsAmount;
  final double savingsGap;
  final bool onTrack;
  final double yearlyIncome;
  final double yearlyFixedCommitments;
  final double yearlyActualSavings;
  final double yearlySavingsPercent;
  final List<SavingsTrendPoint> monthlyTrend;

  const BudgetSavingsTracking({
    required this.monthlyIncome,
    required this.fixedCommitments,
    required this.totalOutflow,
    required this.actualSavings,
    required this.actualSavingsPercent,
    required this.budgetedSavings,
    required this.budgetedSavingsPercent,
    required this.targetSavingsPercent,
    required this.targetSavingsAmount,
    required this.savingsGap,
    required this.onTrack,
    required this.yearlyIncome,
    required this.yearlyFixedCommitments,
    required this.yearlyActualSavings,
    required this.yearlySavingsPercent,
    required this.monthlyTrend,
  });

  factory BudgetSavingsTracking.fromJson(Map<String, dynamic> json) =>
      BudgetSavingsTracking(
        monthlyIncome: _asDouble(json['monthlyIncome']),
        fixedCommitments: _asDouble(json['fixedCommitments']),
        totalOutflow: _asDouble(json['totalOutflow']),
        actualSavings: _asDouble(json['actualSavings']),
        actualSavingsPercent: _asDouble(json['actualSavingsPercent']),
        budgetedSavings: _asDouble(json['budgetedSavings']),
        budgetedSavingsPercent: _asDouble(json['budgetedSavingsPercent']),
        targetSavingsPercent: _asDouble(json['targetSavingsPercent']),
        targetSavingsAmount: _asDouble(json['targetSavingsAmount']),
        savingsGap: _asDouble(json['savingsGap']),
        onTrack: _asBool(json['onTrack']),
        yearlyIncome: _asDouble(json['yearlyIncome']),
        yearlyFixedCommitments: _asDouble(json['yearlyFixedCommitments']),
        yearlyActualSavings: _asDouble(json['yearlyActualSavings']),
        yearlySavingsPercent: _asDouble(json['yearlySavingsPercent']),
        monthlyTrend: ((json['monthlyTrend'] as List?) ?? [])
            .map((e) => SavingsTrendPoint.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}

class BudgetSummaryData {
  final String month;
  final String year;
  final BudgetConfig config;
  final BudgetMonthlySummary monthly;
  final BudgetYearlySummary yearly;
  final BudgetDailyAllowance dailyAllowance;
  final List<BudgetCategoryComparison> categories;
  final List<BudgetNotification> notifications;
  final BudgetRecommendation recommendation;
  final BudgetSavingsTracking savingsTracking;

  const BudgetSummaryData({
    required this.month,
    required this.year,
    required this.config,
    required this.monthly,
    required this.yearly,
    required this.dailyAllowance,
    required this.categories,
    required this.notifications,
    required this.recommendation,
    required this.savingsTracking,
  });

  factory BudgetSummaryData.fromJson(Map<String, dynamic> json) =>
      BudgetSummaryData(
        month: _asString(json['month']),
        year: _asString(json['year']),
        config: BudgetConfig.fromJson(
            (json['config'] as Map<String, dynamic>?) ?? const {}),
        monthly: BudgetMonthlySummary.fromJson(
            (json['monthly'] as Map<String, dynamic>?) ?? const {}),
        yearly: BudgetYearlySummary.fromJson(
            (json['yearly'] as Map<String, dynamic>?) ?? const {}),
        dailyAllowance: BudgetDailyAllowance.fromJson(
            (json['dailyAllowance'] as Map<String, dynamic>?) ?? const {}),
        categories: ((json['categories'] as List?) ?? [])
            .map((e) =>
                BudgetCategoryComparison.fromJson(e as Map<String, dynamic>))
            .toList(),
        notifications: ((json['notifications'] as List?) ?? [])
            .map((e) => BudgetNotification.fromJson(e as Map<String, dynamic>))
            .toList(),
        recommendation: BudgetRecommendation.fromJson(
            (json['recommendation'] as Map<String, dynamic>?) ?? const {}),
        savingsTracking: BudgetSavingsTracking.fromJson(
            (json['savingsTracking'] as Map<String, dynamic>?) ?? const {}),
      );
}
