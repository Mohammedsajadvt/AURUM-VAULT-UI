import type {
  AnalyzedReceiptData,
  AssetItem,
  AssistantResponse,
  AuthResponse,
  AuthUser,
  Bill,
  BudgetSummaryData,
  CategoryItem,
  DashboardData,
  Debt,
  Earning,
  Emi,
  Expense,
  FinanceProfile,
  GdriveBackupStatus,
  HobbyCategory,
  HobbyItem,
  HobbySearchResult,
  HobbyStatus,
  HomeAllowance,
  IntelligenceData,
  MonthlyPdfBackupRecord,
  SavingsGoal,
  WhatsAppDeliveryResult,
  WhatsAppSessionStatus,
} from "./types";

const DIRECT_API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
  "http://localhost:4000/api";

// In the browser, route through Next.js (/api/...) so requests stay same-origin
// and avoid cross-origin CORS preflight failures against the backend.
const API_BASE = typeof window === "undefined" ? DIRECT_API_BASE : "/api";

const TOKEN_KEY = "aurum_vault_token";
const USER_KEY = "aurum_vault_user";
const EXPIRES_AT_KEY = "aurum_vault_expires_at";
const LAST_TAB_KEY = "aurum_vault_last_tab";
const DASH_CACHE_PREFIX = "aurum_vault_dash_v1:";
const INTEL_CACHE_PREFIX = "aurum_vault_intel_v1:";

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "=",
    );
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function getTokenExpiryMs(token?: string | null): number | null {
  const target = token ?? getStoredToken();
  if (target) {
    const payload = decodeJwtPayload(target);
    if (typeof payload?.exp === "number" && Number.isFinite(payload.exp)) {
      return payload.exp * 1000;
    }
  }
  if (typeof window !== "undefined") {
    const raw = window.localStorage.getItem(EXPIRES_AT_KEY);
    if (raw) {
      const parsed = Date.parse(raw);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

export function isTokenExpired(token?: string | null): boolean {
  const target = token ?? getStoredToken();
  if (!target) return true;
  const expiryMs = getTokenExpiryMs(target);
  if (expiryMs === null) return false;
  return Date.now() >= expiryMs;
}

export function decodeUserFromToken(token?: string | null): AuthUser | null {
  const target = token ?? getStoredToken();
  if (!target) return null;
  const payload = decodeJwtPayload(target);
  if (!payload || typeof payload.sub !== "string") return null;
  return {
    id: payload.sub,
    name: typeof payload.name === "string" ? payload.name : "",
    email: typeof payload.email === "string" ? payload.email : "",
  };
}

export function updateStoredUser(user: AuthUser): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  if (user.expiresAt) {
    window.localStorage.setItem(EXPIRES_AT_KEY, user.expiresAt);
  }
}

export function setAuthSession(auth: AuthResponse): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, auth.accessToken);
  window.localStorage.setItem(USER_KEY, JSON.stringify(auth.user));
  const expiryMs =
    (auth.expiresAt ? Date.parse(auth.expiresAt) : NaN) ||
    getTokenExpiryMs(auth.accessToken);
  if (typeof expiryMs === "number" && Number.isFinite(expiryMs)) {
    window.localStorage.setItem(
      EXPIRES_AT_KEY,
      new Date(expiryMs).toISOString(),
    );
  }
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.localStorage.removeItem(EXPIRES_AT_KEY);
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (
        key &&
        (key.startsWith(DASH_CACHE_PREFIX) || key.startsWith(INTEL_CACHE_PREFIX))
      ) {
        keysToRemove.push(key);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // ignore storage errors
  }
}

export function getLastActiveTab(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(LAST_TAB_KEY);
}

export function setLastActiveTab(tab: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LAST_TAB_KEY, tab);
  } catch {
    // ignore quota errors
  }
}

export function getCachedDashboard(
  userId: string,
  month: string,
): DashboardData | null {
  if (typeof window === "undefined" || !userId) return null;
  try {
    const raw = window.localStorage.getItem(
      `${DASH_CACHE_PREFIX}${userId}:${month}`,
    );
    return raw ? (JSON.parse(raw) as DashboardData) : null;
  } catch {
    return null;
  }
}

export function setCachedDashboard(
  userId: string,
  month: string,
  data: DashboardData,
): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    window.localStorage.setItem(
      `${DASH_CACHE_PREFIX}${userId}:${month}`,
      JSON.stringify(data),
    );
  } catch {
    // ignore quota errors
  }
}

export function getCachedIntelligence(
  userId: string,
  month: string,
): IntelligenceData | null {
  if (typeof window === "undefined" || !userId) return null;
  try {
    const raw = window.localStorage.getItem(
      `${INTEL_CACHE_PREFIX}${userId}:${month}`,
    );
    return raw ? (JSON.parse(raw) as IntelligenceData) : null;
  } catch {
    return null;
  }
}

export function setCachedIntelligence(
  userId: string,
  month: string,
  data: IntelligenceData,
): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    window.localStorage.setItem(
      `${INTEL_CACHE_PREFIX}${userId}:${month}`,
      JSON.stringify(data),
    );
  } catch {
    // ignore quota errors
  }
}

export class UnauthorizedError extends Error {
  constructor(message = "Session expired. Please sign in again.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredToken();
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers ?? {}),
      },
      cache: "no-store",
    });
  } catch {
    throw new Error(
      "Unable to reach the server. Please check your connection or try again in a few seconds.",
    );
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.message) {
        message = Array.isArray(body.message)
          ? body.message.join(", ")
          : String(body.message);
      }
    } catch {
      // ignore non-JSON body
    }
    if (res.status === 401) {
      throw new UnauthorizedError(message);
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export const api = {
  // Warm up backend (useful on Render free tier cold starts)
  health: () => request<{ status: string }>("/health"),

  // Auth
  signUp: (payload: { name: string; email: string; password: string }) =>
    request<AuthResponse>("/auth/signup", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  signIn: (payload: { email: string; password: string }) =>
    request<AuthResponse>("/auth/signin", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  forgotPassword: (email: string) =>
    request<{
      message: string;
      registered?: boolean;
      email?: string;
      expiresInMinutes?: number;
    }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  verifyResetToken: (token: string, email?: string) =>
    request<{ valid: boolean }>("/auth/verify-reset-token", {
      method: "POST",
      body: JSON.stringify(email ? { token, email } : { token }),
    }),
  resetPassword: (payload: { token: string; password: string; email?: string }) =>
    request<{ message: string }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  me: () => request<AuthUser>("/auth/me"),

  // Intelligence Platform
  getIntelligence: (month: string) =>
    request<IntelligenceData>(
      `/intelligence?month=${encodeURIComponent(month)}`,
    ),
  askAssistant: (question: string, month?: string) =>
    request<AssistantResponse>("/assistant/ask", {
      method: "POST",
      body: JSON.stringify({ question, month }),
    }),

  // Assets
  createAsset: (payload: Partial<AssetItem>) =>
    request<AssetItem>("/assets", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateAsset: (id: string, payload: Partial<AssetItem>) =>
    request<AssetItem>(`/assets/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteAsset: (id: string) =>
    request<{ deleted: boolean }>(`/assets/${id}`, { method: "DELETE" }),

  // Dashboard
  getDashboard: (month: string) =>
    request<DashboardData>(`/dashboard?month=${encodeURIComponent(month)}`),

  startNewMonth: () =>
    request<{ reset: boolean }>("/dashboard/new-month", { method: "POST" }),

  updateProfile: (payload: Partial<FinanceProfile>) =>
    request<FinanceProfile>("/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  toggleSalaryCredited: (month: string, adjustBalance = true) =>
    request<FinanceProfile>(
      `/profile/toggle-salary-credited?month=${encodeURIComponent(month)}&adjustBalance=${adjustBalance}`,
      { method: "PATCH" },
    ),

  // Dynamic Categories
  createCategory: (payload: {
    name: string;
    type: "EXPENSE" | "BILL";
    icon?: string;
    quickAmount?: number;
  }) =>
    request<CategoryItem>("/categories", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateCategory: (
    id: string,
    payload: { name?: string; icon?: string; quickAmount?: number },
  ) =>
    request<CategoryItem>(`/categories/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteCategory: (id: string) =>
    request<{ deleted: boolean }>(`/categories/${id}`, { method: "DELETE" }),

  // EMIs
  createEmi: (payload: Partial<Emi>) =>
    request<Emi>("/emis", { method: "POST", body: JSON.stringify(payload) }),
  updateEmi: (id: string, payload: Partial<Emi>) =>
    request<Emi>(`/emis/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  toggleEmiPaid: (id: string, adjustBalance: boolean) =>
    request<Emi>(`/emis/${id}/toggle-paid?adjustBalance=${adjustBalance}`, {
      method: "PATCH",
    }),
  deleteEmi: (id: string) =>
    request<{ deleted: boolean }>(`/emis/${id}`, { method: "DELETE" }),

  // Bills
  createBill: (payload: Partial<Bill>) =>
    request<Bill>("/bills", { method: "POST", body: JSON.stringify(payload) }),
  updateBill: (id: string, payload: Partial<Bill>) =>
    request<Bill>(`/bills/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  toggleBillPaid: (id: string, adjustBalance: boolean) =>
    request<Bill>(`/bills/${id}/toggle-paid?adjustBalance=${adjustBalance}`, {
      method: "PATCH",
    }),
  deleteBill: (id: string) =>
    request<{ deleted: boolean }>(`/bills/${id}`, { method: "DELETE" }),

  // Debts
  createDebt: (payload: Partial<Debt>) =>
    request<Debt>("/debts", { method: "POST", body: JSON.stringify(payload) }),
  updateDebt: (id: string, payload: Partial<Debt>) =>
    request<Debt>(`/debts/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  repayDebt: (
    id: string,
    amount: number,
    adjustBalance: boolean,
    meta?: {
      sendWhatsappReceipt?: boolean;
      transactionId?: string;
      paymentMethod?: string;
      paymentApp?: string;
      paymentDate?: string;
      proofImageDataUrl?: string;
    },
  ) =>
    request<Debt>(`/debts/${id}/repay`, {
      method: "POST",
      body: JSON.stringify({
        amount,
        adjustBalance,
        ...(meta ?? {}),
      }),
    }),
  analyzeDebtReceipt: (imageDataUrl: string) =>
    request<AnalyzedReceiptData>("/debts/analyze-receipt", {
      method: "POST",
      body: JSON.stringify({ imageDataUrl }),
    }),
  sendDebtWhatsappReceipt: (id: string) =>
    request<{
      debtId: string;
      personOrEntity: string;
      delivery: WhatsAppDeliveryResult;
    }>(`/debts/${id}/send-whatsapp`, {
      method: "POST",
    }),
  deleteDebt: (id: string) =>
    request<{ deleted: boolean }>(`/debts/${id}`, { method: "DELETE" }),

  // Per-user WhatsApp QR linking
  getWhatsappStatus: () =>
    request<WhatsAppSessionStatus>("/whatsapp/status"),
  connectWhatsapp: () =>
    request<WhatsAppSessionStatus>("/whatsapp/connect", {
      method: "POST",
    }),
  disconnectWhatsapp: () =>
    request<WhatsAppSessionStatus>("/whatsapp/disconnect", {
      method: "POST",
    }),

  // Home Allowances
  createHomeAllowance: (payload: Partial<HomeAllowance>) =>
    request<HomeAllowance>("/home-allowances", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateHomeAllowance: (id: string, payload: Partial<HomeAllowance>) =>
    request<HomeAllowance>(`/home-allowances/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  toggleAllowanceSent: (id: string, adjustBalance: boolean, month?: string) =>
    request<HomeAllowance>(
      `/home-allowances/${id}/toggle-sent?adjustBalance=${adjustBalance}${
        month ? `&month=${encodeURIComponent(month)}` : ""
      }`,
      { method: "PATCH" },
    ),
  deleteHomeAllowance: (id: string) =>
    request<{ deleted: boolean }>(`/home-allowances/${id}`, {
      method: "DELETE",
    }),

  // Expenses
  createExpense: (payload: Partial<Expense> & { deductFromBalance?: boolean }) =>
    request<Expense>("/expenses", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createExpensesBatch: async (
    items: Array<Partial<Expense> & { deductFromBalance?: boolean }>,
  ) => {
    try {
      return await request<{ insertedCount: number; items: Expense[] }>(
        "/expenses/batch",
        {
          method: "POST",
          body: JSON.stringify({ items }),
        },
      );
    } catch (err) {
      if (err instanceof Error && err.message.includes("(404)")) {
        const created: Expense[] = [];
        for (const item of items) {
          created.push(
            await request<Expense>("/expenses", {
              method: "POST",
              body: JSON.stringify(item),
            }),
          );
        }
        return { insertedCount: created.length, items: created };
      }
      throw err;
    }
  },
  updateExpense: (id: string, payload: Partial<Expense>) =>
    request<Expense>(`/expenses/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteExpense: (id: string) =>
    request<{ deleted: boolean; refundedAmount?: number }>(`/expenses/${id}`, {
      method: "DELETE",
    }),

  // Earnings (Cashback, Incentives & Extra Income)
  createEarning: (payload: Partial<Earning> & { creditToBalance?: boolean }) =>
    request<Earning>("/earnings", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateEarning: (id: string, payload: Partial<Earning>) =>
    request<Earning>(`/earnings/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteEarning: (id: string) =>
    request<{ deleted: boolean; reversedAmount?: number }>(`/earnings/${id}`, {
      method: "DELETE",
    }),

  // Savings Goals
  createGoal: (payload: Partial<SavingsGoal>) =>
    request<SavingsGoal>("/goals", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateGoal: (id: string, payload: Partial<SavingsGoal>) =>
    request<SavingsGoal>(`/goals/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  contributeGoal: (id: string, amount: number, deductFromBalance: boolean) =>
    request<SavingsGoal>(`/goals/${id}/contribute`, {
      method: "POST",
      body: JSON.stringify({ amount, deductFromBalance }),
    }),
  deleteGoal: (id: string) =>
    request<{ deleted: boolean }>(`/goals/${id}`, { method: "DELETE" }),

  // Hobby Tracker & Live Web Search
  searchHobbies: (q: string, category: HobbyCategory = "MOVIE") =>
    request<HobbySearchResult[]>(
      `/hobbies/search?q=${encodeURIComponent(q)}&category=${encodeURIComponent(category)}`,
    ),
  listHobbies: (category?: HobbyCategory, status?: HobbyStatus) => {
    const params = new URLSearchParams();
    if (category) params.set("category", category);
    if (status) params.set("status", status);
    const qs = params.toString();
    return request<HobbyItem[]>(`/hobbies${qs ? `?${qs}` : ""}`);
  },
  createHobby: (payload: Partial<HobbyItem>) =>
    request<HobbyItem>("/hobbies", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateHobby: (id: string, payload: Partial<HobbyItem>) =>
    request<HobbyItem>(`/hobbies/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteHobby: (id: string) =>
    request<{ deleted: boolean }>(`/hobbies/${id}`, { method: "DELETE" }),

  // Advanced Budgeting
  getBudgetSummary: (month: string) =>
    request<BudgetSummaryData>(`/budgets?month=${encodeURIComponent(month)}`),
  upsertBudget: (
    payload: {
      monthlyBudget?: number;
      yearlyBudget?: number;
      rolloverEnabled?: boolean;
      rolloverStartMonth?: string;
      alertThresholdPercent?: number;
      savingsTargetPercent?: number;
      categoryLimits?: Array<{
        category: string;
        monthlyLimit: number;
        rolloverEnabled?: boolean;
      }>;
    },
    month?: string,
  ) =>
    request<BudgetSummaryData>(
      `/budgets${month ? `?month=${encodeURIComponent(month)}` : ""}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      },
    ),
  setCategoryLimit: (
    payload: {
      category: string;
      monthlyLimit: number;
      rolloverEnabled?: boolean;
    },
    month?: string,
  ) =>
    request<BudgetSummaryData>(
      `/budgets/category-limit${month ? `?month=${encodeURIComponent(month)}` : ""}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      },
    ),
  setMonthlyBudgetOverride: (month: string, monthlyBudget: number) =>
    request<BudgetSummaryData>("/budgets/override", {
      method: "PUT",
      body: JSON.stringify({ month, monthlyBudget }),
    }),
  clearMonthlyBudgetOverride: (month: string) =>
    request<BudgetSummaryData>(
      `/budgets/override/${encodeURIComponent(month)}`,
      {
        method: "DELETE",
      },
    ),
  applyRecommendedBudget: (month: string, includeCategories = true) =>
    request<BudgetSummaryData>(
      `/budgets/apply-recommended?month=${encodeURIComponent(month)}&includeCategories=${includeCategories}`,
      {
        method: "POST",
      },
    ),

  // Google Drive Monthly Report PDF Backups (Web App Only)
  getGdriveBackupStatus: () =>
    request<GdriveBackupStatus>("/backups/gdrive"),
  triggerMonthlyPdfGdriveBackup: (month: string) =>
    request<{ record: MonthlyPdfBackupRecord; status: GdriveBackupStatus }>(
      "/backups/gdrive/monthly-pdf",
      {
        method: "POST",
        body: JSON.stringify({ month }),
      },
    ),
  updateGdriveBackupSettings: (settings: {
    autoBackupEnabled?: boolean;
    gdriveFolderUrl?: string;
  }) =>
    request<GdriveBackupStatus>("/backups/gdrive/settings", {
      method: "PATCH",
      body: JSON.stringify(settings),
    }),
  downloadMonthlyReportPdfFromServer: async (month: string) => {
    const token = getStoredToken();
    const res = await fetch(
      `${API_BASE}/backups/gdrive/download?month=${encodeURIComponent(month)}`,
      {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        cache: "no-store",
      },
    );
    if (!res.ok) {
      throw new Error(`Failed to generate Monthly Report PDF (${res.status})`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `aurum-vault-monthly-report-${month}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },
};

export function getCurrentDateKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatMoney(amount: number, symbol = "₹"): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(Math.round(safe));
  return `${symbol}${formatted}`;
}
