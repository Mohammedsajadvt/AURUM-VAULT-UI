"use client";

import {
  ArrowUpRight,
  BarChart3,
  Bot,
  CheckCircle2,
  Coins,
  Compass,
  CreditCard,
  FileDown,
  Fuel,
  Home,
  Landmark,
  Pencil,
  PiggyBank,
  Plus,
  Receipt,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import { formatMoney } from "@/lib/api";
import type { DashboardData, IntelligenceData } from "@/lib/types";
import { Modal } from "./Modal";

export type VaultNavTab =
  | "overview"
  | "expenses"
  | "earnings"
  | "commitments"
  | "debt_home"
  | "goals"
  | "hobby"
  | "net_worth"
  | "analytics"
  | "forecast"
  | "assistant";

interface OverviewSectionProps {
  data: DashboardData;
  intelligence?: IntelligenceData | null;
  onEditProfile: () => void;
  onQuickAddExpense: () => void;
  onQuickAddEarning: () => void;
  onOpenInvoiceModal: () => void;
  onToggleSalaryCredited: (adjustBalance?: boolean) => Promise<void>;
  onToggleEmi: (id: string) => Promise<void>;
  onToggleBill: (id: string) => Promise<void>;
  onToggleAllowance: (id: string) => Promise<void>;
  onNavigate: (tab: VaultNavTab) => void;
}

export function OverviewSection({
  data,
  intelligence,
  onEditProfile,
  onQuickAddExpense,
  onQuickAddEarning,
  onOpenInvoiceModal,
  onToggleSalaryCredited,
  onToggleEmi,
  onToggleBill,
  onToggleAllowance,
  onNavigate,
}: OverviewSectionProps) {
  const { profile, summary, categories, emis, bills, homeAllowances, savingsGoals } =
    data;
  const sym = profile.currencySymbol;
  const [salaryCreditModalOpen, setSalaryCreditModalOpen] = useState(false);
  const [targetCredited, setTargetCredited] = useState(true);
  const [adjustBalanceOnCredit, setAdjustBalanceOnCredit] = useState(true);
  const [savingSalaryCredit, setSavingSalaryCredit] = useState(false);

  const isCurrentlyCredited = Boolean(summary.salaryCreditedThisMonth);

  function openSalaryCreditModal() {
    setTargetCredited(true);
    setAdjustBalanceOnCredit(true);
    setSalaryCreditModalOpen(true);
  }

  async function handleSalaryCreditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (targetCredited === isCurrentlyCredited) {
      setSalaryCreditModalOpen(false);
      return;
    }
    setSavingSalaryCredit(true);
    try {
      await onToggleSalaryCredited(adjustBalanceOnCredit);
      setSalaryCreditModalOpen(false);
    } finally {
      setSavingSalaryCredit(false);
    }
  }

  const isEmpty =
    profile.currentSalary === 0 &&
    profile.currentBankBalance === 0 &&
    emis.length === 0 &&
    bills.length === 0 &&
    data.expenses.length === 0;

  const allocationBase = Math.max(summary.currentSalary, summary.totalOutflow, 1);
  const allocationSegments = [
    {
      label: "EMIs",
      amount: summary.totalMonthlyEmi,
      opacity: "bg-[#0E33F3] ",
    },
    {
      label: "Bills",
      amount: summary.totalMonthlyBills,
      opacity: "bg-[#0E33F3]/75",
    },
    {
      label: "Home Allowance",
      amount: summary.totalHomeAllowance,
      opacity: "bg-[#0E33F3]/50",
    },
    {
      label: "Personal Expenses",
      amount: summary.totalMonthExpenses,
      opacity: "bg-zinc-400",
    },
    {
      label: "Projected Savings",
      amount: Math.max(0, summary.projectedMonthlySavings),
      opacity: "bg-zinc-100/20 border border-[#37ABFF]/40",
    },
  ];

  // Merge user's dynamic EXPENSE categories with any recorded category keys
  const expenseCatNames = Array.from(
    new Set([
      ...categories.filter((c) => c.type === "EXPENSE").map((c) => c.name),
      ...Object.keys(summary.expensesByCategory),
    ]),
  );

  const expenseCategories = expenseCatNames
    .map((name) => ({
      name,
      amount: summary.expensesByCategory[name] ?? 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const maxCatAmount = Math.max(...expenseCategories.map((c) => c.amount), 1);

  const pendingItems = [
    ...(summary.currentSalary > 0 && !summary.salaryCreditedThisMonth
      ? [
          {
            id: "salary-credit",
            type: "SALARY" as const,
            title: "Monthly Salary Credit",
            subtitle:
              profile.salaryIsFlexible !== false
                ? `Flexible · Expected after day ${profile.salaryDay || 5}`
                : `Day ${profile.salaryDay || 5} · Add to Bank Balance`,
            amount: summary.currentSalary,
            actionLabel: "Mark Credited",
            isPositive: true,
            onToggle: async () => openSalaryCreditModal(),
          },
        ]
      : []),
    ...emis
      .filter((e) => e.active && !e.paidCurrentMonth)
      .map((e) => ({
        id: e._id,
        type: "EMI" as const,
        title: e.title,
        subtitle: `${e.lender || "Loan"} · Fixed Day ${e.dueDay}`,
        amount: e.monthlyAmount,
        actionLabel: "Mark Paid",
        isPositive: false,
        onToggle: () => onToggleEmi(e._id),
      })),
    ...bills
      .filter((b) => !b.paidCurrentMonth)
      .map((b) => ({
        id: b._id,
        type: "BILL" as const,
        title: b.title,
        subtitle: `${b.category} · ${b.dueDay > 0 ? `Day ${b.dueDay}` : "Flexible"}`,
        amount: b.amount,
        actionLabel: "Mark Paid",
        isPositive: false,
        onToggle: () => onToggleBill(b._id),
      })),
    ...homeAllowances
      .filter((h) => !h.sentThisMonth)
      .map((h) => ({
        id: h._id,
        type: "HOME" as const,
        title: h.recipient,
        subtitle: `Home Allowance · Flexible · ${
          h.frequency === "BI_MONTHLY"
            ? "Every 2 Months"
            : h.frequency === "EVERY_3_MONTHS"
              ? "Every 3 Months"
              : h.frequency === "CUSTOM"
                ? `Every ${h.intervalMonths} Months`
                : h.frequency === "ONE_TIME"
                  ? "One-Time"
                  : "Monthly"
        }`,
        amount: h.amount,
        actionLabel: "Mark Paid",
        isPositive: false,
        onToggle: () => onToggleAllowance(h._id),
      })),
  ];

  return (
    <div className="space-y-6">
      {isEmpty && (
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#37ABFF]/30 bg-gradient-to-r from-[#2F51FF]/12 via-[#0F1B26] to-[#0F1B26] p-5 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#57A4F2]">
              <Sparkles className="h-3.5 w-3.5" />
              Welcome to Your Vault
            </div>
            <h2 className="text-base font-semibold text-zinc-100">
              Add your Current Salary & Bank Balance to get started
            </h2>
            <p className="text-xs text-zinc-400">
              Start tracking EMIs, bills, debts, family allowance, daily expenses, and savings goals.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onEditProfile}
              className="rounded-xl bg-[#0E33F3] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#2F51FF]"
            >
              Set Salary & Balance
            </button>
          </div>
        </div>
      )}

      {/* Hero Bento Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Current Bank Balance (Featured Figma Blue Gradient Card) */}
        <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#2F51FF] to-[#0E33F3] p-5 shadow-[0_10px_28px_rgba(29,65,249,0.4)]">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-white/90">
              <Landmark className="h-4 w-4" />
              Current Bank Balance
            </div>
            <button
              type="button"
              onClick={onEditProfile}
              className="rounded-lg border border-white/25 bg-white/15 p-1.5 text-white transition hover:bg-white/25"
              title="Edit Bank Balance"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-3 text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
            {formatMoney(summary.currentBankBalance, sym)}
          </p>
          <p className="mt-2 text-xs text-white/80 tabular-nums">
            {!summary.salaryCreditedThisMonth && summary.currentSalary > 0 ? (
              <>
                After salary:{" "}
                <span className="text-white font-semibold">
                  {formatMoney(
                    summary.currentBankBalance + summary.currentSalary,
                    sym,
                  )}
                </span>
                {(summary.preSalaryEmiDue ?? 0) > 0
                  ? ` · Pre-salary EMI: ${formatMoney(summary.preSalaryEmiDue ?? 0, sym)}`
                  : ""}
              </>
            ) : (
              "Liquid cash available across accounts"
            )}
          </p>
        </div>

        {/* Current Salary */}
        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5 transition hover:border-[#37ABFF]/25">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
              <Wallet className="h-4 w-4 text-[#57A4F2]" />
              Current Salary
            </div>
            <button
              type="button"
              onClick={onEditProfile}
              className="rounded-lg border border-[#3E4C59]/65 bg-white/5 p-1.5 text-zinc-400 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
              title="Edit Salary"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-3 text-2xl font-bold tracking-tight text-zinc-100 tabular-nums sm:text-3xl">
            {formatMoney(summary.currentSalary, sym)}
          </p>
          {(summary.totalMonthEarnings ?? 0) > 0 && (
            <p className="mt-1 text-[11px] font-medium text-emerald-300 tabular-nums">
              +{formatMoney(summary.totalMonthEarnings ?? 0, sym)} cashback / extra earnings
            </p>
          )}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-zinc-400">
              {profile.salaryIsFlexible !== false ? (
                <>
                  Flexible · After day{" "}
                  <span className="text-zinc-200">{profile.salaryDay || 5}</span>
                </>
              ) : (
                <>
                  Fixed · Day{" "}
                  <span className="text-zinc-200">{profile.salaryDay || 5}</span>
                </>
              )}
            </p>
            {summary.currentSalary > 0 && (
              <button
                type="button"
                onClick={openSalaryCreditModal}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  summary.salaryCreditedThisMonth
                    ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                    : "border border-[#37ABFF]/40 bg-[#0E33F3]/15 text-[#57A4F2] hover:bg-[#0E33F3] hover:text-white"
                }`}
                title={
                  summary.salaryCreditedThisMonth
                    ? "Edit or undo salary credit status for this month"
                    : "Mark salary as credited for this month"
                }
              >
                <CheckCircle2 className="h-3 w-3" />
                {summary.salaryCreditedThisMonth
                  ? `Credited${summary.salaryCreditedDate ? ` (${summary.salaryCreditedDate.slice(5)})` : ""}`
                  : "Mark Credited"}
              </button>
            )}
          </div>
        </div>

        {/* Fixed + Variable Outflow */}
        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5 transition hover:border-[#37ABFF]/25">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
              <CreditCard className="h-4 w-4 text-[#57A4F2]" />
              Monthly Outflow
            </div>
            <span className="rounded-full border border-[#3E4C59]/65 bg-white/5 px-2 py-0.5 text-[11px] text-zinc-300 tabular-nums">
              EMI + Bills + Home + Exp
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold tracking-tight text-zinc-100 tabular-nums sm:text-3xl">
            {formatMoney(summary.totalOutflow, sym)}
          </p>
          <p className="mt-2 text-xs text-zinc-400 tabular-nums">
            Pending dues:{" "}
            <span className="text-[#57A4F2]">
              {formatMoney(
                summary.pendingMonthlyEmi +
                  summary.pendingMonthlyBills +
                  summary.pendingHomeAllowance,
                sym,
              )}
            </span>
          </p>
        </div>

        {/* Projected Monthly Savings */}
        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5 transition hover:border-[#37ABFF]/25">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
              <TrendingUp className="h-4 w-4 text-[#57A4F2]" />
              Projected Savings
            </div>
            <span className="rounded-full border border-[#37ABFF]/30 bg-[#0E33F3]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#57A4F2] tabular-nums">
              {summary.savingsRatePercent}% rate
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold tracking-tight text-zinc-100 tabular-nums sm:text-3xl">
            {formatMoney(summary.projectedMonthlySavings, sym)}
          </p>
          <p className="mt-2 text-xs text-zinc-400 tabular-nums">
            Target:{" "}
            <span className="text-zinc-200">
              {formatMoney(summary.monthlySavingsTarget, sym)}
            </span>
          </p>
        </div>
      </div>

      {/* Secondary Quick Totals Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <button
          type="button"
          onClick={() => onNavigate("commitments")}
          className="rounded-xl border border-[#3E4C59]/55 bg-[#0F1B26] p-3.5 text-left transition hover:border-[#37ABFF]/40"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Current EMIs</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#57A4F2]" />
          </div>
          <p className="mt-1.5 text-lg font-semibold text-zinc-100 tabular-nums">
            {formatMoney(summary.totalMonthlyEmi, sym)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("commitments")}
          className="rounded-xl border border-[#3E4C59]/55 bg-[#0F1B26] p-3.5 text-left transition hover:border-[#37ABFF]/40"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Current Bills</span>
            <Receipt className="h-3.5 w-3.5 text-[#57A4F2]" />
          </div>
          <p className="mt-1.5 text-lg font-semibold text-zinc-100 tabular-nums">
            {formatMoney(summary.totalMonthlyBills, sym)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("debt_home")}
          className="rounded-xl border border-[#3E4C59]/55 bg-[#0F1B26] p-3.5 text-left transition hover:border-[#37ABFF]/40"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Debt Owed</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#57A4F2]" />
          </div>
          <p className="mt-1.5 text-lg font-semibold text-zinc-100 tabular-nums">
            {formatMoney(summary.totalDebtOwed, sym)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("debt_home")}
          className="rounded-xl border border-[#3E4C59]/55 bg-[#0F1B26] p-3.5 text-left transition hover:border-[#37ABFF]/40"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Home Allowance</span>
            <Home className="h-3.5 w-3.5 text-[#57A4F2]" />
          </div>
          <p className="mt-1.5 text-lg font-semibold text-zinc-100 tabular-nums">
            {formatMoney(summary.totalHomeAllowance, sym)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("expenses")}
          className="rounded-xl border border-[#3E4C59]/55 bg-[#0F1B26] p-3.5 text-left transition hover:border-[#37ABFF]/40"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>My Expenses</span>
            <Fuel className="h-3.5 w-3.5 text-[#57A4F2]" />
          </div>
          <p className="mt-1.5 text-lg font-semibold text-zinc-100 tabular-nums">
            {formatMoney(summary.totalMonthExpenses, sym)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("earnings")}
          className="rounded-xl border border-emerald-500/20 bg-[#0F1B26] p-3.5 text-left transition hover:border-emerald-400/50"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Earnings</span>
            <Coins className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <p className="mt-1.5 text-lg font-semibold text-emerald-300 tabular-nums">
            +{formatMoney(summary.totalMonthEarnings ?? 0, sym)}
          </p>
        </button>
      </div>

      {/* Salary Allocation Bar */}
      <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">
              Salary Cash-Flow Allocation
            </h3>
            <p className="text-xs text-zinc-400">
              How your monthly income distributes across obligations, family support, daily spend & savings
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenInvoiceModal}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#3E4C59] bg-white/5 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-[#37ABFF]/50 hover:text-[#57A4F2]"
            >
              <FileDown className="h-3.5 w-3.5" />
              Download Invoice
            </button>
            <button
              type="button"
              onClick={onQuickAddEarning}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
            >
              <Plus className="h-3.5 w-3.5" />
              Log Earning
            </button>
            <button
              type="button"
              onClick={onQuickAddExpense}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E33F3] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#2F51FF]"
            >
              <Plus className="h-3.5 w-3.5" />
              Log Expense
            </button>
          </div>
        </div>

        <div className="mt-4 flex h-3.5 w-full overflow-hidden rounded-full bg-zinc-900 p-0.5">
          {allocationSegments.map((seg) => {
            const pct = Math.max(0, (seg.amount / allocationBase) * 100);
            if (pct <= 0) return null;
            return (
              <div
                key={seg.label}
                style={{ width: `${pct}%` }}
                title={`${seg.label}: ${formatMoney(seg.amount, sym)}`}
                className={`h-full first:rounded-l-full last:rounded-r-full ${seg.opacity} transition-all duration-500`}
              />
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {allocationSegments.map((seg) => (
            <div key={seg.label} className="flex items-center gap-2 text-xs">
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${seg.opacity}`}
              />
              <div className="min-w-0">
                <p className="truncate text-zinc-400">{seg.label}</p>
                <p className="font-semibold text-zinc-100 tabular-nums">
                  {formatMoney(seg.amount, sym)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Two-Column Analytics & Action Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Expenses Breakdown */}
        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">
                My Expense Categories
              </h3>
              <p className="text-xs text-zinc-400">
                Dynamic breakdown across your custom categories
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("expenses")}
              className="text-xs font-medium text-[#57A4F2] hover:underline"
            >
              Manage
            </button>
          </div>

          <div className="space-y-3">
            {expenseCategories.map((item) => {
              const widthPct =
                item.amount > 0
                  ? Math.max(6, (item.amount / maxCatAmount) * 100)
                  : 0;
              return (
                <div key={item.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-zinc-300">
                      {item.name}
                    </span>
                    <span className="font-semibold text-zinc-100 tabular-nums">
                      {formatMoney(item.amount, sym)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-900">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#2F51FF]/60 to-[#0E33F3] transition-all duration-500"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Pending Monthly Dues & Goals */}
        <div className="space-y-6 lg:col-span-6">
          <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">
                  Pending Monthly Action Items
                </h3>
                <p className="text-xs text-zinc-400">
                  Mark EMIs, bills, or home allowance as completed
                </p>
              </div>
              <span className="rounded-full border border-[#37ABFF]/30 bg-[#0E33F3]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#57A4F2]">
                {pendingItems.length} left
              </span>
            </div>

            {pendingItems.length === 0 ? (
              <div className="flex items-center gap-3 rounded-xl border border-white/5 bg-[#1F2933] p-4 text-xs text-zinc-400">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#57A4F2]" />
                All EMIs, bills, and home allowances for this month are settled!
              </div>
            ) : (
              <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {pendingItems.map((item) => (
                  <div
                    key={`${item.type}-${item.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[#0E33F3]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#57A4F2]">
                          {item.type}
                        </span>
                        <p className="truncate text-sm font-medium text-zinc-100">
                          {item.title}
                        </p>
                      </div>
                      <p className="mt-0.5 text-[11px] text-zinc-400">
                        {item.subtitle}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-sm font-semibold text-zinc-100 tabular-nums">
                        {item.isPositive ? "+" : ""}
                        {formatMoney(item.amount, sym)}
                      </span>
                      <button
                        type="button"
                        onClick={item.onToggle}
                        className="rounded-lg border border-[#37ABFF]/40 bg-[#0E33F3]/10 px-2.5 py-1 text-[11px] font-semibold text-[#57A4F2] transition hover:bg-[#0E33F3] hover:text-white"
                      >
                        {item.actionLabel}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Savings Goals Snapshot */}
          <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PiggyBank className="h-4 w-4 text-[#57A4F2]" />
                <h3 className="text-sm font-semibold text-zinc-100">
                  Savings Goals Vault
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("goals")}
                className="text-xs font-medium text-[#57A4F2] hover:underline"
              >
                Manage Goals
              </button>
            </div>

            {savingsGoals.length === 0 ? (
              <p className="text-xs text-zinc-400">
                No savings goals yet. Create one in the Goals tab.
              </p>
            ) : (
              <div className="space-y-3">
                {savingsGoals.slice(0, 3).map((g) => {
                  const pct = Math.min(
                    100,
                    Math.round(
                      (g.savedAmount / Math.max(1, g.targetAmount)) * 100,
                    ),
                  );
                  return (
                    <div key={g._id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-200">
                          {g.title}
                        </span>
                        <span className="text-zinc-400 tabular-nums">
                          <span className="font-semibold text-[#57A4F2]">
                            {formatMoney(g.savedAmount, sym)}
                          </span>{" "}
                          / {formatMoney(g.targetAmount, sym)} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-900">
                        <div
                          className="h-full rounded-full bg-[#0E33F3] transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Personal Finance Intelligence Pulse */}
      {intelligence && (
        <div className="rounded-2xl border border-[#37ABFF]/25 bg-gradient-to-br from-[#1F2933] via-[#0F1B26] to-[#0F1B26] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#57A4F2]">
                <Sparkles className="h-3.5 w-3.5" />
                Personal Finance Intelligence
              </div>
              <p className="mt-0.5 text-xs text-zinc-400">
                Real-time net worth, spending anomalies, cashflow forecast & AI guidance
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("assistant")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E33F3] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#2F51FF]"
            >
              <Bot className="h-3.5 w-3.5" />
              Ask Aurum AI
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => onNavigate("net_worth")}
              className="rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] p-3.5 text-left transition hover:border-[#37ABFF]/40"
            >
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>Net Worth</span>
                <Landmark className="h-3.5 w-3.5 text-[#57A4F2]" />
              </div>
              <p className="mt-1.5 text-lg font-bold text-white tabular-nums">
                {formatMoney(intelligence.netWorth.netWorth, sym)}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500 tabular-nums">
                {intelligence.netWorth.monthlyGrowthAmount >= 0 ? "+" : ""}
                {intelligence.netWorth.monthlyGrowthPercent}% vs prev month
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("analytics")}
              className="rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] p-3.5 text-left transition hover:border-[#37ABFF]/40"
            >
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>Spending Analytics</span>
                <BarChart3 className="h-3.5 w-3.5 text-[#57A4F2]" />
              </div>
              <p className="mt-1.5 text-lg font-bold text-white tabular-nums">
                {intelligence.analytics.momChangePercent >= 0 ? "+" : ""}
                {intelligence.analytics.momChangePercent}% MoM
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500">
                {intelligence.analytics.anomalies.length > 0
                  ? `${intelligence.analytics.anomalies.length} anomaly alert(s)`
                  : "Spending within baseline"}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("forecast")}
              className="rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] p-3.5 text-left transition hover:border-[#37ABFF]/40"
            >
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>Next Month Balance</span>
                <Compass className="h-3.5 w-3.5 text-[#57A4F2]" />
              </div>
              <p className="mt-1.5 text-lg font-bold text-white tabular-nums">
                {formatMoney(intelligence.forecasting.nextMonthBalance, sym)}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500">
                {intelligence.forecasting.lowBalanceWarnings.length > 0
                  ? `${intelligence.forecasting.lowBalanceWarnings.length} liquidity warning(s)`
                  : "12-month forecast ready"}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("goals")}
              className="rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] p-3.5 text-left transition hover:border-[#37ABFF]/40"
            >
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>Emergency Runway</span>
                <PiggyBank className="h-3.5 w-3.5 text-[#57A4F2]" />
              </div>
              <p className="mt-1.5 text-lg font-bold text-white tabular-nums">
                {intelligence.savingsPlanner.liquidCoverageMonths} months
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500">
                Recommended: {intelligence.savingsPlanner.recommendedEmergencyMonths} months
              </p>
            </button>
          </div>
        </div>
      )}

      <Modal
        open={salaryCreditModalOpen}
        onClose={() => setSalaryCreditModalOpen(false)}
        title="Salary Credit Status"
        subtitle="Changes only apply when you click Submit."
      >
        <form onSubmit={handleSalaryCreditSubmit} className="space-y-4">
          <div className="rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] p-3.5 text-xs space-y-1.5">
            <div className="flex items-center justify-between text-zinc-400">
              <span>Monthly Salary</span>
              <span className="font-semibold text-zinc-100 tabular-nums">
                {formatMoney(summary.currentSalary, sym)}
              </span>
            </div>
            <div className="flex items-center justify-between text-zinc-400">
              <span>Current Status</span>
              <span
                className={`font-semibold ${
                  isCurrentlyCredited ? "text-emerald-300" : "text-[#57A4F2]"
                }`}
              >
                {isCurrentlyCredited
                  ? `Credited${summary.salaryCreditedDate ? ` (${summary.salaryCreditedDate})` : ""}`
                  : "Not Credited"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setTargetCredited(true)}
              className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                targetCredited
                  ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                  : "border-[#3E4C59]/65 bg-[#1F2933] text-zinc-400 hover:border-[#57A4F2]/45"
              }`}
            >
              Credited
            </button>
            <button
              type="button"
              onClick={() => setTargetCredited(false)}
              className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                !targetCredited
                  ? "border-rose-500/50 bg-rose-500/15 text-rose-300"
                  : "border-[#3E4C59]/65 bg-[#1F2933] text-zinc-400 hover:border-[#57A4F2]/45"
              }`}
            >
              Not Credited
            </button>
          </div>

          {targetCredited !== isCurrentlyCredited && (
            <label className="flex items-center gap-2.5 rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={adjustBalanceOnCredit}
                onChange={(e) => setAdjustBalanceOnCredit(e.target.checked)}
                className="h-4 w-4 accent-[#0E33F3]"
              />
              <span>
                {targetCredited
                  ? `Add ${formatMoney(summary.currentSalary, sym)} to Current Bank Balance`
                  : `Deduct ${formatMoney(summary.currentSalary, sym)} from Current Bank Balance`}
              </span>
            </label>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setSalaryCreditModalOpen(false)}
              className="rounded-xl border border-[#3E4C59]/65 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingSalaryCredit}
              className="rounded-xl bg-[#0E33F3] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2F51FF] disabled:opacity-60"
            >
              {savingSalaryCredit ? "Updating..." : "Submit"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
