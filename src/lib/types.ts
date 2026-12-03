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
  currentBankBalance: number;
  monthlySavingsTarget: number;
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
  note: string;
}

export interface SavingsGoal {
  _id: string;
  title: string;
  targetAmount: number;
  savedAmount: number;
  targetDate: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  note: string;
}

export interface DashboardSummary {
  currentSalary: number;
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
