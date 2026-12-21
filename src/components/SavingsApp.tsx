"use client";

import {
  BarChart3,
  Bot,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Coins,
  Compass,
  CreditCard,
  FileDown,
  Fuel,
  Home,
  Landmark,
  LayoutDashboard,
  LogOut,
  PiggyBank,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  User,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  api,
  clearAuthSession,
  decodeUserFromToken,
  formatMoney,
  getCachedDashboard,
  getCachedIntelligence,
  getLastActiveTab,
  getStoredToken,
  getStoredUser,
  getTokenExpiryMs,
  isTokenExpired,
  setCachedDashboard,
  setCachedIntelligence,
  setLastActiveTab,
  UnauthorizedError,
  updateStoredUser,
} from "@/lib/api";
import type {
  AuthResponse,
  AuthUser,
  DashboardData,
  Expense,
  IntelligenceData,
} from "@/lib/types";
import { AuthView } from "./AuthView";
import { CommitmentsSection } from "./CommitmentsSection";
import { DebtHomeSection } from "./DebtHomeSection";
import { EarningsSection } from "./EarningsSection";
import { ExpensesSection } from "./ExpensesSection";
import { GoalsSection } from "./GoalsSection";
import { OverviewSection, type VaultNavTab } from "./OverviewSection";

const TabChunkFallback = () => (
  <div className="h-48 animate-pulse rounded-2xl border border-[#3E4C59]/55 bg-[#0F1B26]" />
);

const AnalyticsSection = dynamic(
  () => import("./AnalyticsSection").then((m) => m.AnalyticsSection),
  { ssr: false, loading: TabChunkFallback },
);
const AssistantSection = dynamic(
  () => import("./AssistantSection").then((m) => m.AssistantSection),
  { ssr: false, loading: TabChunkFallback },
);
const ForecastSection = dynamic(
  () => import("./ForecastSection").then((m) => m.ForecastSection),
  { ssr: false, loading: TabChunkFallback },
);
const HobbyTrackerSection = dynamic(
  () => import("./HobbyTrackerSection").then((m) => m.HobbyTrackerSection),
  { ssr: false, loading: TabChunkFallback },
);
const NetWorthSection = dynamic(
  () => import("./NetWorthSection").then((m) => m.NetWorthSection),
  { ssr: false, loading: TabChunkFallback },
);
const InvoiceModal = dynamic(
  () => import("./InvoiceModal").then((m) => m.InvoiceModal),
  { ssr: false },
);
const ProfileModal = dynamic(
  () => import("./ProfileModal").then((m) => m.ProfileModal),
  { ssr: false },
);

const INTELLIGENCE_TABS = new Set<VaultNavTab>([
  "overview",
  "net_worth",
  "analytics",
  "forecast",
  "assistant",
]);

const NAV_ITEMS: Array<{
  id: VaultNavTab;
  label: string;
  mobileLabel: string;
  group: "CORE" | "INTEL";
  icon: typeof LayoutDashboard;
}> = [
  {
    id: "overview",
    label: "Overview",
    mobileLabel: "Home",
    group: "CORE",
    icon: LayoutDashboard,
  },
  {
    id: "expenses",
    label: "My Expenses",
    mobileLabel: "Expenses",
    group: "CORE",
    icon: Fuel,
  },
  {
    id: "earnings",
    label: "Earnings & Cashback",
    mobileLabel: "Earnings",
    group: "CORE",
    icon: Coins,
  },
  {
    id: "commitments",
    label: "EMIs & Bills",
    mobileLabel: "EMI/Bills",
    group: "CORE",
    icon: CreditCard,
  },
  {
    id: "debt_home",
    label: "Debt & Home",
    mobileLabel: "Debt/Home",
    group: "CORE",
    icon: Home,
  },
  {
    id: "goals",
    label: "Savings Goals",
    mobileLabel: "Goals",
    group: "CORE",
    icon: PiggyBank,
  },
  {
    id: "hobby",
    label: "Hobby Tracker",
    mobileLabel: "Hobbies",
    group: "CORE",
    icon: Clapperboard,
  },
  {
    id: "net_worth",
    label: "Net Worth",
    mobileLabel: "Net Worth",
    group: "INTEL",
    icon: Landmark,
  },
  {
    id: "analytics",
    label: "Expense Analytics",
    mobileLabel: "Analytics",
    group: "INTEL",
    icon: BarChart3,
  },
  {
    id: "forecast",
    label: "Forecasting",
    mobileLabel: "Forecast",
    group: "INTEL",
    icon: Compass,
  },
  {
    id: "assistant",
    label: "AI Assistant",
    mobileLabel: "AI Chat",
    group: "INTEL",
    icon: Bot,
  },
];

function shiftMonth(monthKey: string, delta: number): string {
  if (!monthKey) return monthKey;
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function formatMonthLabel(monthKey: string): string {
  if (!monthKey) return "Loading...";
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
}

export function SavingsApp() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeTab, setActiveTabState] = useState<VaultNavTab>("overview");
  const [activeMonth, setActiveMonth] = useState("");
  const [data, setData] = useState<DashboardData | null>(null);
  const [intelligence, setIntelligence] = useState<IntelligenceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [earningModalOpen, setEarningModalOpen] = useState(false);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    undo?: () => void;
  } | null>(null);
  const toastTimerRef = useRef<number | undefined>(undefined);

  const showToast = useCallback((message: string, undo?: () => void) => {
    if (toastTimerRef.current !== undefined) {
      window.clearTimeout(toastTimerRef.current);
    }
    const id = Date.now();
    setToast({ id, message, undo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  }, []);

  const setActiveTab = useCallback((nextTab: VaultNavTab) => {
    setActiveTabState(nextTab);
    setLastActiveTab(nextTab);
  }, []);

  const handleSignOut = useCallback(() => {
    clearAuthSession();
    setAuthUser(null);
    setData(null);
    setIntelligence(null);
    setError(null);
  }, []);

  // Verify existing JWT session on mount without clearing on transient network/cold-start errors
  useEffect(() => {
    let cancelled = false;
    const token = getStoredToken();
    const cachedUser = getStoredUser() ?? decodeUserFromToken(token);
    const currentMonth = new Date().toISOString().slice(0, 7);

    if (!token || isTokenExpired(token)) {
      if (token) {
        clearAuthSession();
      }
      Promise.resolve().then(() => {
        if (cancelled) return;
        setActiveMonth(currentMonth);
        setAuthReady(true);
        setLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }

    const savedTab = getLastActiveTab() as VaultNavTab | null;
    if (savedTab && NAV_ITEMS.some((item) => item.id === savedTab)) {
      Promise.resolve().then(() => {
        if (!cancelled) setActiveTabState(savedTab);
      });
    }

    if (cachedUser) {
      Promise.resolve().then(() => {
        if (cancelled) return;
        setAuthUser(cachedUser);
        setActiveMonth(currentMonth);
        setAuthReady(true);
      });
    }

    api
      .me()
      .then((user) => {
        if (cancelled) return;
        const resolved = user ?? cachedUser;
        if (resolved) {
          updateStoredUser(resolved);
          setAuthUser(resolved);
        }
        setActiveMonth(currentMonth);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof UnauthorizedError) {
          clearAuthSession();
          setAuthUser(null);
          setActiveMonth(currentMonth);
          return;
        }
        // Keep the stored 7-day session intact if the backend is waking up or offline
        const savedTab = getLastActiveTab() as VaultNavTab | null;
    if (savedTab && NAV_ITEMS.some((item) => item.id === savedTab)) {
      Promise.resolve().then(() => {
        if (!cancelled) setActiveTabState(savedTab);
      });
    }

    if (cachedUser) {
          setAuthUser(cachedUser);
          setActiveMonth(currentMonth);
        }
      })
      .finally(() => {
        if (!cancelled) setAuthReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Automatically log out when the 7-day session expires (on timer or tab resume)
  useEffect(() => {
    if (!authUser) return;

    const verifyNotExpired = () => {
      const token = getStoredToken();
      if (!token || isTokenExpired(token)) {
        handleSignOut();
        return true;
      }
      return false;
    };

    if (verifyNotExpired()) return;

    const expiryMs = getTokenExpiryMs(getStoredToken());
    const MAX_TIMEOUT_MS = 2_147_483_647;
    let timerId: number | undefined;

    if (expiryMs !== null) {
      const remaining = Math.max(0, expiryMs - Date.now());
      timerId = window.setTimeout(() => {
        verifyNotExpired();
      }, Math.min(remaining, MAX_TIMEOUT_MS));
    }

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        verifyNotExpired();
      }
    };

    window.addEventListener("focus", onVisibilityOrFocus);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);

    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      window.removeEventListener("focus", onVisibilityOrFocus);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
    };
  }, [authUser, handleSignOut]);

  const refreshIntelligenceInBackground = useCallback(
    (userId: string, monthToLoad: string) => {
      api
        .getIntelligence(monthToLoad)
        .then((intel) => {
          setCachedIntelligence(userId, monthToLoad, intel);
          setIntelligence(intel);
        })
        .catch(() => undefined);
    },
    [],
  );

  const loadAll = useCallback(async () => {
    if (!authUser) return;
    const monthToLoad = activeMonth || new Date().toISOString().slice(0, 7);
    const cachedDash = getCachedDashboard(authUser.id, monthToLoad);
    const cachedIntel = getCachedIntelligence(authUser.id, monthToLoad);

    if (cachedDash && (!data || data.month !== monthToLoad)) {
      setData(cachedDash);
      if (cachedIntel) setIntelligence(cachedIntel);
      setLoading(false);
      setSyncing(true);
    } else if (!data || data.month !== monthToLoad) {
      setLoading(true);
    } else {
      setSyncing(true);
    }
    setError(null);

    try {
      const dash = await api.getDashboard(monthToLoad);
      setActiveMonth(monthToLoad);
      setData(dash);
      setCachedDashboard(authUser.id, monthToLoad, dash);
      if (INTELLIGENCE_TABS.has(activeTab) || cachedIntel === null) {
        refreshIntelligenceInBackground(authUser.id, monthToLoad);
      }
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleSignOut();
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your account data right now.",
      );
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, [
    activeMonth,
    activeTab,
    authUser,
    data,
    handleSignOut,
    refreshIntelligenceInBackground,
  ]);

  useEffect(() => {
    if (!authReady || !authUser) return;
    let cancelled = false;
    const monthToLoad = activeMonth || new Date().toISOString().slice(0, 7);

    const cachedDash = getCachedDashboard(authUser.id, monthToLoad);
    const cachedIntel = getCachedIntelligence(authUser.id, monthToLoad);
    Promise.resolve().then(() => {
      if (cancelled) return;
      if (cachedDash) {
        setData(cachedDash);
        if (cachedIntel) setIntelligence(cachedIntel);
        setLoading(false);
        setSyncing(true);
      }
    });

    api
      .getDashboard(monthToLoad)
      .then((dash) => {
        if (cancelled) return;
        if (!activeMonth) setActiveMonth(monthToLoad);
        setData(dash);
        setCachedDashboard(authUser.id, monthToLoad, dash);
        setError(null);
        refreshIntelligenceInBackground(authUser.id, monthToLoad);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof UnauthorizedError) {
          handleSignOut();
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load your account data right now.",
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setSyncing(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    activeMonth,
    authReady,
    authUser,
    handleSignOut,
    refreshIntelligenceInBackground,
  ]);

  // Lazy-load intelligence on demand when switching to an intelligence tab
  useEffect(() => {
    if (!authReady || !authUser || !INTELLIGENCE_TABS.has(activeTab)) return;
    const monthToLoad = activeMonth || new Date().toISOString().slice(0, 7);
    if (intelligence && intelligence.month === monthToLoad) return;
    refreshIntelligenceInBackground(authUser.id, monthToLoad);
  }, [
    activeMonth,
    activeTab,
    authReady,
    authUser,
    intelligence,
    refreshIntelligenceInBackground,
  ]);

  async function runActionWithResult<T>(
    label: string,
    fn: () => Promise<T>,
    toastMsg?: string,
  ): Promise<T | undefined> {
    if (data) {
      setSyncing(true);
    } else {
      setBusyMessage(label);
    }
    setError(null);
    try {
      const result = await fn();
      const monthToLoad = activeMonth || new Date().toISOString().slice(0, 7);
      const dash = await api.getDashboard(monthToLoad);
      setData(dash);
      if (authUser) {
        setCachedDashboard(authUser.id, monthToLoad, dash);
        if (INTELLIGENCE_TABS.has(activeTab)) {
          refreshIntelligenceInBackground(authUser.id, monthToLoad);
        }
      }
      if (toastMsg) showToast(toastMsg);
      return result;
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleSignOut();
        return undefined;
      }
      setError(err instanceof Error ? err.message : "Action failed");
      return undefined;
    } finally {
      setBusyMessage(null);
      setSyncing(false);
    }
  }

  async function runAction(
    label: string,
    fn: () => Promise<unknown>,
    toastMsg?: string,
  ) {
    await runActionWithResult(label, fn, toastMsg);
  }

  async function handleAddExpenseOptimistic(
    payload: Partial<Expense> & { deductFromBalance?: boolean },
  ) {
    const amt = Number(payload.amount) || 0;
    const shouldDeduct = payload.deductFromBalance !== false;
    const tempId = `temp-${Date.now()}`;
    const optimisticExpense: Expense = {
      _id: tempId,
      title: payload.title || payload.category || "Expense",
      category: payload.category || "Other",
      amount: amt,
      date: payload.date || new Date().toISOString().slice(0, 10),
      month: (payload.date || new Date().toISOString()).slice(0, 7),
      paymentMethod: payload.paymentMethod || "UPI",
      deductedFromBalance: shouldDeduct,
      note: payload.note || "",
    };

    const prevSnapshot = data;
    if (data && amt > 0) {
      setData({
        ...data,
        expenses: [optimisticExpense, ...data.expenses],
        profile: {
          ...data.profile,
          currentBankBalance: shouldDeduct
            ? data.profile.currentBankBalance - amt
            : data.profile.currentBankBalance,
        },
        summary: {
          ...data.summary,
          totalMonthExpenses: data.summary.totalMonthExpenses + amt,
          currentBankBalance: shouldDeduct
            ? data.summary.currentBankBalance - amt
            : data.summary.currentBankBalance,
        },
      });
      showToast(
        `Logged ${optimisticExpense.title} (${formatMoney(amt, data.profile.currencySymbol)})`,
      );
    }

    setSyncing(true);
    setError(null);
    try {
      await api.createExpense(payload);
      const monthToLoad = activeMonth || new Date().toISOString().slice(0, 7);
      const dash = await api.getDashboard(monthToLoad);
      setData(dash);
      if (authUser) {
        setCachedDashboard(authUser.id, monthToLoad, dash);
        if (INTELLIGENCE_TABS.has(activeTab)) {
          refreshIntelligenceInBackground(authUser.id, monthToLoad);
        }
      }
    } catch (err) {
      if (prevSnapshot) setData(prevSnapshot);
      if (err instanceof UnauthorizedError) {
        handleSignOut();
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to save expense");
    } finally {
      setSyncing(false);
    }
  }

  async function handleDeleteExpenseOptimistic(id: string) {
    const prevSnapshot = data;
    const removed = data?.expenses.find((e) => e._id === id);

    if (data && removed) {
      const refund =
        removed.deductedFromBalance !== false ? removed.amount : 0;
      setData({
        ...data,
        expenses: data.expenses.filter((e) => e._id !== id),
        profile: {
          ...data.profile,
          currentBankBalance: data.profile.currentBankBalance + refund,
        },
        summary: {
          ...data.summary,
          totalMonthExpenses: Math.max(
            0,
            data.summary.totalMonthExpenses - removed.amount,
          ),
          currentBankBalance: data.summary.currentBankBalance + refund,
        },
      });
      showToast(`Removed ${removed.title}`, () => {
        void handleAddExpenseOptimistic({
          title: removed.title,
          category: removed.category,
          amount: removed.amount,
          date: removed.date,
          paymentMethod: removed.paymentMethod,
          note: removed.note,
          deductFromBalance: removed.deductedFromBalance !== false,
        });
      });
    }

    setSyncing(true);
    setError(null);
    try {
      await api.deleteExpense(id);
      const monthToLoad = activeMonth || new Date().toISOString().slice(0, 7);
      const dash = await api.getDashboard(monthToLoad);
      setData(dash);
      if (authUser) {
        setCachedDashboard(authUser.id, monthToLoad, dash);
        if (INTELLIGENCE_TABS.has(activeTab)) {
          refreshIntelligenceInBackground(authUser.id, monthToLoad);
        }
      }
    } catch (err) {
      if (prevSnapshot) setData(prevSnapshot);
      if (err instanceof UnauthorizedError) {
        handleSignOut();
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to delete expense");
    } finally {
      setSyncing(false);
    }
  }

  function handleAuthSuccess(auth: AuthResponse) {
    setAuthUser(auth.user);
    setLoading(true);
    setError(null);
    if (!activeMonth) {
      setActiveMonth(new Date().toISOString().slice(0, 7));
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#242D35] flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#37ABFF] border-t-transparent" />
      </div>
    );
  }

  if (!authUser) {
    return <AuthView onSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="min-h-screen bg-[#242D35] text-zinc-100 pb-24 lg:pb-0 lg:pl-64">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col justify-between gap-4 overflow-y-auto border-r border-[#3E4C59]/55 bg-[#0F1B26] p-5 lg:flex">
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#37ABFF]/40 bg-gradient-to-br from-[#2F51FF]/25 to-[#0E33F3]/5 text-[#57A4F2]">
              <PiggyBank className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold tracking-tight text-white">
                AURUM VAULT
              </h1>
              <p className="truncate text-[11px] text-zinc-400">
                {authUser.name}
              </p>
            </div>
          </div>

          <nav className="space-y-4">
            <div className="space-y-1">
              <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Core Vault
              </p>
              {NAV_ITEMS.filter((i) => i.group === "CORE").map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                      active
                        ? "border border-[#37ABFF]/30 bg-[#0E33F3]/12 text-[#57A4F2]"
                        : "border border-transparent text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1">
              <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-[#57A4F2]/80">
                Intelligence OS
              </p>
              {NAV_ITEMS.filter((i) => i.group === "INTEL").map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                      active
                        ? "border border-[#37ABFF]/30 bg-[#0E33F3]/12 text-[#57A4F2]"
                        : "border border-transparent text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>

          {data && (
            <div className="rounded-2xl border border-[#3E4C59]/55 bg-[#0F1B26] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>Bank Balance</span>
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(true)}
                  className="text-[#57A4F2] hover:underline"
                >
                  Edit
                </button>
              </div>
              <p className="text-lg font-bold text-white tabular-nums">
                {formatMoney(
                  data.profile.currentBankBalance,
                  data.profile.currencySymbol,
                )}
              </p>
              <div className="border-t border-[#3E4C59]/55 pt-2 text-[11px] text-zinc-400 flex justify-between tabular-nums">
                <span>Salary</span>
                <span className="text-zinc-200 font-medium">
                  {formatMoney(
                    data.profile.currentSalary,
                    data.profile.currencySymbol,
                  )}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setInvoiceModalOpen(true)}
            disabled={!data}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#37ABFF]/30 bg-[#0E33F3]/10 px-3 py-2 text-xs font-semibold text-[#57A4F2] transition hover:bg-[#0E33F3]/20 disabled:opacity-50"
          >
            <FileDown className="h-3.5 w-3.5" />
            Download Full Invoice
          </button>
          <button
            type="button"
            onClick={() =>
              runAction("Starting new month...", () => api.startNewMonth())
            }
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#3E4C59]/65 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Monthly Dues
          </button>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] px-3 py-2.5 text-[11px] text-[#B0B8BF]">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <User className="h-3.5 w-3.5 shrink-0 text-[#57A4F2]" />
              <span
                className="break-all leading-snug text-[#F5F6F7]"
                title={authUser.email}
              >
                {authUser.email}
              </span>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign Out"
              className="shrink-0 rounded-md p-1 text-[#B0B8BF] transition hover:bg-white/10 hover:text-[#57A4F2]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Top Sticky Header (Mobile & Desktop) */}
      <header className="sticky top-0 z-20 border-b border-[#3E4C59]/55 bg-[#0F1B26]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#37ABFF]/40 bg-[#0E33F3]/15 text-[#57A4F2]">
              <PiggyBank className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold tracking-tight text-white">
              AURUM
            </span>
          </div>

          {/* Month Switcher */}
          <div className="flex items-center gap-1 rounded-xl border border-[#3E4C59]/65 bg-[#0F1B26] p-1">
            <button
              type="button"
              onClick={() => setActiveMonth((m) => shiftMonth(m, -1))}
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/5 hover:text-zinc-100"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[84px] text-center text-xs font-semibold text-zinc-100">
              {formatMonthLabel(activeMonth)}
            </span>
            <button
              type="button"
              onClick={() => setActiveMonth((m) => shiftMonth(m, 1))}
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/5 hover:text-zinc-100"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            {(busyMessage || syncing) && (
              <span className="hidden items-center gap-1.5 text-xs text-[#57A4F2] sm:inline-flex">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#37ABFF]" />
                {busyMessage || "Syncing..."}
              </span>
            )}
            <button
              type="button"
              onClick={() => setInvoiceModalOpen(true)}
              disabled={!data}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#3E4C59]/65 bg-[#0F1B26] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-[#37ABFF]/40 disabled:opacity-50"
              title="Download Full Invoice / Statement"
            >
              <FileDown className="h-3.5 w-3.5 text-[#57A4F2]" />
              <span className="hidden sm:inline">Invoice</span>
            </button>
            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#3E4C59]/65 bg-[#0F1B26] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-[#37ABFF]/40"
              title="Salary & Bank Settings"
            >
              <Settings className="h-3.5 w-3.5 text-[#57A4F2]" />
              <span className="hidden sm:inline">Salary & Balance</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("earnings");
                setEarningModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
              title="Log Cashback / Incentive / Earning"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Quick Earning</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("expenses");
                setExpenseModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E33F3] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#2F51FF]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Quick Expense</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign Out"
              className="inline-flex items-center justify-center rounded-xl border border-[#3E4C59]/65 bg-[#0F1B26] p-2 text-zinc-400 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2] lg:hidden"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {error && (
          <div className="mb-6 flex flex-col justify-between gap-3 rounded-2xl border border-[#37ABFF]/40 bg-[#0E33F3]/10 p-4 text-xs text-zinc-200 sm:flex-row sm:items-center">
            <div>
              <p className="font-semibold text-[#57A4F2]">
                Action / Connection Notice
              </p>
              <p className="mt-0.5 text-zinc-300">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0E33F3] px-3.5 py-2 font-semibold text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        )}

        {loading && !data ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-32 animate-pulse rounded-2xl border border-[#3E4C59]/55 bg-[#0F1B26]"
              />
            ))}
          </div>
        ) : data ? (
          <>
            {activeTab === "overview" && (
              <OverviewSection
                data={data}
                intelligence={intelligence}
                onEditProfile={() => setProfileModalOpen(true)}
                onQuickAddExpense={() => {
                  setActiveTab("expenses");
                  setExpenseModalOpen(true);
                }}
                onQuickAddEarning={() => {
                  setActiveTab("earnings");
                  setEarningModalOpen(true);
                }}
                onOpenInvoiceModal={() => setInvoiceModalOpen(true)}
                onToggleSalaryCredited={(adjustBalance = true) =>
                  runAction("Updating salary credit...", () =>
                    api.toggleSalaryCredited(activeMonth, adjustBalance),
                  )
                }
                onToggleEmi={(id) =>
                  runAction("Updating EMI...", () =>
                    api.toggleEmiPaid(id, true),
                  )
                }
                onToggleBill={(id) =>
                  runAction("Updating bill...", () =>
                    api.toggleBillPaid(id, true),
                  )
                }
                onToggleAllowance={(id) =>
                  runAction("Updating allowance...", () =>
                    api.toggleAllowanceSent(id, true, activeMonth),
                  )
                }
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === "expenses" && (
              <ExpensesSection
                expenses={data.expenses}
                categories={data.categories}
                currencySymbol={data.profile.currencySymbol}
                activeMonth={activeMonth}
                monthlyBudget={
                  data.summary.currentSalary > data.summary.monthlySavingsTarget
                    ? data.summary.currentSalary -
                      data.summary.monthlySavingsTarget
                    : data.summary.currentSalary
                }
                externalModalOpen={expenseModalOpen}
                onCloseExternalModal={() => setExpenseModalOpen(false)}
                onAddExpense={handleAddExpenseOptimistic}
                onBatchImportExpenses={(items) =>
                  runAction(
                    `Importing ${items.length} expenses...`,
                    () => api.createExpensesBatch(items),
                    `Imported ${items.length} expenses`,
                  )
                }
                onCreateSplitDebt={(payload) =>
                  runAction(
                    "Recording split debt...",
                    () => api.createDebt(payload),
                    "Split debt recorded",
                  )
                }
                onUpdateExpense={(id, payload) =>
                  runAction(
                    "Updating expense...",
                    () => api.updateExpense(id, payload),
                    "Expense updated",
                  )
                }
                onDeleteExpense={handleDeleteExpenseOptimistic}
                onCreateCategory={(payload) =>
                  runAction("Adding category...", () =>
                    api.createCategory(payload),
                  )
                }
                onUpdateCategory={(id, payload) =>
                  runAction("Updating category...", () =>
                    api.updateCategory(id, payload),
                  )
                }
                onDeleteCategory={(id) =>
                  runAction("Deleting category...", () =>
                    api.deleteCategory(id),
                  )
                }
              />
            )}

            {activeTab === "earnings" && (
              <EarningsSection
                earnings={data.earnings ?? []}
                currentBankBalance={data.profile.currentBankBalance}
                currencySymbol={data.profile.currencySymbol}
                activeMonth={activeMonth}
                savingsGoals={data.savingsGoals}
                externalModalOpen={earningModalOpen}
                onCloseExternalModal={() => setEarningModalOpen(false)}
                onAddEarning={(payload) =>
                  runAction("Crediting earning to balance...", () =>
                    api.createEarning(payload),
                  )
                }
                onRouteToGoal={(goalId, goalAmount, deduct) =>
                  runAction("Routing earning to savings goal...", () =>
                    api.contributeGoal(goalId, goalAmount, deduct),
                  )
                }
                onUpdateEarning={(id, payload) =>
                  runAction("Updating earning...", () =>
                    api.updateEarning(id, payload),
                  )
                }
                onDeleteEarning={(id) =>
                  runAction("Deleting earning...", () => api.deleteEarning(id))
                }
              />
            )}

            {activeTab === "commitments" && (
              <CommitmentsSection
                emis={data.emis}
                bills={data.bills}
                categories={data.categories}
                currencySymbol={data.profile.currencySymbol}
                user={authUser}
                vaultName={data.profile.ownerName}
                activeMonth={activeMonth}
                salaryDay={data.profile.salaryDay}
                salaryIsFlexible={data.profile.salaryIsFlexible}
                salaryCreditedThisMonth={data.summary.salaryCreditedThisMonth}
                currentSalary={data.summary.currentSalary}
                debtManager={intelligence?.debtManager}
                onAddEmi={(payload) =>
                  runAction("Adding EMI...", () => api.createEmi(payload))
                }
                onUpdateEmi={(id, payload) =>
                  runAction("Updating EMI...", () =>
                    api.updateEmi(id, payload),
                  )
                }
                onToggleEmi={(id, adjust) =>
                  runAction("Updating EMI...", () =>
                    api.toggleEmiPaid(id, adjust),
                  )
                }
                onDeleteEmi={(id) =>
                  runAction("Deleting EMI...", () => api.deleteEmi(id))
                }
                onAddBill={(payload) =>
                  runAction("Adding bill...", () => api.createBill(payload))
                }
                onUpdateBill={(id, payload) =>
                  runAction("Updating bill...", () =>
                    api.updateBill(id, payload),
                  )
                }
                onToggleBill={(id, adjust) =>
                  runAction("Updating bill...", () =>
                    api.toggleBillPaid(id, adjust),
                  )
                }
                onDeleteBill={(id) =>
                  runAction("Deleting bill...", () => api.deleteBill(id))
                }
                onCreateCategory={(payload) =>
                  runAction("Adding category...", () =>
                    api.createCategory(payload),
                  )
                }
                onUpdateCategory={(id, payload) =>
                  runAction("Updating category...", () =>
                    api.updateCategory(id, payload),
                  )
                }
                onDeleteCategory={(id) =>
                  runAction("Deleting category...", () =>
                    api.deleteCategory(id),
                  )
                }
              />
            )}

            {activeTab === "debt_home" && (
              <DebtHomeSection
                debts={data.debts}
                homeAllowances={data.homeAllowances}
                currencySymbol={data.profile.currencySymbol}
                activeMonth={activeMonth}
                user={authUser}
                vaultName={data.profile.ownerName}
                onAddDebt={(payload) =>
                  runAction("Saving debt...", () => api.createDebt(payload))
                }
                onUpdateDebt={(id, payload) =>
                  runAction("Updating debt...", () =>
                    api.updateDebt(id, payload),
                  )
                }
                onRepayDebt={(id, amount, adjust, meta) =>
                  runActionWithResult("Recording repayment...", () =>
                    api.repayDebt(id, amount, adjust, meta),
                  )
                }
                onSendDebtWhatsapp={(id) =>
                  runActionWithResult("Sending WhatsApp receipt...", () =>
                    api.sendDebtWhatsappReceipt(id),
                  )
                }
                onDeleteDebt={(id) =>
                  runAction("Deleting debt...", () => api.deleteDebt(id))
                }
                onAddAllowance={(payload) =>
                  runAction("Saving home allowance...", () =>
                    api.createHomeAllowance(payload),
                  )
                }
                onUpdateAllowance={(id, payload) =>
                  runAction("Updating home allowance...", () =>
                    api.updateHomeAllowance(id, payload),
                  )
                }
                onToggleAllowance={(id, adjust) =>
                  runAction("Updating home allowance...", () =>
                    api.toggleAllowanceSent(id, adjust, activeMonth),
                  )
                }
                onDeleteAllowance={(id) =>
                  runAction("Deleting home allowance...", () =>
                    api.deleteHomeAllowance(id),
                  )
                }
              />
            )}

            {activeTab === "goals" && (
              <GoalsSection
                goals={data.savingsGoals}
                currencySymbol={data.profile.currencySymbol}
                user={authUser}
                vaultName={data.profile.ownerName}
                savingsPlanner={intelligence?.savingsPlanner}
                onAddGoal={(payload) =>
                  runAction("Creating goal...", () => api.createGoal(payload))
                }
                onUpdateGoal={(id, payload) =>
                  runAction("Updating goal...", () =>
                    api.updateGoal(id, payload),
                  )
                }
                onContributeGoal={(id, amount, deduct) =>
                  runAction("Adding savings...", () =>
                    api.contributeGoal(id, amount, deduct),
                  )
                }
                onDeleteGoal={(id) =>
                  runAction("Deleting goal...", () => api.deleteGoal(id))
                }
              />
            )}

            {activeTab === "hobby" && (
              <HobbyTrackerSection
                currencySymbol={data.profile.currencySymbol}
              />
            )}

            {["net_worth", "analytics", "forecast", "assistant"].includes(
              activeTab,
            ) &&
              !intelligence && (
                <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-8 text-center space-y-3">
                  <p className="text-sm font-semibold text-zinc-200">
                    Intelligence Engine Unavailable
                  </p>
                  <p className="text-xs text-zinc-400">
                    Unable to load intelligence analytics right now. Make sure the backend is running or retry.
                  </p>
                  <button
                    type="button"
                    onClick={() => void loadAll()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E33F3] px-4 py-2 text-xs font-semibold text-white"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry Intelligence Sync
                  </button>
                </div>
              )}

            {activeTab === "net_worth" && intelligence && (
              <NetWorthSection
                intelligence={intelligence}
                currencySymbol={data.profile.currencySymbol}
                onAddAsset={(payload) =>
                  runAction("Saving asset...", () => api.createAsset(payload))
                }
                onUpdateAsset={(id, payload) =>
                  runAction("Updating asset...", () =>
                    api.updateAsset(id, payload),
                  )
                }
                onDeleteAsset={(id) =>
                  runAction("Deleting asset...", () => api.deleteAsset(id))
                }
              />
            )}

            {activeTab === "analytics" && intelligence && (
              <AnalyticsSection
                intelligence={intelligence}
                currencySymbol={data.profile.currencySymbol}
              />
            )}

            {activeTab === "forecast" && intelligence && (
              <ForecastSection
                intelligence={intelligence}
                currencySymbol={data.profile.currencySymbol}
              />
            )}

            {activeTab === "assistant" && intelligence && (
              <AssistantSection
                intelligence={intelligence}
                activeMonth={activeMonth}
              />
            )}

            <InvoiceModal
              open={invoiceModalOpen}
              onClose={() => setInvoiceModalOpen(false)}
              data={data}
              user={authUser}
            />

            <ProfileModal
              key={`${data.profile._id}-${data.profile.currentSalary}-${data.profile.currentBankBalance}`}
              open={profileModalOpen}
              onClose={() => setProfileModalOpen(false)}
              profile={data.profile}
              onSave={(payload) =>
                runAction("Updating salary & balance...", () =>
                  api.updateProfile(payload),
                )
              }
            />
          </>
        ) : null}
      </main>

      {/* Floating Non-Blocking Toast */}
      {toast && (
        <div className="fixed bottom-20 right-4 z-50 flex items-center gap-3 rounded-2xl border border-[#37ABFF]/45 bg-[#0F1B26]/95 px-4 py-2.5 text-xs text-[#F5F6F7] shadow-[0_12px_32px_rgba(14,51,243,0.3)] backdrop-blur-md lg:bottom-6">
          <span>{toast.message}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                const fn = toast.undo;
                setToast(null);
                fn?.();
              }}
              className="rounded-lg bg-[#0E33F3] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#2F51FF]"
            >
              Undo
            </button>
          )}
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[#3E4C59]/65 bg-[#0F1B26]/95 backdrop-blur-lg lg:hidden">
        <div className="flex overflow-x-auto no-scrollbar">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-w-[72px] flex-1 flex-col items-center justify-center gap-1 px-2 py-2.5 text-[10px] font-medium transition ${
                  active ? "text-[#57A4F2]" : "text-zinc-400"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
