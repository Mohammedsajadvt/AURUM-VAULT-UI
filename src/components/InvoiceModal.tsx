"use client";

import { FileJson, FileSpreadsheet, FileText, Printer } from "lucide-react";
import { formatMoney } from "@/lib/api";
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
  const sym = data.profile.currencySymbol;
  const completedGoals = data.savingsGoals.filter(
    (g) => g.savedAmount >= g.targetAmount,
  ).length;
  const settledDebts = data.debts.filter((d) => d.status === "SETTLED").length;
  const paidEmis = data.emis.filter((e) => e.paidCurrentMonth).length;
  const paidBills = data.bills.filter((b) => b.paidCurrentMonth).length;
  const sentAllowances = data.homeAllowances.filter((h) => h.sentThisMonth).length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Download Target Invoice & Full Statement"
      subtitle={`Complete financial report for ${data.month} including all completed & active targets.`}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#3E4C59]/65 bg-[#1F2933] p-4 text-xs">
          <div>
            <p className="text-zinc-400">Current Salary</p>
            <p className="mt-0.5 text-sm font-bold text-zinc-100 tabular-nums">
              {formatMoney(data.summary.currentSalary, sym)}
            </p>
          </div>
          <div>
            <p className="text-zinc-400">Bank Balance</p>
            <p className="mt-0.5 text-sm font-bold text-[#57A4F2] tabular-nums">
              {formatMoney(data.summary.currentBankBalance, sym)}
            </p>
          </div>
          <div>
            <p className="text-zinc-400">Completed Savings Goals</p>
            <p className="mt-0.5 font-semibold text-zinc-100 tabular-nums">
              {completedGoals} / {data.savingsGoals.length}
            </p>
          </div>
          <div>
            <p className="text-zinc-400">Completed / Settled Debts</p>
            <p className="mt-0.5 font-semibold text-zinc-100 tabular-nums">
              {settledDebts} / {data.debts.length}
            </p>
          </div>
          <div>
            <p className="text-zinc-400">EMIs & Bills Paid</p>
            <p className="mt-0.5 font-semibold text-zinc-100 tabular-nums">
              {paidEmis}/{data.emis.length} EMIs · {paidBills}/{data.bills.length} Bills
            </p>
          </div>
          <div>
            <p className="text-zinc-400">Home Support & Expenses</p>
            <p className="mt-0.5 font-semibold text-zinc-100 tabular-nums">
              {sentAllowances}/{data.homeAllowances.length} Sent · {data.expenses.length} Exp
            </p>
          </div>
        </div>

        <p className="text-xs text-zinc-400">
          Includes Salary, Bank Balance, Completed & Active Savings Goals, Settled & Active Debts, EMIs, Bills, Home Allowance schedules, and Personal Expenses summary & graph.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => downloadFullInvoicePdf(data, user)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0E33F3] px-3.5 py-3 text-xs font-semibold text-white transition hover:bg-[#2F51FF]"
          >
            <Printer className="h-4 w-4 shrink-0" />
            PDF Invoice
          </button>
          <button
            type="button"
            onClick={() => downloadFullStatementCsv(data, user)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#37ABFF]/40 bg-[#0E33F3]/10 px-3.5 py-3 text-xs font-semibold text-[#57A4F2] transition hover:bg-[#0E33F3]/20"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0" />
            CSV Statement
          </button>
          <button
            type="button"
            onClick={() => downloadVaultBackupJson(data, user)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#3E4C59] bg-white/5 px-3.5 py-3 text-xs font-semibold text-zinc-200 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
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
