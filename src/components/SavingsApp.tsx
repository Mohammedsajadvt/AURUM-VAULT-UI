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
  Target,
  User,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  api,
  clearAuthSession,
  formatMoney,
  getStoredToken,
  getStoredUser,
  UnauthorizedError,
} from "@/lib/api";
import type {
  AuthResponse,
  AuthUser,
  BudgetSummaryData,
  DashboardData,
  IntelligenceData,
} from "@/lib/types";
import { AnalyticsSection } from "./AnalyticsSection";
import { AssistantSection } from "./AssistantSection";
import { AuthView } from "./AuthView";
import { BudgetsSection } from "./BudgetsSection";
import { CommitmentsSection } from "./CommitmentsSection";
import { DebtHomeSection } from "./DebtHomeSection";
import { EarningsSection } from "./EarningsSection";
import { ExpensesSection } from "./ExpensesSection";
import { ForecastSection } from "./ForecastSection";
import { GoalsSection } from "./GoalsSection";
import { HobbyTrackerSection } from "./HobbyTrackerSection";
import { InvoiceModal } from "./InvoiceModal";
import { NetWorthSection } from "./NetWorthSection";
import { OverviewSection, type VaultNavTab } from "./OverviewSection";
import { ProfileModal } from "./ProfileModal";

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
    id: "budgets",
    label: "Budgets & Limits",
    mobileLabel: "Budgets",
    group: "CORE",
    icon: Target,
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

  const [activeTab, setActiveTab] = useState<VaultNavTab>("overview");
  const [activeMonth, setActiveMonth] = useState("");
  const [data, setData] = useState<DashboardData | null>(null);
  const [intelligence, setIntelligence] = useState<IntelligenceData | null>(null);
  const [budget, setBudget] = useState<BudgetSummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [earningModalOpen, setEarningModalOpen] = useState(false);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);

  const handleSignOut = useCallback(() => {
    clearAuthSession();
    setAuthUser(null);
    setData(null);
    setIntelligence(null);
    setBudget(null);
    setError(null);
  }, []);

  // Verify existing JWT session on mount
  useEffect(() => {
    let cancelled = false;
    const token = getStoredToken();
    const cachedUser = getStoredUser();
    const currentMonth = new Date().toISOString().slice(0, 7);

    if (!token) {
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

    api
      .me()
      .then((user) => {
        if (cancelled) return;
        setAuthUser(user ?? cachedUser);
        setActiveMonth(currentMonth);
      })
      .catch(() => {
        if (cancelled) return;
        clearAuthSession();
        setAuthUser(null);
        setActiveMonth(currentMonth);
      })
      .finally(() => {
        if (!cancelled) setAuthReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const fetchMonthData = useCallback(async (monthToLoad: string) => {
    const [dash, intel, budgetSummary] = await Promise.all([
      api.getDashboard(monthToLoad),
      api.getIntelligence(monthToLoad).catch(() => null),
      api.getBudgetSummary(monthToLoad).catch(() => null),
    ]);
    return { dash, intel, budgetSummary };
  }, []);

  const loadAll = useCallback(async () => {
    if (!authUser) return;
    const monthToLoad = activeMonth || new Date().toISOString().slice(0, 7);
    setLoading(true);
    setError(null);
    try {
      const { dash, intel, budgetSummary } = await fetchMonthData(monthToLoad);
      setActiveMonth(monthToLoad);
      setData(dash);
      setIntelligence(intel);
      setBudget(budgetSummary);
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
    }
  }, [activeMonth, authUser, fetchMonthData, handleSignOut]);

  useEffect(() => {
    if (!authReady || !authUser) return;
    let cancelled = false;
    const monthToLoad = activeMonth || new Date().toISOString().slice(0, 7);
    fetchMonthData(monthToLoad)
      .then(({ dash, intel, budgetSummary }) => {
        if (cancelled) return;
        if (!activeMonth) setActiveMonth(monthToLoad);
        setData(dash);
        setIntelligence(intel);
        setBudget(budgetSummary);
        setError(null);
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
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeMonth, authReady, authUser, fetchMonthData, handleSignOut]);

  async function runAction(label: string, fn: () => Promise<unknown>) {
    setBusyMessage(label);
    setError(null);
    try {
      await fn();
      const monthToLoad = activeMonth || new Date().toISOString().slice(0, 7);
      const { dash, intel, budgetSummary } = await fetchMonthData(monthToLoad);
      setData(dash);
      setIntelligence(intel);
      setBudget(budgetSummary);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleSignOut();
        return;
      }
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyMessage(null);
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
      <div className="min-h-screen bg-[#09090b] flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#d4af37] border-t-transparent" />
      </div>
    );
  }

  if (!authUser) {
    return <AuthView onSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 pb-24 lg:pb-0 lg:pl-64">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col justify-between border-r border-white/8 bg-[#0c0c0f] p-5 lg:flex">
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#d4af37]/40 bg-gradient-to-br from-[#d4af37]/25 to-[#d4af37]/5 text-[#d4af37]">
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
                        ? "border border-[#d4af37]/30 bg-[#d4af37]/12 text-[#d4af37]"
                        : "border border-transparent text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </span>
                    {item.id === "budgets" &&
                      budget &&
                      budget.notifications.length > 0 && (
                        <span className="rounded-full bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300 tabular-nums">
                          {budget.notifications.length}
                        </span>
                      )}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1">
              <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-[#d4af37]/80">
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
                        ? "border border-[#d4af37]/30 bg-[#d4af37]/12 text-[#d4af37]"
                        : "border border-transparent text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </span>
                    {item.id === "budgets" &&
                      budget &&
                      budget.notifications.length > 0 && (
                        <span className="rounded-full bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300 tabular-nums">
                          {budget.notifications.length}
                        </span>
                      )}
                  </button>
                );
              })}
            </div>
          </nav>

          {data && (
            <div className="rounded-2xl border border-white/8 bg-[#111114] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>Bank Balance</span>
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(true)}
                  className="text-[#d4af37] hover:underline"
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
              <div className="border-t border-white/8 pt-2 text-[11px] text-zinc-400 flex justify-between tabular-nums">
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
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#d4af37]/30 bg-[#d4af37]/10 px-3 py-2 text-xs font-semibold text-[#d4af37] transition hover:bg-[#d4af37]/20 disabled:opacity-50"
          >
            <FileDown className="h-3.5 w-3.5" />
            Download Full Invoice
          </button>
          <button
            type="button"
            onClick={() =>
              runAction("Starting new month...", () => api.startNewMonth())
            }
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-[#d4af37]/40 hover:text-[#d4af37]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Monthly Dues
          </button>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#111114] px-3 py-2 text-[11px] text-zinc-400">
            <div className="flex min-w-0 items-center gap-2">
              <User className="h-3.5 w-3.5 shrink-0 text-[#d4af37]" />
              <span className="truncate">{authUser.email}</span>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign Out"
              className="shrink-0 rounded-md p-1 text-zinc-400 transition hover:bg-white/10 hover:text-[#d4af37]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Top Sticky Header (Mobile & Desktop) */}
      <header className="sticky top-0 z-20 border-b border-white/8 bg-[#09090b]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#d4af37]/40 bg-[#d4af37]/15 text-[#d4af37]">
              <PiggyBank className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold tracking-tight text-white">
              AURUM
            </span>
          </div>

          {/* Month Switcher */}
          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#111114] p-1">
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
            {busyMessage && (
              <span className="hidden text-xs text-[#d4af37] sm:inline">
                {busyMessage}
              </span>
            )}
            <button
              type="button"
              onClick={() => setInvoiceModalOpen(true)}
              disabled={!data}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#111114] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-[#d4af37]/40 disabled:opacity-50"
              title="Download Full Invoice / Statement"
            >
              <FileDown className="h-3.5 w-3.5 text-[#d4af37]" />
              <span className="hidden sm:inline">Invoice</span>
            </button>
            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#111114] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-[#d4af37]/40"
              title="Salary & Bank Settings"
            >
              <Settings className="h-3.5 w-3.5 text-[#d4af37]" />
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#d4af37] px-3 py-2 text-xs font-semibold text-[#09090b] transition hover:bg-[#e5c158]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Quick Expense</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign Out"
              className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-[#111114] p-2 text-zinc-400 transition hover:border-[#d4af37]/40 hover:text-[#d4af37] lg:hidden"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {error && (
          <div className="mb-6 flex flex-col justify-between gap-3 rounded-2xl border border-[#d4af37]/40 bg-[#d4af37]/10 p-4 text-xs text-zinc-200 sm:flex-row sm:items-center">
            <div>
              <p className="font-semibold text-[#d4af37]">
                Action / Connection Notice
              </p>
              <p className="mt-0.5 text-zinc-300">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#d4af37] px-3.5 py-2 font-semibold text-[#09090b]"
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
                className="h-32 animate-pulse rounded-2xl border border-white/8 bg-[#111114]"
              />
            ))}
          </div>
        ) : data ? (
          <>
            {activeTab === "overview" && (
              <OverviewSection
                data={data}
                intelligence={intelligence}
                budget={budget}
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
                onToggleSalaryCredited={() =>
                  runAction("Updating salary credit...", () =>
                    api.toggleSalaryCredited(activeMonth, true),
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
                budget={budget}
                currencySymbol={data.profile.currencySymbol}
                activeMonth={activeMonth}
                externalModalOpen={expenseModalOpen}
                onCloseExternalModal={() => setExpenseModalOpen(false)}
                onAddExpense={(payload) =>
                  runAction("Saving expense...", () =>
                    api.createExpense(payload),
                  )
                }
                onUpdateExpense={(id, payload) =>
                  runAction("Updating expense...", () =>
                    api.updateExpense(id, payload),
                  )
                }
                onDeleteExpense={(id) =>
                  runAction("Deleting expense...", () => api.deleteExpense(id))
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

            {activeTab === "earnings" && (
              <EarningsSection
                earnings={data.earnings ?? []}
                currentBankBalance={data.profile.currentBankBalance}
                currencySymbol={data.profile.currencySymbol}
                activeMonth={activeMonth}
                externalModalOpen={earningModalOpen}
                onCloseExternalModal={() => setEarningModalOpen(false)}
                onAddEarning={(payload) =>
                  runAction("Crediting earning to balance...", () =>
                    api.createEarning(payload),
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

            {activeTab === "budgets" &&
              (budget ? (
                <BudgetsSection
                  budget={budget}
                  currencySymbol={data.profile.currencySymbol}
                  activeMonth={activeMonth}
                  onUpsertBudget={(payload) =>
                    runAction("Updating budgets...", () =>
                      api.upsertBudget(payload, activeMonth),
                    )
                  }
                  onSetCategoryLimit={(payload) =>
                    runAction("Saving category limit...", () =>
                      api.setCategoryLimit(payload, activeMonth),
                    )
                  }
                  onSetMonthlyOverride={(month, amount) =>
                    runAction("Saving monthly override...", () =>
                      api.setMonthlyBudgetOverride(month, amount),
                    )
                  }
                  onClearMonthlyOverride={(month) =>
                    runAction("Clearing monthly override...", () =>
                      api.clearMonthlyBudgetOverride(month),
                    )
                  }
                  onApplyRecommended={(includeCategories) =>
                    runAction("Applying recommended budget...", () =>
                      api.applyRecommendedBudget(
                        activeMonth,
                        includeCategories,
                      ),
                    )
                  }
                />
              ) : (
                <div className="rounded-2xl border border-white/10 bg-[#111114] p-8 text-center space-y-3">
                  <p className="text-sm font-semibold text-zinc-200">
                    Budget Engine Unavailable
                  </p>
                  <p className="text-xs text-zinc-400">
                    Unable to load advanced budgeting data right now. Make sure the backend is running or retry.
                  </p>
                  <button
                    type="button"
                    onClick={() => void loadAll()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#d4af37] px-4 py-2 text-xs font-semibold text-[#09090b]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry Budget Sync
                  </button>
                </div>
              ))}

            {activeTab === "commitments" && (
              <CommitmentsSection
                emis={data.emis}
                bills={data.bills}
                categories={data.categories}
                currencySymbol={data.profile.currencySymbol}
                user={authUser}
                vaultName={data.profile.ownerName}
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

            {activeTab === "earnings" && (
              <EarningsSection
                earnings={data.earnings ?? []}
                currentBankBalance={data.profile.currentBankBalance}
                currencySymbol={data.profile.currencySymbol}
                activeMonth={activeMonth}
                externalModalOpen={earningModalOpen}
                onCloseExternalModal={() => setEarningModalOpen(false)}
                onAddEarning={(payload) =>
                  runAction("Crediting earning to balance...", () =>
                    api.createEarning(payload),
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
                onRepayDebt={(id, amount, adjust) =>
                  runAction("Recording repayment...", () =>
                    api.repayDebt(id, amount, adjust),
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
                <div className="rounded-2xl border border-white/10 bg-[#111114] p-8 text-center space-y-3">
                  <p className="text-sm font-semibold text-zinc-200">
                    Intelligence Engine Unavailable
                  </p>
                  <p className="text-xs text-zinc-400">
                    Unable to load intelligence analytics right now. Make sure the backend is running or retry.
                  </p>
                  <button
                    type="button"
                    onClick={() => void loadAll()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#d4af37] px-4 py-2 text-xs font-semibold text-[#09090b]"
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

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#0c0c0f]/95 backdrop-blur-lg lg:hidden">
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
                  active ? "text-[#d4af37]" : "text-zinc-400"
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
