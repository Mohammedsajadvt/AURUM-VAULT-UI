"use client";

import {
  AlertTriangle,
  ArrowRightLeft,
  CalendarRange,
  CheckCircle2,
  Flame,
  Pencil,
  Percent,
  PiggyBank,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import { formatMoney } from "@/lib/api";
import { getCategoryIcon } from "@/lib/icons";
import type { BudgetSummaryData } from "@/lib/types";
import { TrendAreaChart } from "./Charts";
import { Modal } from "./Modal";

interface BudgetsSectionProps {
  budget: BudgetSummaryData;
  currencySymbol: string;
  activeMonth: string;
  onUpsertBudget: (payload: {
    monthlyBudget?: number;
    yearlyBudget?: number;
    rolloverEnabled?: boolean;
    alertThresholdPercent?: number;
    savingsTargetPercent?: number;
    categoryLimits?: Array<{
      category: string;
      monthlyLimit: number;
      rolloverEnabled?: boolean;
    }>;
  }) => Promise<void>;
  onSetCategoryLimit: (payload: {
    category: string;
    monthlyLimit: number;
    rolloverEnabled?: boolean;
  }) => Promise<void>;
  onSetMonthlyOverride: (month: string, monthlyBudget: number) => Promise<void>;
  onClearMonthlyOverride: (month: string) => Promise<void>;
  onApplyRecommended: (includeCategories: boolean) => Promise<void>;
}

export function BudgetsSection({
  budget,
  currencySymbol,
  activeMonth,
  onUpsertBudget,
  onSetCategoryLimit,
  onSetMonthlyOverride,
  onClearMonthlyOverride,
  onApplyRecommended,
}: BudgetsSectionProps) {
  const {
    config,
    monthly,
    yearly,
    dailyAllowance,
    categories,
    notifications,
    recommendation,
    savingsTracking,
  } = budget;

  const [configOpen, setConfigOpen] = useState(false);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<{
    category: string;
    monthlyLimit: string;
    rolloverEnabled: boolean;
  } | null>(null);
  const [bulkEditMode, setBulkEditMode] = useState(false);
  const [bulkLimits, setBulkLimits] = useState<Record<string, string>>({});
  const [chartTab, setChartTab] = useState<"yearly" | "savings">("yearly");

  // Config modal form state
  const [monthlyBudgetInput, setMonthlyBudgetInput] = useState(
    String(config.monthlyBudget || ""),
  );
  const [yearlyBudgetInput, setYearlyBudgetInput] = useState(
    String(config.yearlyBudget || ""),
  );
  const [rolloverEnabled, setRolloverEnabled] = useState(
    config.rolloverEnabled,
  );
  const [alertThreshold, setAlertThreshold] = useState(
    String(config.alertThresholdPercent || 80),
  );
  const [savingsTargetPct, setSavingsTargetPct] = useState(
    String(config.savingsTargetPercent ?? 20),
  );
  const [overrideAmount, setOverrideAmount] = useState(
    config.monthOverrideAmount !== null
      ? String(config.monthOverrideAmount)
      : String(monthly.baseBudget || ""),
  );
  const [saving, setSaving] = useState(false);

  function openConfigModal() {
    setMonthlyBudgetInput(config.monthlyBudget ? String(config.monthlyBudget) : "");
    setYearlyBudgetInput(config.yearlyBudget ? String(config.yearlyBudget) : "");
    setRolloverEnabled(config.rolloverEnabled);
    setAlertThreshold(String(config.alertThresholdPercent || 80));
    setSavingsTargetPct(String(config.savingsTargetPercent ?? 20));
    setConfigOpen(true);
  }

  function openOverrideModal() {
    setOverrideAmount(
      config.monthOverrideAmount !== null
        ? String(config.monthOverrideAmount)
        : String(monthly.baseBudget || ""),
    );
    setOverrideOpen(true);
  }

  function enterBulkEdit() {
    const map: Record<string, string> = {};
    for (const c of categories) {
      map[c.category] = c.baseLimit > 0 ? String(c.baseLimit) : "";
    }
    setBulkLimits(map);
    setBulkEditMode(true);
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpsertBudget({
        monthlyBudget: Math.max(0, Number(monthlyBudgetInput) || 0),
        yearlyBudget: Math.max(0, Number(yearlyBudgetInput) || 0),
        rolloverEnabled,
        alertThresholdPercent: Math.min(
          100,
          Math.max(10, Number(alertThreshold) || 80),
        ),
        savingsTargetPercent: Math.min(
          90,
          Math.max(0, Number(savingsTargetPct) || 0),
        ),
      });
      setConfigOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveOverride(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSetMonthlyOverride(
        activeMonth,
        Math.max(0, Number(overrideAmount) || 0),
      );
      setOverrideOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveCategoryLimit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingCategory) return;
    setSaving(true);
    try {
      await onSetCategoryLimit({
        category: editingCategory.category,
        monthlyLimit: Math.max(0, Number(editingCategory.monthlyLimit) || 0),
        rolloverEnabled: editingCategory.rolloverEnabled,
      });
      setEditingCategory(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveBulkLimits() {
    setSaving(true);
    try {
      const nextLimits = categories
        .map((c) => ({
          category: c.category,
          monthlyLimit: Math.max(0, Number(bulkLimits[c.category]) || 0),
          rolloverEnabled: c.rolloverEnabled,
        }))
        .filter((c) => c.monthlyLimit > 0);
      await onUpsertBudget({ categoryLimits: nextLimits });
      setBulkEditMode(false);
    } finally {
      setSaving(false);
    }
  }

  const statusBadge = (
    status: "UNSET" | "ON_TRACK" | "NEAR_LIMIT" | "OVER_BUDGET" | "NO_LIMIT",
  ) => {
    switch (status) {
      case "OVER_BUDGET":
        return "border-rose-500/40 bg-rose-500/15 text-rose-300";
      case "NEAR_LIMIT":
        return "border-[#d4af37]/40 bg-[#d4af37]/15 text-[#f5dfa0]";
      case "ON_TRACK":
        return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
      default:
        return "border-white/10 bg-white/5 text-zinc-400";
    }
  };

  const progressColor = (
    status: "UNSET" | "ON_TRACK" | "NEAR_LIMIT" | "OVER_BUDGET" | "NO_LIMIT",
  ) => {
    switch (status) {
      case "OVER_BUDGET":
        return "bg-rose-500";
      case "NEAR_LIMIT":
        return "bg-[#d4af37]";
      case "ON_TRACK":
        return "bg-emerald-500";
      default:
        return "bg-zinc-600";
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#111114] p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#d4af37]/30 bg-[#d4af37]/10 text-[#d4af37]">
            <Target className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">
              Advanced Budgeting & Allowance
            </h2>
            <p className="text-xs text-zinc-400">
              Monthly & yearly caps, category limits, rollover, daily allowance & savings rate tracking
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openOverrideModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-[#d4af37]/50 hover:text-[#d4af37]"
          >
            <CalendarRange className="h-3.5 w-3.5" />
            {config.hasMonthOverride
              ? `Override (${activeMonth})`
              : `Customize ${activeMonth}`}
          </button>
          <button
            type="button"
            onClick={openConfigModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#d4af37] px-4 py-2.5 text-xs font-semibold text-[#09090b] transition hover:bg-[#e5c158]"
          >
            <Pencil className="h-3.5 w-3.5" />
            Configure Budgets
          </button>
        </div>
      </div>

      {/* Overspending Notifications */}
      {notifications.length > 0 ? (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
            <ShieldAlert className="h-4 w-4 text-[#d4af37]" />
            Overspending & Budget Notifications ({notifications.length})
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`flex items-start gap-3 rounded-2xl border p-4 text-xs ${
                  n.severity === "CRITICAL"
                    ? "border-rose-500/40 bg-rose-500/10 text-rose-100"
                    : "border-[#d4af37]/40 bg-[#d4af37]/10 text-[#f5dfa0]"
                }`}
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{n.title}</span>
                    <span className="rounded-full border border-current/25 px-2 py-0.5 text-[10px] font-bold uppercase tabular-nums">
                      {n.scope} · {n.utilizationPercent}%
                    </span>
                  </div>
                  <p className="mt-1 text-zinc-300">{n.message}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : monthly.effectiveBudget > 0 ? (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            No overspending alerts for {activeMonth}. Your monthly, yearly, category, and daily spending are all within limits.
          </span>
        </div>
      ) : null}

      {/* 4 Hero KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Monthly Budget + Rollover */}
        <div className="rounded-2xl border border-[#d4af37]/30 bg-gradient-to-br from-[#18181c] via-[#111114] to-[#09090b] p-5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium uppercase tracking-wider text-[#d4af37]">
              <Wallet className="h-3.5 w-3.5" />
              Monthly Budget
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadge(monthly.status)}`}
            >
              {monthly.status === "UNSET"
                ? "Not Set"
                : `${monthly.utilizationPercent}% used`}
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-white tabular-nums">
            {formatMoney(monthly.actualSpent, currencySymbol)}{" "}
            <span className="text-sm font-medium text-zinc-400">
              / {formatMoney(monthly.effectiveBudget, currencySymbol)}
            </span>
          </p>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-zinc-900">
            <div
              className={`h-full rounded-full transition-all duration-500 ${progressColor(monthly.status)}`}
              style={{
                width: `${Math.min(100, monthly.utilizationPercent)}%`,
              }}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 text-[11px] text-zinc-400 tabular-nums">
            <span>
              {monthly.remaining >= 0
                ? `${formatMoney(monthly.remaining, currencySymbol)} left`
                : `Over by ${formatMoney(Math.abs(monthly.remaining), currencySymbol)}`}
            </span>
            {monthly.rolloverAmount > 0 && (
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <ArrowRightLeft className="h-3 w-3" />+
                {formatMoney(monthly.rolloverAmount, currencySymbol)} rollover
              </span>
            )}
          </div>
        </div>

        {/* Daily Spending Allowance */}
        <div className="rounded-2xl border border-white/10 bg-[#111114] p-5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium uppercase tracking-wider text-zinc-400">
              <Flame className="h-3.5 w-3.5 text-[#d4af37]" />
              Daily Allowance
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                dailyAllowance.paceStatus === "OVER_PACE"
                  ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                  : dailyAllowance.paceStatus === "AHEAD"
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                    : "border-white/10 bg-white/5 text-zinc-300"
              }`}
            >
              {dailyAllowance.paceStatus.replace("_", " ")}
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-white tabular-nums">
            {formatMoney(dailyAllowance.safeDailyAllowance, currencySymbol)}
            <span className="text-xs font-normal text-zinc-400"> / day</span>
          </p>
          <p className="mt-2 text-xs text-zinc-400 tabular-nums">
            Today spent:{" "}
            <strong className="text-zinc-100">
              {formatMoney(dailyAllowance.spentToday, currencySymbol)}
            </strong>{" "}
            ·{" "}
            <span
              className={
                dailyAllowance.todayRemaining >= 0
                  ? "text-emerald-300"
                  : "text-rose-300"
              }
            >
              {dailyAllowance.todayRemaining >= 0
                ? `${formatMoney(dailyAllowance.todayRemaining, currencySymbol)} left today`
                : `${formatMoney(Math.abs(dailyAllowance.todayRemaining), currencySymbol)} over today`}
            </span>
          </p>
          <p className="mt-1 text-[11px] text-zinc-500 tabular-nums">
            Base {formatMoney(dailyAllowance.dailyBaseAllowance, currencySymbol)}
            /day · {dailyAllowance.remainingDaysInMonth} day(s) remaining
          </p>
        </div>

        {/* Yearly Budget */}
        <div className="rounded-2xl border border-white/10 bg-[#111114] p-5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium uppercase tracking-wider text-zinc-400">
              <CalendarRange className="h-3.5 w-3.5 text-[#d4af37]" />
              {yearly.year} Yearly Budget
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadge(yearly.status)}`}
            >
              {yearly.status === "UNSET"
                ? "Not Set"
                : `${yearly.utilizationPercent}% YTD`}
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-white tabular-nums">
            {formatMoney(yearly.actualSpentYtd, currencySymbol)}{" "}
            <span className="text-sm font-medium text-zinc-400">
              / {formatMoney(yearly.effectiveYearlyBudget, currencySymbol)}
            </span>
          </p>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-zinc-900">
            <div
              className={`h-full rounded-full transition-all duration-500 ${progressColor(yearly.status)}`}
              style={{
                width: `${Math.min(100, yearly.utilizationPercent)}%`,
              }}
            />
          </div>
          <p className="mt-2.5 text-[11px] text-zinc-400 tabular-nums">
            {yearly.isCustomYearly ? "Custom annual cap" : "12× monthly"} ·
            Projected year-end:{" "}
            <span className="text-zinc-200">
              {formatMoney(yearly.projectedYearEndSpend, currencySymbol)}
            </span>
          </p>
        </div>

        {/* Savings Percentage Tracking */}
        <div className="rounded-2xl border border-white/10 bg-[#111114] p-5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium uppercase tracking-wider text-zinc-400">
              <Percent className="h-3.5 w-3.5 text-[#d4af37]" />
              Savings Rate
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                savingsTracking.onTrack
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                  : "border-rose-500/40 bg-rose-500/15 text-rose-300"
              }`}
            >
              Target {savingsTracking.targetSavingsPercent}%
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-white tabular-nums">
            {savingsTracking.actualSavingsPercent}%
            <span className="ml-2 text-sm font-medium text-[#d4af37]">
              ({formatMoney(savingsTracking.actualSavings, currencySymbol)})
            </span>
          </p>
          <p className="mt-2 text-xs text-zinc-400 tabular-nums">
            Planned at budget:{" "}
            <strong className="text-zinc-200">
              {savingsTracking.budgetedSavingsPercent}%
            </strong>{" "}
            · Yearly:{" "}
            <strong className="text-zinc-200">
              {savingsTracking.yearlySavingsPercent}%
            </strong>
          </p>
          <p className="mt-1 text-[11px] text-zinc-500 tabular-nums">
            {savingsTracking.savingsGap >= 0
              ? `+${formatMoney(savingsTracking.savingsGap, currencySymbol)} ahead of goal`
              : `${formatMoney(Math.abs(savingsTracking.savingsGap), currencySymbol)} below target`}
          </p>
        </div>
      </div>

      {/* Recommended Monthly Budget Card */}
      <div className="rounded-2xl border border-[#d4af37]/30 bg-gradient-to-r from-[#d4af37]/10 via-[#111114] to-[#111114] p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#d4af37]">
              <Sparkles className="h-3.5 w-3.5" />
              Recommended Monthly Budget
            </div>
            <div className="flex flex-wrap items-baseline gap-3">
              <p className="text-2xl font-bold text-white tabular-nums">
                {formatMoney(
                  recommendation.recommendedMonthlyBudget,
                  currencySymbol,
                )}
                <span className="text-xs font-normal text-zinc-400">
                  {" "}
                  / month
                </span>
              </p>
              <span className="text-xs text-zinc-400 tabular-nums">
                ({formatMoney(recommendation.recommendedYearlyBudget, currencySymbol)}
                /yr · Hist. avg{" "}
                {formatMoney(recommendation.historicalAvgExpense, currencySymbol)}
                /mo)
              </span>
            </div>
            <p className="max-w-3xl text-xs text-zinc-300">
              {recommendation.rationale}
            </p>
          </div>
          {recommendation.recommendedMonthlyBudget > 0 && (
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void onApplyRecommended(false)}
                className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-[#d4af37]/50 hover:text-[#d4af37]"
              >
                Apply Monthly Only
              </button>
              <button
                type="button"
                onClick={() => void onApplyRecommended(true)}
                className="rounded-xl bg-[#d4af37] px-4 py-2 text-xs font-semibold text-[#09090b] transition hover:bg-[#e5c158]"
              >
                Apply Monthly + Category Limits
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Budget vs Actual Comparison (Yearly 12M & Savings % Trend) + Rollover Details */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-white/10 bg-[#111114] p-5 lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white">
                {chartTab === "yearly"
                  ? `${yearly.year} Budget vs Actual Comparison`
                  : "6-Month Savings Percentage Tracking"}
              </h3>
              <p className="text-xs text-zinc-400">
                {chartTab === "yearly"
                  ? "Month-by-month budgeted limit vs actual spending across the year"
                  : "Monthly savings rate (%) vs your target savings percentage"}
              </p>
            </div>
            <div className="flex rounded-xl border border-white/10 bg-[#09090b] p-1">
              <button
                type="button"
                onClick={() => setChartTab("yearly")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  chartTab === "yearly"
                    ? "bg-[#d4af37] text-[#09090b]"
                    : "text-zinc-400 hover:text-zinc-100"
                }`}
              >
                Budget vs Actual ({yearly.year})
              </button>
              <button
                type="button"
                onClick={() => setChartTab("savings")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  chartTab === "savings"
                    ? "bg-[#d4af37] text-[#09090b]"
                    : "text-zinc-400 hover:text-zinc-100"
                }`}
              >
                Savings % Trend
              </button>
            </div>
          </div>

          {chartTab === "yearly" ? (
            <div className="max-h-80 overflow-y-auto rounded-xl border border-white/8 bg-[#09090b]">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#111114] text-[10px] uppercase text-zinc-400">
                  <tr>
                    <th className="px-3.5 py-2.5">Month</th>
                    <th className="px-3.5 py-2.5 text-right">Budget</th>
                    <th className="px-3.5 py-2.5 text-right">Actual</th>
                    <th className="px-3.5 py-2.5 text-right">Variance</th>
                    <th className="px-3.5 py-2.5 text-right">Used</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 tabular-nums">
                  {yearly.monthlyBreakdown.map((row) => {
                    const isCurrent = row.month === activeMonth;
                    const over = row.budget > 0 && row.actual > row.budget;
                    return (
                      <tr
                        key={row.month}
                        className={isCurrent ? "bg-[#d4af37]/8" : ""}
                      >
                        <td className="px-3.5 py-2.5 font-medium text-zinc-200">
                          {row.label}{" "}
                          <span className="text-[10px] text-zinc-500">
                            ({row.month})
                          </span>
                          {row.isOverride && (
                            <span className="ml-1.5 rounded bg-[#d4af37]/15 px-1.5 py-0.5 text-[10px] text-[#d4af37]">
                              Custom
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-right text-zinc-300">
                          {formatMoney(row.budget, currencySymbol)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-semibold text-white">
                          {formatMoney(row.actual, currencySymbol)}
                        </td>
                        <td
                          className={`px-3.5 py-2.5 text-right font-medium ${
                            over
                              ? "text-rose-300"
                              : row.budget > 0
                                ? "text-emerald-300"
                                : "text-zinc-500"
                          }`}
                        >
                          {row.budget > 0
                            ? `${row.variance >= 0 ? "+" : ""}${formatMoney(row.variance, currencySymbol)}`
                            : "—"}
                        </td>
                        <td className="px-3.5 py-2.5 text-right text-zinc-400">
                          {row.budget > 0 ? `${row.utilizationPercent}%` : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-4">
              <TrendAreaChart
                points={savingsTracking.monthlyTrend.map((pt) => ({
                  label: pt.month,
                  value: Math.max(0, pt.savingsAmount),
                  sublabel: `${pt.savingsPercent}% saved (target ${pt.targetPercent}%)`,
                }))}
                currencySymbol={currencySymbol}
              />
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {savingsTracking.monthlyTrend.map((pt) => (
                  <div
                    key={pt.month}
                    className="rounded-xl border border-white/8 bg-[#09090b] p-3 text-xs tabular-nums"
                  >
                    <div className="flex items-center justify-between text-zinc-400">
                      <span>{pt.month}</span>
                      <span
                        className={`font-bold ${
                          pt.savingsPercent >= pt.targetPercent
                            ? "text-emerald-300"
                            : "text-[#f5dfa0]"
                        }`}
                      >
                        {pt.savingsPercent}%
                      </span>
                    </div>
                    <p className="mt-1 font-semibold text-zinc-100">
                      {formatMoney(pt.savingsAmount, currencySymbol)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Rollover & Allocation Summary */}
        <div className="rounded-2xl border border-white/10 bg-[#111114] p-5 lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <RotateCcw className="h-4 w-4 text-[#d4af37]" />
              <h3 className="text-sm font-semibold text-white">
                Rollover & Allocation
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                void onUpsertBudget({
                  rolloverEnabled: !config.rolloverEnabled,
                })
              }
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition ${
                config.rolloverEnabled
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                  : "border-white/10 bg-white/5 text-zinc-400"
              }`}
            >
              {config.rolloverEnabled ? "Rollover ON" : "Rollover OFF"}
            </button>
          </div>

          <div className="space-y-2.5 rounded-xl border border-white/8 bg-[#09090b] p-3.5 text-xs tabular-nums">
            <div className="flex justify-between">
              <span className="text-zinc-400">Base Monthly Budget</span>
              <span className="font-semibold text-zinc-100">
                {formatMoney(monthly.baseBudget, currencySymbol)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">
                Carryover ({monthly.previousMonth})
              </span>
              <span className="font-semibold text-emerald-300">
                +{formatMoney(monthly.rolloverAmount, currencySymbol)}
              </span>
            </div>
            <div className="flex justify-between border-t border-white/8 pt-2">
              <span className="font-medium text-zinc-200">Effective Limit</span>
              <span className="font-bold text-[#d4af37]">
                {formatMoney(monthly.effectiveBudget, currencySymbol)}
              </span>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-white/8 bg-[#09090b] p-3.5 text-xs tabular-nums">
            <div className="flex justify-between">
              <span className="text-zinc-400">Category Limits Sum</span>
              <span className="font-semibold text-zinc-100">
                {formatMoney(monthly.allocatedCategoryTotal, currencySymbol)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Unallocated Buffer</span>
              <span
                className={`font-semibold ${
                  monthly.unallocatedBudget < 0
                    ? "text-rose-300"
                    : "text-zinc-300"
                }`}
              >
                {formatMoney(monthly.unallocatedBudget, currencySymbol)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Alert Threshold</span>
              <span className="text-zinc-200">
                {config.alertThresholdPercent}%
              </span>
            </div>
          </div>

          {config.hasMonthOverride && (
            <div className="flex items-center justify-between rounded-xl border border-[#d4af37]/30 bg-[#d4af37]/10 px-3.5 py-2.5 text-xs">
              <span className="text-[#f5dfa0]">
                Custom override active for {activeMonth}
              </span>
              <button
                type="button"
                onClick={() => void onClearMonthlyOverride(activeMonth)}
                className="font-semibold text-[#d4af37] hover:underline"
              >
                Reset
              </button>
            </div>
          )}

          <div className="rounded-xl border border-white/8 bg-[#09090b] p-3.5 text-xs space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-zinc-200">
              <PiggyBank className="h-3.5 w-3.5 text-[#d4af37]" />
              Cashflow Context
            </div>
            <p className="text-[11px] text-zinc-400 tabular-nums">
              Income {formatMoney(savingsTracking.monthlyIncome, currencySymbol)}{" "}
              − Fixed dues{" "}
              {formatMoney(savingsTracking.fixedCommitments, currencySymbol)} −
              Budget{" "}
              {formatMoney(monthly.effectiveBudget, currencySymbol)} ={" "}
              <strong className="text-[#d4af37]">
                {formatMoney(savingsTracking.budgetedSavings, currencySymbol)}
              </strong>{" "}
              planned savings ({savingsTracking.budgetedSavingsPercent}%).
            </p>
          </div>
        </div>
      </div>

      {/* Category-Wise Spending Limits */}
      <div className="rounded-2xl border border-white/10 bg-[#111114] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Category-Wise Spending Limits ({activeMonth})
            </h3>
            <p className="text-xs text-zinc-400">
              Set monthly spending caps per category with automatic rollover & overspending tracking
            </p>
          </div>
          <div className="flex gap-2">
            {bulkEditMode ? (
              <>
                <button
                  type="button"
                  onClick={() => setBulkEditMode(false)}
                  className="rounded-xl border border-white/10 px-3.5 py-2 text-xs font-medium text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveBulkLimits()}
                  className="rounded-xl bg-[#d4af37] px-4 py-2 text-xs font-semibold text-[#09090b] hover:bg-[#e5c158] disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save All Limits"}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={enterBulkEdit}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#d4af37]/40 bg-[#d4af37]/10 px-3.5 py-2 text-xs font-semibold text-[#d4af37] transition hover:bg-[#d4af37] hover:text-[#09090b]"
              >
                <TrendingUp className="h-3.5 w-3.5" />
                Edit All Category Limits
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {categories.map((cat) => {
            const Icon = getCategoryIcon(cat.icon);
            return (
              <div
                key={cat.category}
                className="rounded-xl border border-white/8 bg-[#09090b] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#d4af37]/25 bg-[#d4af37]/10 text-[#d4af37]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-zinc-100">
                        {cat.category}
                      </p>
                      <p className="text-[11px] text-zinc-500 tabular-nums">
                        {cat.rolloverAmount > 0
                          ? `Base ${formatMoney(cat.baseLimit, currencySymbol)} + ${formatMoney(cat.rolloverAmount, currencySymbol)} rollover`
                          : cat.baseLimit > 0
                            ? `Yearly cap: ${formatMoney(cat.yearlyLimit, currencySymbol)}`
                            : "No monthly cap configured"}
                      </p>
                    </div>
                  </div>

                  {!bulkEditMode && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingCategory({
                          category: cat.category,
                          monthlyLimit:
                            cat.baseLimit > 0 ? String(cat.baseLimit) : "",
                          rolloverEnabled: cat.rolloverEnabled,
                        })
                      }
                      className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-[#d4af37]/40 hover:text-[#d4af37]"
                    >
                      {cat.baseLimit > 0 ? "Edit" : "Set Limit"}
                    </button>
                  )}
                </div>

                {bulkEditMode ? (
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">
                      Monthly Limit ({currencySymbol})
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={bulkLimits[cat.category] ?? ""}
                      onChange={(e) =>
                        setBulkLimits((prev) => ({
                          ...prev,
                          [cat.category]: e.target.value,
                        }))
                      }
                      placeholder="0 (no limit)"
                      className="w-full rounded-lg border border-white/10 bg-[#111114] px-3 py-2 text-xs text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
                    />
                  </div>
                ) : (
                  <>
                    <div className="flex items-baseline justify-between text-xs tabular-nums">
                      <span className="font-bold text-white">
                        {formatMoney(cat.actualSpent, currencySymbol)}
                        {cat.effectiveLimit > 0 && (
                          <span className="font-normal text-zinc-400">
                            {" "}
                            / {formatMoney(cat.effectiveLimit, currencySymbol)}
                          </span>
                        )}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadge(cat.status)}`}
                      >
                        {cat.status === "NO_LIMIT"
                          ? "No Limit"
                          : `${cat.utilizationPercent}%`}
                      </span>
                    </div>

                    {cat.effectiveLimit > 0 && (
                      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-900">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${progressColor(cat.status)}`}
                          style={{
                            width: `${Math.min(100, cat.utilizationPercent)}%`,
                          }}
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[11px] text-zinc-500 tabular-nums">
                      <span>
                        Prev mo:{" "}
                        {formatMoney(cat.previousMonthSpent, currencySymbol)}
                      </span>
                      <span>
                        {cat.effectiveLimit > 0
                          ? cat.remaining >= 0
                            ? `${formatMoney(cat.remaining, currencySymbol)} left`
                            : `Over by ${formatMoney(Math.abs(cat.remaining), currencySymbol)}`
                          : `YTD: ${formatMoney(cat.yearlySpent, currencySymbol)}`}
                      </span>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Configure Budgets Modal */}
      <Modal
        open={configOpen}
        onClose={() => setConfigOpen(false)}
        title="Configure Monthly & Yearly Budgets"
        subtitle="Set overall spending caps, rollover rules, alert thresholds, and savings rate target."
      >
        <form onSubmit={handleSaveConfig} autoComplete="off" className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Monthly Expense Budget ({currencySymbol})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={monthlyBudgetInput}
                onChange={(e) => setMonthlyBudgetInput(e.target.value)}
                placeholder={String(recommendation.recommendedMonthlyBudget || 15000)}
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Yearly Budget ({currencySymbol}) — 0 = 12× Monthly
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={yearlyBudgetInput}
                onChange={(e) => setYearlyBudgetInput(e.target.value)}
                placeholder="0 (Auto 12× monthly)"
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Overspending Warning Threshold (%)
              </label>
              <input
                type="number"
                min="10"
                max="100"
                value={alertThreshold}
                onChange={(e) => setAlertThreshold(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Target Savings Rate (%)
              </label>
              <input
                type="number"
                min="0"
                max="90"
                value={savingsTargetPct}
                onChange={(e) => setSavingsTargetPct(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-3 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={rolloverEnabled}
              onChange={(e) => setRolloverEnabled(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#d4af37]"
            />
            <div>
              <span className="font-medium text-zinc-100">
                Enable Unused Budget Rollover
              </span>
              <p className="mt-0.5 text-[11px] text-zinc-400">
                Unspent monthly and category budgets automatically carry forward into the following month.
              </p>
            </div>
          </label>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setConfigOpen(false)}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#d4af37] px-5 py-2.5 text-sm font-semibold text-[#09090b] hover:bg-[#e5c158] disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Budget Settings"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Month Override Modal */}
      <Modal
        open={overrideOpen}
        onClose={() => setOverrideOpen(false)}
        title={`Customize Budget for ${activeMonth}`}
        subtitle="Set a one-off monthly budget override (e.g., travel or festive month)."
      >
        <form onSubmit={handleSaveOverride} autoComplete="off" className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Budget for {activeMonth} ({currencySymbol})
            </label>
            <input
              type="number"
              min="0"
              step="any"
              required
              value={overrideAmount}
              onChange={(e) => setOverrideAmount(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
            />
          </div>
          <div className="flex justify-between gap-2 pt-2">
            {config.hasMonthOverride ? (
              <button
                type="button"
                onClick={async () => {
                  await onClearMonthlyOverride(activeMonth);
                  setOverrideOpen(false);
                }}
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-200"
              >
                Clear Override
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOverrideOpen(false)}
                className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#d4af37] px-5 py-2.5 text-sm font-semibold text-[#09090b]"
              >
                {saving ? "Saving..." : "Apply Override"}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Single Category Limit Modal */}
      <Modal
        open={Boolean(editingCategory)}
        onClose={() => setEditingCategory(null)}
        title={`Category Limit — ${editingCategory?.category ?? ""}`}
        subtitle="Set a monthly spending limit (0 removes the limit)."
      >
        {editingCategory && (
          <form
            onSubmit={handleSaveCategoryLimit}
            autoComplete="off"
            className="space-y-4"
          >
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Monthly Limit ({currencySymbol})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={editingCategory.monthlyLimit}
                onChange={(e) =>
                  setEditingCategory({
                    ...editingCategory,
                    monthlyLimit: e.target.value,
                  })
                }
                placeholder="e.g. 5000"
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
              />
            </div>
            <label className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={editingCategory.rolloverEnabled}
                onChange={(e) =>
                  setEditingCategory({
                    ...editingCategory,
                    rolloverEnabled: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-[#d4af37]"
              />
              Roll over unused {editingCategory.category} budget to next month
            </label>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#d4af37] px-5 py-2.5 text-sm font-semibold text-[#09090b]"
              >
                {saving ? "Saving..." : "Save Limit"}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
