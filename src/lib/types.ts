export type PaymentMethod = "UPI" | "CASH" | "CARD" | "BANK";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export interface AuthResponse {
  accessToken: string;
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

export interface Debt {
  _id: string;
  personOrEntity: string;
  direction: "OWED" | "LENT";
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  note: string;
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
  savingsGoals: SavingsGoal[];
  summary: DashboardSummary;
}
