"use client";

import {
  CheckCircle2,
  CloudUpload,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Printer,
} from "lucide-react";
import { useEffect, useState } from "react";
import { api, formatMoney } from "@/lib/api";
import {
  downloadFullInvoicePdf,
  downloadFullStatementCsv,
} from "@/lib/invoice";
import type { AuthUser, DashboardData, DriveBackupStatus } from "@/lib/types";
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
  const [backupStatus, setBackupStatus] = useState<DriveBackupStatus | null>(
    null,
  );
  const [backingUp, setBackingUp] = useState(false);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    api
      .getBackupStatus()
      .then((res) => {
        if (!cancelled) setBackupStatus(res);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open]);

  function handleClose() {
    setBackupMessage(null);
    setBackupError(null);
    onClose();
  }

  async function handleBackupNow() {
    setBackingUp(true);
    setBackupMessage(null);
    setBackupError(null);
    try {
      const res = await api.backupMonthToDrive(data.month);
      if (res.status === "SUCCESS") {
        setBackupMessage(
          `Saved ${data.month} PDF & CSV to your Google Drive backup folder.`,
        );
        const refreshed = await api.getBackupStatus().catch(() => null);
        if (refreshed) setBackupStatus(refreshed);
      } else {
        setBackupError(res.errorMessage || `Backup status: ${res.status}`);
      }
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : "Unable to back up to Google Drive.",
      );
    } finally {
      setBackingUp(false);
    }
  }

  const sym = data.profile.currencySymbol;
  const completedGoals = data.savingsGoals.filter(
    (g) => g.savedAmount >= g.targetAmount,
  ).length;
  const settledDebts = data.debts.filter((d) => d.status === "SETTLED").length;
  const paidEmis = data.emis.filter((e) => e.paidCurrentMonth).length;
  const paidBills = data.bills.filter((b) => b.paidCurrentMonth).length;
  const sentAllowances = data.homeAllowances.filter((h) => h.sentThisMonth).length;
  const driveFolderUrl =
    backupStatus?.rootFolderUrl ||
    "https://drive.google.com/drive/folders/1OIqi7_zP7auHgQoGJP0YYMLIB_KTTKdf";

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Download Target Invoice & Full Statement"
      subtitle={`Complete financial report for ${data.month} including all completed & active targets.`}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-[#09090b] p-4 text-xs">
          <div>
            <p className="text-zinc-400">Current Salary</p>
            <p className="mt-0.5 text-sm font-bold text-zinc-100 tabular-nums">
              {formatMoney(data.summary.currentSalary, sym)}
            </p>
          </div>
          <div>
            <p className="text-zinc-400">Bank Balance</p>
            <p className="mt-0.5 text-sm font-bold text-[#d4af37] tabular-nums">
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
          Includes Salary, Bank Balance, Completed & Active Savings Goals, Settled & Active Debts, EMIs, Bills, Home Allowance schedules, and itemized Personal Expenses.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => downloadFullInvoicePdf(data, user)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#d4af37] px-4 py-3 text-xs font-semibold text-[#09090b] transition hover:bg-[#e5c158]"
          >
            <Printer className="h-4 w-4" />
            Download / Print PDF Invoice
          </button>
          <button
            type="button"
            onClick={() => downloadFullStatementCsv(data, user)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#d4af37]/40 bg-[#d4af37]/10 px-4 py-3 text-xs font-semibold text-[#d4af37] transition hover:bg-[#d4af37]/20"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Download Full CSV Statement
          </button>
        </div>

        {/* Auto Monthly Google Drive Backup Card */}
        <div className="rounded-2xl border border-[#d4af37]/25 bg-[#09090b] p-4 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CloudUpload className="h-4 w-4 text-[#d4af37]" />
              <span className="font-semibold text-zinc-100">
                Auto Monthly Google Drive Backup
              </span>
            </div>
            <a
              href={driveFolderUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#d4af37] hover:underline"
            >
              Open Backup Folder
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <p className="text-[11px] text-zinc-400">
            On the 1st day of every month, the previous month&apos;s PDF invoice &amp; CSV statement are automatically backed up per user folder in Google Drive — no manual download needed.
          </p>

          {backupStatus && !backupStatus.configured && (
            <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
              Drive credentials not set on server yet. Add Google Drive OAuth2 / Service Account / Webhook env vars on your backend to enable uploads.
            </p>
          )}

          {backupMessage && (
            <p className="flex items-center gap-1.5 text-[11px] text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              {backupMessage}
            </p>
          )}

          {backupError && (
            <p className="text-[11px] text-rose-300">{backupError}</p>
          )}

          <button
            type="button"
            disabled={backingUp}
            onClick={() => void handleBackupNow()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#111114] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-[#d4af37]/40 hover:text-[#d4af37] disabled:opacity-60"
          >
            <CloudUpload className="h-3.5 w-3.5 text-[#d4af37]" />
            {backingUp
              ? `Backing up ${data.month} to Drive...`
              : `Backup ${data.month} to Google Drive Now`}
          </button>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-white/8 bg-[#09090b] px-3.5 py-2.5 text-[11px] text-zinc-400">
          <FileText className="h-3.5 w-3.5 shrink-0 text-[#d4af37]" />
          <span>
            You can also download individual invoices directly on any Goal, Debt, EMI, Bill, or Home Allowance card.
          </span>
        </div>
      </div>
    </Modal>
  );
}
