"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  FileJson,
  FileSpreadsheet,
  FileText,
  Loader2,
  Printer,
  X,
} from "lucide-react";
import { api, formatMoney } from "@/lib/api";
import {
  downloadFullInvoicePdf,
  downloadFullStatementCsv,
  downloadVaultBackupJson,
} from "@/lib/invoice";
import type { AuthUser, DashboardData } from "@/lib/types";
import { Modal } from "./Modal";

interface InvoiceModalProps {
  open: boolean;
  onClose: () => void;
  data: DashboardData;
  user: AuthUser;
}

export function InvoiceModal({
  open,
  onClose,
  data,
  user,
}: InvoiceModalProps) {
  const [selectedMonth, setSelectedMonth] = useState(data.month);
  const [selectedDate, setSelectedDate] = useState("");
  const [monthData, setMonthData] = useState<DashboardData>(data);
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedMonth(data.month);
      setSelectedDate("");
      setMonthData(data);
      setLoadError(null);
    }
  }, [open, data]);

  useEffect(() => {
    if (!open) return;
    if (selectedMonth === data.month) {
      setMonthData(data);
      setLoadError(null);
      setLoadingMonth(false);
      return;
    }

    let cancelled = false;
    setLoadingMonth(true);
    setLoadError(null);

    api
      .getDashboard(selectedMonth)
      .then((res) => {
        if (!cancelled) {
          setMonthData(res);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? err.message
              : `Could not load data for ${selectedMonth}.`,
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingMonth(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, selectedMonth, data]);

  const handleMonthChange = (value: string) => {
    if (!value) return;
    setSelectedMonth(value);
    if (selectedDate && !selectedDate.startsWith(value)) {
      setSelectedDate("");
    }
  };

  const handleDateChange = (value: string) => {
    setSelectedDate(value);
    if (value) {
      const monthFromDate = value.slice(0, 7);
      if (monthFromDate && monthFromDate !== selectedMonth) {
        setSelectedMonth(monthFromDate);
      }
    }
  };

  const filteredData = useMemo<DashboardData>(() => {
    if (!selectedDate) return monthData;
    const filteredExpenses = monthData.expenses.filter(
      (ex) => ex.date === selectedDate,
    );
    const totalFilteredExpenses = filteredExpenses.reduce(
      (sum, ex) => sum + (ex.amount || 0),
      0,
    );
    return {
      ...monthData,
      expenses: filteredExpenses,
      summary: {
        ...monthData.summary,
        totalMonthExpenses: totalFilteredExpenses,
      },
    };
  }, [monthData, selectedDate]);

  const periodLabel = selectedDate || selectedMonth;
  const sym = filteredData.profile.currencySymbol;
  const completedGoals = filteredData.savingsGoals.filter(
    (g) => g.savedAmount >= g.targetAmount,
  ).length;
  const settledDebts = filteredData.debts.filter(
    (d) => d.status === "SETTLED",
  ).length;
  const paidEmis = filteredData.emis.filter((e) => e.paidCurrentMonth).length;
  const paidBills = filteredData.bills.filter((b) => b.paidCurrentMonth).length;
  const sentAllowances = filteredData.homeAllowances.filter(
    (h) => h.sentThisMonth,
  ).length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Download Target Invoice & Full Statement"
      subtitle={`Complete financial report for ${periodLabel} including all completed & active targets.`}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#3E4C59]/65 bg-[#1F2933] p-3.5 sm:grid-cols-2">
          <div className="space-y-1">
            <label
              htmlFor="invoice-month-filter"
              className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400"
            >
              <Calendar className="h-3.5 w-3.5 text-[#57A4F2]" />
              Month
            </label>
            <input
              id="invoice-month-filter"
              type="month"
              value={selectedMonth}
              onChange={(e) => handleMonthChange(e.target.value)}
              className="w-full rounded-xl border border-[#3E4C59] bg-[#0F1B26] px-3 py-2 text-xs text-zinc-100 focus:border-[#37ABFF] focus:outline-none [color-scheme:dark]"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label
                htmlFor="invoice-date-filter"
                className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400"
              >
                <Calendar className="h-3.5 w-3.5 text-[#57A4F2]" />
                Date (Optional)
              </label>
              {selectedDate && (
                <button
                  type="button"
                  onClick={() => setSelectedDate("")}
                  className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#57A4F2] hover:text-[#A0CCF8]"
                >
                  <X className="h-3 w-3" />
                  Clear
                </button>
              )}
            </div>
            <input
              id="invoice-date-filter"
              type="date"
              value={selectedDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className="w-full rounded-xl border border-[#3E4C59] bg-[#0F1B26] px-3 py-2 text-xs text-zinc-100 focus:border-[#37ABFF] focus:outline-none [color-scheme:dark]"
            />
          </div>

          {loadingMonth && (
            <div className="flex items-center gap-1.5 text-[11px] text-[#57A4F2] sm:col-span-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Loading report for {selectedMonth}...
            </div>
          )}

          {loadError && (
            <p className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-300 sm:col-span-2">
              {loadError}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#3E4C59]/65 bg-[#1F2933] p-4 text-xs">
          <div>
            <p className="text-zinc-400">Current Salary</p>
            <p className="mt-0.5 text-sm font-bold text-zinc-100 tabular-nums">
              {formatMoney(filteredData.summary.currentSalary, sym)}
            </p>
          </div>
          <div>
            <p className="text-zinc-400">Bank Balance</p>
            <p className="mt-0.5 text-sm font-bold text-[#57A4F2] tabular-nums">
              {formatMoney(filteredData.summary.currentBankBalance, sym)}
            </p>
          </div>
          <div>
            <p className="text-zinc-400">Completed Savings Goals</p>
            <p className="mt-0.5 font-semibold text-zinc-100 tabular-nums">
              {completedGoals} / {filteredData.savingsGoals.length}
            </p>
          </div>
          <div>
            <p className="text-zinc-400">Completed / Settled Debts</p>
            <p className="mt-0.5 font-semibold text-zinc-100 tabular-nums">
              {settledDebts} / {filteredData.debts.length}
            </p>
          </div>
          <div>
            <p className="text-zinc-400">EMIs & Bills Paid</p>
            <p className="mt-0.5 font-semibold text-zinc-100 tabular-nums">
              {paidEmis}/{filteredData.emis.length} EMIs · {paidBills}/{filteredData.bills.length} Bills
            </p>
          </div>
          <div>
            <p className="text-zinc-400">Home Support & Expenses</p>
            <p className="mt-0.5 font-semibold text-zinc-100 tabular-nums">
              {sentAllowances}/{filteredData.homeAllowances.length} Sent · {filteredData.expenses.length} Exp
            </p>
          </div>
        </div>

        <p className="text-xs text-zinc-400">
          Includes Salary, Bank Balance, Completed & Active Savings Goals, Settled & Active Debts, EMIs, Bills, Home Allowance schedules, and Personal Expenses summary & graph
          {selectedDate ? ` (filtered to ${selectedDate})` : ""}.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            type="button"
            disabled={loadingMonth}
            onClick={() =>
              downloadFullInvoicePdf(filteredData, user, selectedDate || undefined)
            }
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0E33F3] px-3.5 py-3 text-xs font-semibold text-white transition hover:bg-[#2F51FF] disabled:opacity-60"
          >
            <Printer className="h-4 w-4 shrink-0" />
            PDF Invoice
          </button>
          <button
            type="button"
            disabled={loadingMonth}
            onClick={() => downloadFullStatementCsv(filteredData, user)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#37ABFF]/40 bg-[#0E33F3]/10 px-3.5 py-3 text-xs font-semibold text-[#57A4F2] transition hover:bg-[#0E33F3]/20 disabled:opacity-60"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0" />
            CSV Statement
          </button>
          <button
            type="button"
            disabled={loadingMonth}
            onClick={() => downloadVaultBackupJson(filteredData, user)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#3E4C59] bg-white/5 px-3.5 py-3 text-xs font-semibold text-zinc-200 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2] disabled:opacity-60"
          >
            <FileJson className="h-4 w-4 shrink-0" />
            JSON Backup
          </button>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] px-3.5 py-2.5 text-[11px] text-zinc-400">
          <FileText className="h-3.5 w-3.5 shrink-0 text-[#57A4F2]" />
          <span>
            You can also download individual invoices directly on any Goal, Debt, EMI, Bill, or Home Allowance card.
          </span>
        </div>
      </div>
    </Modal>
  );
}
