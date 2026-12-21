export type PaymentMethod = "UPI" | "CASH" | "CARD" | "BANK";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  isEmailVerified?: boolean;
  expiresAt?: string;
}

export interface AuthResponse {
  accessToken: string;
  expiresAt?: string;
  expiresInSeconds?: number;
  user: AuthUser;
}

export interface CategoryItem {
  _id: string;
  name: string;
  type: "EXPENSE" | "BILL";
  icon: string;
  quickAmount: number;
}

export interface FinanceProfile {
  _id: string;
  userId?: string;
  ownerName: string;
  currency: string;
  currencySymbol: string;
  currentSalary: number;
  salaryDay: number;
  salaryIsFlexible?: boolean;
  salaryCreditedMonths?: string[];
  salaryCreditLogs?: Array<{
    month: string;
    creditedDate: string;
    amount: number;
  }>;
  currentBankBalance: number;
  monthlySavingsTarget: number;
  autoBackupMonthlyGdrive?: boolean;
  gdriveFolderUrl?: string;
}

export interface EmiPaymentRecord {
  date: string;
  month: string;
  amount: number;
  principalPaid: number;
  interestPaid: number;
}

export interface Emi {
  _id: string;
  title: string;
  lender: string;
  monthlyAmount: number;
  totalMonths: number;
  remainingMonths: number;
  dueDay: number;
  paidCurrentMonth: boolean;
  active: boolean;
  interestRateAnnual?: number;
  principalAmount?: number;
  paymentHistory?: EmiPaymentRecord[];
}

export interface Bill {
  _id: string;
  title: string;
  category: string;
  amount: number;
  dueDay: number;
  paidCurrentMonth: boolean;
  autopay: boolean;
}

export type WhatsAppConnectionStatus =
  | "DISCONNECTED"
  | "CONNECTING"
  | "QR_READY"
  | "CONNECTED";

export interface WhatsAppSessionStatus {
  status: WhatsAppConnectionStatus;
  phoneNumber: string;
  displayName: string;
  qrDataUrl: string | null;
  lastError: string;
  connectedAt: string | null;
}

export interface WhatsAppDeliveryResult {
  attempted: boolean;
  sent: boolean;
  status: "SENT" | "NOT_LINKED" | "INVALID_NUMBER" | "FAILED" | "SKIPPED";
  messageId?: string;
  recipientNumber?: string;
  error?: string;
}

export interface DebtPaymentHistoryItem {
  date: string;
  amount: number;
  paidTotalAfter: number;
  remainingAfter: number;
  receiptRef: string;
  transactionId?: string;
  paymentMethod?: string;
  paymentApp?: string;
  proofImageDataUrl?: string;
  whatsappStatus: string;
  whatsappError?: string;
}

export interface AnalyzedReceiptData {
  amount: number | null;
  transactionId: string;
  paymentMethod: "UPI" | "BANK";
  paymentApp: string;
  paymentDate: string;
  payeeName: string;
  rawTextPreview: string;
  source: "gemini" | "openai" | "ocr";
}

export interface Debt {
  _id: string;
  personOrEntity: string;
  direction: "OWED" | "LENT";
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  note: string;
  whatsappNumber?: string;
  autoSendWhatsappReceipt?: boolean;
  paymentHistory?: DebtPaymentHistoryItem[];
  lastPayment?: DebtPaymentHistoryItem;
  lastReceiptDelivery?: WhatsAppDeliveryResult;
  status: "ACTIVE" | "SETTLED";
}

export type AllowanceFrequency =
  | "MONTHLY"
  | "BI_MONTHLY"
  | "EVERY_3_MONTHS"
  | "CUSTOM"
  | "ONE_TIME";

export interface HomeAllowance {
  _id: string;
  recipient: string;
  amount: number;
  frequency: AllowanceFrequency;
  intervalMonths: number;
  month: string;
  sentThisMonth: boolean;
  note: string;
}

export interface Expense {
  _id: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  month: string;
  paymentMethod: PaymentMethod;
  deductedFromBalance?: boolean;
  note: string;
}

export interface Earning {
  _id: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  month: string;
  paymentMethod: PaymentMethod;
  creditedToBalance?: boolean;
  note: string;
}

export interface SavingsGoal {
  _id: string;
  title: string;
  targetAmount: number;
  savedAmount: number;
  targetDate: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  isEmergencyFund?: boolean;
  note: string;
}

export type AssetCategory =
  | "CASH"
  | "BANK"
  | "INVESTMENT"
  | "GOLD"
  | "PROPERTY"
  | "OTHER";

export interface AssetItem {
  _id: string;
  name: string;
  category: AssetCategory;
  value: number;
  note: string;
}

export interface LoanAnalytics {
  id: string;
  title: string;
  lender: string;
  monthlyAmount: number;
  totalMonths: number;
  remainingMonths: number;
  dueDay: number;
  paidCurrentMonth: boolean;
  interestRateAnnual: number;
  principalAmount: number;
  estimatedPrincipalLeft: number;
  estimatedInterestLeft: number;
  totalPayableRemaining: number;
  principalSharePercent: number;
  interestSharePercent: number;
  predictedCompletionMonth: string;
  paymentHistory: EmiPaymentRecord[];
  earlyRepaymentScenarios: Array<{
    label: string;
    extraMonthly: number;
    newMonthsToPayoff: number;
    monthsSaved: number;
    interestSaved: number;
    completionMonth: string;
  }>;
}

export interface IntelligenceData {
  month: string;
  assets: AssetItem[];
  netWorth: {
    bankBalance: number;
    assetsTotal: number;
    assetsByCategory: Record<string, number>;
    receivables: number;
    goalReserves: number;
    totalAssets: number;
    debtOwed: number;
    loanOutstanding: number;
    totalLiabilities: number;
    netWorth: number;
    monthlyGrowthAmount: number;
    monthlyGrowthPercent: number;
    history: Array<{
      month: string;
      netWorth: number;
      totalAssets: number;
      totalLiabilities: number;
      bankBalance: number;
    }>;
  };
  analytics: {
    totalThisMonth: number;
    totalPrevMonth: number;
    momChangePercent: number;
    monthlyAverageTotal: number;
    avgDailySpend: number;
    dailyReport: Array<{
      date: string;
      day: number;
      amount: number;
      count: number;
    }>;
    weeklyReport: Array<{
      label: string;
      amount: number;
      count: number;
    }>;
    monthlyReport: Array<{
      month: string;
      total: number;
      count: number;
      changePercent: number;
    }>;
    categoryComparison: Array<{
      category: string;
      currentAmount: number;
      previousAmount: number;
      sharePercent: number;
      changePercent: number;
    }>;
    topCategories: Array<{
      category: string;
      currentAmount: number;
      previousAmount: number;
      sharePercent: number;
      changePercent: number;
    }>;
    anomalies: Array<{
      id: string;
      type: "CATEGORY_SPIKE" | "TRANSACTION_OUTLIER";
      title: string;
      category: string;
      amount: number;
      baselineAmount: number;
      severity: "HIGH" | "MEDIUM";
      reason: string;
    }>;
  };
  savingsPlanner: {
    monthlySurplus: number;
    essentialMonthlyNeed: number;
    recommendedEmergencyMonths: number;
    emergencyTargetAmount: number;
    emergencyGoalSaved: number;
    totalLiquidSafetyNet: number;
    liquidCoverageMonths: number;
    goals: Array<{
      id: string;
      title: string;
      priority: "HIGH" | "MEDIUM" | "LOW";
      isEmergencyFund: boolean;
      targetAmount: number;
      savedAmount: number;
      remainingAmount: number;
      targetDate: string;
      monthsToTargetDate: number | null;
      requiredMonthlyContribution: number | null;
      recommendedMonthlyAllocation: number;
      predictedMonthsAtCurrentPace: number | null;
      predictedCompletionMonth: string | null;
      onTrack: boolean;
    }>;
    recommendations: Array<{
      title: string;
      impactAmount: number;
      detail: string;
      priority: "HIGH" | "MEDIUM" | "LOW";
    }>;
  };
  debtManager: {
    totalLoanOutstanding: number;
    totalMonthlyEmi: number;
    totalRemainingInterest: number;
    totalRemainingPrincipal: number;
    debtToIncomePercent: number;
    loans: LoanAnalytics[];
  };
  forecasting: {
    salaryCreditedThisMonth?: boolean;
    expectedSalaryIncoming?: number;
    salaryCutoffDay?: number;
    preSalaryDuesTotal?: number;
    postSalaryDuesTotal?: number;
    availableWithExpectedSalary?: number;
    endOfCurrentMonthBalance: number;
    nextMonthBalance: number;
    upcomingDeductions: Array<{
      id: string;
      type: "EMI" | "BILL" | "HOME";
      title: string;
      dueDay: number | null;
      scheduleType?: "FIXED_DATE" | "FLEXIBLE";
      phase?: "PRE_SALARY" | "POST_SALARY";
      amount: number;
    }>;
    totalUpcomingDeductions: number;
    expectedMonthlySavings: number;
    avgMonthlyExpense: number;
    lowBalanceWarnings: Array<{
      severity: "CRITICAL" | "WARNING";
      title: string;
      detail: string;
    }>;
    projections: Array<{
      horizonMonth: number;
      month: string;
      projectedBalance: number;
      projectedNetWorth: number;
      projectedSavings: number;
      activeEmiOutflow: number;
      notes: string;
    }>;
  };
}

export interface AssistantResponse {
  answer: string;
  highlights: string[];
  suggestedFollowUps: string[];
  generatedAt: string;
}

export type HobbyCategory =
  | "MOVIE"
  | "TRAVEL"
  | "SERIES"
  | "BOOK"
  | "GAME"
  | "OTHER";

export type HobbyStatus = "COMPLETED" | "IN_PROGRESS" | "WISHLIST";

export interface HobbyItem {
  _id: string;
  title: string;
  category: HobbyCategory;
  status: HobbyStatus;
  imageUrl: string;
  subtitle: string;
  date: string;
  rating: number;
  spentAmount: number;
  sourceUrl: string;
  note: string;
}

export interface HobbySearchResult {
  id: string;
  title: string;
  subtitle: string;
  category: HobbyCategory;
  imageUrl: string;
  summary: string;
  sourceUrl: string;
  googleSearchUrl: string;
  source: string;
}

export interface DashboardSummary {
  currentSalary: number;
  salaryCreditedThisMonth?: boolean;
  salaryCreditedDate?: string | null;
  expectedSalaryIncoming?: number;
  preSalaryEmiDue?: number;
  currentBankBalance: number;
  monthlySavingsTarget: number;
  totalMonthlyEmi: number;
  paidMonthlyEmi: number;
  pendingMonthlyEmi: number;
  totalMonthlyBills: number;
  paidMonthlyBills: number;
  pendingMonthlyBills: number;
  totalDebtOwed: number;
  totalDebtLent: number;
  totalHomeAllowance: number;
  sentHomeAllowance: number;
  pendingHomeAllowance: number;
  totalMonthExpenses: number;
  expensesByCategory: Record<string, number>;
  totalMonthEarnings?: number;
  earningsByCategory?: Record<string, number>;
  totalOutflow: number;
  projectedMonthlySavings: number;
  savingsRatePercent: number;
  totalGoalSaved: number;
  totalGoalTarget: number;
}

export interface DashboardData {
  month: string;
  profile: FinanceProfile;
  categories: CategoryItem[];
  emis: Emi[];
  bills: Bill[];
  debts: Debt[];
  homeAllowances: HomeAllowance[];
  expenses: Expense[];
  earnings?: Earning[];
  savingsGoals: SavingsGoal[];
  summary: DashboardSummary;
}

export interface BudgetCategoryComparison {
  category: string;
  icon: string;
  baseLimit: number;
  rolloverAmount: number;
  effectiveLimit: number;
  rolloverEnabled: boolean;
  actualSpent: number;
  previousMonthSpent: number;
  remaining: number;
  utilizationPercent: number;
  yearlyLimit: number;
  yearlySpent: number;
  status: "NO_LIMIT" | "ON_TRACK" | "NEAR_LIMIT" | "OVER_BUDGET";
}

export interface BudgetNotification {
  id: string;
  scope: "MONTHLY" | "YEARLY" | "CATEGORY" | "DAILY" | "SAVINGS";
  severity: "CRITICAL" | "WARNING" | "INFO";
  title: string;
  message: string;
  category?: string;
  budgetAmount: number;
  actualAmount: number;
  overByAmount: number;
  utilizationPercent: number;
}

export interface YearlyMonthBreakdown {
  month: string;
  label: string;
  budget: number;
  actual: number;
  variance: number;
  utilizationPercent: number;
  isOverride: boolean;
}

export interface BudgetSummaryData {
  month: string;
  year: string;
  config: {
    monthlyBudget: number;
    yearlyBudget: number;
    rolloverEnabled: boolean;
    rolloverStartMonth: string;
    alertThresholdPercent: number;
    savingsTargetPercent: number;
    hasMonthOverride: boolean;
    monthOverrideAmount: number | null;
    monthlyOverrides: Array<{ month: string; monthlyBudget: number }>;
    categoryLimits: Array<{
      category: string;
      monthlyLimit: number;
      rolloverEnabled: boolean;
    }>;
  };
  monthly: {
    baseBudget: number;
    rolloverAmount: number;
    effectiveBudget: number;
    actualSpent: number;
    remaining: number;
    variance: number;
    utilizationPercent: number;
    status: "UNSET" | "ON_TRACK" | "NEAR_LIMIT" | "OVER_BUDGET";
    previousMonth: string;
    previousMonthBudget: number;
    previousMonthSpent: number;
    allocatedCategoryTotal: number;
    unallocatedBudget: number;
  };
  yearly: {
    year: string;
    configuredYearlyBudget: number;
    effectiveYearlyBudget: number;
    isCustomYearly: boolean;
    actualSpentYtd: number;
    remaining: number;
    variance: number;
    utilizationPercent: number;
    projectedYearEndSpend: number;
    monthsWithData: number;
    status: "UNSET" | "ON_TRACK" | "NEAR_LIMIT" | "OVER_BUDGET";
    monthlyBreakdown: YearlyMonthBreakdown[];
  };
  dailyAllowance: {
    daysInMonth: number;
    daysElapsed: number;
    remainingDaysInMonth: number;
    dailyBaseAllowance: number;
    dailyAllowanceForToday: number;
    safeDailyAllowance: number;
    spentToday: number;
    todayRemaining: number;
    expectedSpendToDate: number;
    paceDelta: number;
    paceStatus: "UNSET" | "AHEAD" | "ON_PACE" | "OVER_PACE";
  };
  categories: BudgetCategoryComparison[];
  notifications: BudgetNotification[];
  recommendation: {
    monthlyIncome: number;
    fixedCommitments: number;
    disposableAfterFixed: number;
    recommendedSavingsAmount: number;
    recommendedMonthlyBudget: number;
    recommendedYearlyBudget: number;
    historicalAvgExpense: number;
    rationale: string;
    suggestedCategoryLimits: Array<{
      category: string;
      suggestedLimit: number;
      historicalAvg: number;
    }>;
  };
  savingsTracking: {
    monthlyIncome: number;
    fixedCommitments: number;
    totalOutflow: number;
    actualSavings: number;
    actualSavingsPercent: number;
    budgetedSavings: number;
    budgetedSavingsPercent: number;
    targetSavingsPercent: number;
    targetSavingsAmount: number;
    savingsGap: number;
    onTrack: boolean;
    yearlyIncome: number;
    yearlyFixedCommitments: number;
    yearlyActualSavings: number;
    yearlySavingsPercent: number;
    monthlyTrend: Array<{
      month: string;
      income: number;
      outflow: number;
      expenses: number;
      savingsAmount: number;
      savingsPercent: number;
      targetPercent: number;
    }>;
  };
}

export interface MonthlyPdfBackupRecord {
  _id: string;
  userId: string;
  month: string;
  fileName: string;
  driveFileId: string;
  driveWebViewLink: string;
  driveDownloadLink: string;
  folderUrl: string;
  fileSizeBytes: number;
  source: "WEB" | "CLI" | "CRON";
  status: "UPLOADED" | "FAILED";
  errorMessage: string;
  backedUpAt: string;
}

export interface GdriveBackupStatus {
  configured: boolean;
  serviceAccountEmail?: string;
  cronEnabled: boolean;
  cronExpression: string;
  cronTimezone?: string;
  autoBackupEnabled: boolean;
  userGdriveLink?: string;
  folderUrl: string;
  latestBackup: MonthlyPdfBackupRecord | null;
  backups: MonthlyPdfBackupRecord[];
}
