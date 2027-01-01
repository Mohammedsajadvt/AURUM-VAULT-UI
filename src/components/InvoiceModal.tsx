"use client";

import { type FormEvent, useEffect, useState } from "react";
import {
  CloudUpload,
  Download,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  FileText,
  Link2,
  Loader2,
  Printer,
  RefreshCw,
} from "lucide-react";
import { api, formatMoney } from "@/lib/api";
import {
  downloadFullInvoicePdf,
  downloadFullStatementCsv,
  downloadVaultBackupJson,
} from "@/lib/invoice";
import type { AuthUser, DashboardData, GdriveBackupStatus } from "@/lib/types";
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
  const [gdriveStatus, setGdriveStatus] = useState<GdriveBackupStatus | null>(
    null,
  );
  const [linkInput, setLinkInput] = useState(
    () => data.profile.gdriveFolderUrl || "",
  );
  const [gdriveBusy, setGdriveBusy] = useState(false);
  const [gdriveError, setGdriveError] = useState<string | null>(null);
  const [gdriveNotice, setGdriveNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    api
      .getGdriveBackupStatus()
      .then((res) => {
        if (!cancelled) {
          setGdriveStatus(res);
          setLinkInput(res.userGdriveLink || res.folderUrl || "");
          setGdriveError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setGdriveError(
            err instanceof Error
              ? err.message
              : "Could not load Google Drive backup status.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleSaveLink = async (e: FormEvent) => {
    e.preventDefault();
    setGdriveBusy(true);
    setGdriveError(null);
    setGdriveNotice(null);
    try {
      const updated = await api.updateGdriveBackupSettings({
        gdriveFolderUrl: linkInput.trim(),
      });
      setGdriveStatus(updated);
      setLinkInput(updated.userGdriveLink || updated.folderUrl || "");
      setGdriveNotice(
        updated.folderUrl
          ? "Google Drive link saved. You can open it anytime from the Web app."
          : "Google Drive link cleared.",
      );
    } catch (err: unknown) {
      setGdriveError(
        err instanceof Error
          ? err.message
          : "Could not save Google Drive link.",
      );
    } finally {
      setGdriveBusy(false);
    }
  };

  const handleSaveToGdrive = async () => {
    setGdriveBusy(true);
    setGdriveError(null);
    setGdriveNotice(null);
    try {
      const res = await api.triggerMonthlyPdfGdriveBackup(data.month);
      setGdriveStatus(res.status);
      setGdriveNotice(
        `Saved ${res.record.fileName} to Google Drive (${data.month}).`,
      );
    } catch (err: unknown) {
      setGdriveError(
        err instanceof Error ? err.message : "Google Drive upload failed.",
      );
    } finally {
      setGdriveBusy(false);
    }
  };

  const handleDownloadMonthlyPdf = async () => {
    setGdriveBusy(true);
    setGdriveError(null);
    setGdriveNotice(null);
    try {
      await api.downloadMonthlyReportPdfFromServer(data.month);
      setGdriveNotice(`Downloaded Monthly Report PDF for ${data.month}.`);
    } catch (err: unknown) {
      setGdriveError(
        err instanceof Error
          ? err.message
          : "Could not generate Monthly Report PDF.",
      );
    } finally {
      setGdriveBusy(false);
    }
  };

  const handleToggleAutoBackup = async () => {
    if (!gdriveStatus) return;
    setGdriveBusy(true);
    setGdriveError(null);
    try {
      const updated = await api.updateGdriveBackupSettings({
        autoBackupEnabled: !gdriveStatus.autoBackupEnabled,
      });
      setGdriveStatus(updated);
      setGdriveNotice(
        updated.autoBackupEnabled
          ? "Monthly automatic Google Drive PDF backup enabled."
          : "Monthly automatic Google Drive PDF backup paused.",
      );
    } catch (err: unknown) {
      setGdriveError(
        err instanceof Error
          ? err.message
          : "Could not update Google Drive backup setting.",
      );
    } finally {
      setGdriveBusy(false);
    }
  };

  const monthDriveBackup = gdriveStatus?.backups.find(
    (b) => b.month === data.month && b.status === "UPLOADED" && b.driveWebViewLink,
  );
  const driveLinkUrl =
    monthDriveBackup?.driveWebViewLink ||
    gdriveStatus?.latestBackup?.driveWebViewLink ||
    gdriveStatus?.userGdriveLink ||
    gdriveStatus?.folderUrl ||
    "";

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
          Includes Salary, Bank Balance, Completed & Active Savings Goals, Settled & Active Debts, EMIs, Bills, Home Allowance schedules, and itemized Personal Expenses.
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

        {/* Web-Only Scheduled Monthly Report PDF -> Google Drive */}
        <div className="space-y-3 rounded-2xl border border-[#37ABFF]/35 bg-[#16202A] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#F5F6F7]">
                Google Drive Monthly Report Backup
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-400">
                Web-only access · Auto-saves previous month PDF on the 1st of every month (02:00 {gdriveStatus?.cronTimezone || "Asia/Kolkata"}) & CLI
              </p>
            </div>
            {gdriveStatus && (
              <button
                type="button"
                disabled={gdriveBusy}
                onClick={handleToggleAutoBackup}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  gdriveStatus.autoBackupEnabled
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                    : "border-[#3E4C59] bg-white/5 text-zinc-400"
                }`}
              >
                <RefreshCw className="h-3 w-3" />
                Auto-Backup: {gdriveStatus.autoBackupEnabled ? "ON" : "OFF"}
              </button>
            )}
          </div>

          {/* Add / Edit Google Drive Link Option */}
          <form onSubmit={handleSaveLink} className="space-y-1.5">
            <label className="block text-[11px] font-medium text-zinc-300">
              Google Drive Folder / Report Link
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Link2 className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                <input
                  type="url"
                  value={linkInput}
                  onChange={(e) => setLinkInput(e.target.value)}
                  placeholder="https://drive.google.com/drive/folders/..."
                  className="w-full rounded-xl border border-[#3E4C59] bg-[#0F1B26] py-2 pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#37ABFF] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={gdriveBusy}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#37ABFF]/45 bg-[#0E33F3]/15 px-3.5 py-2 text-xs font-semibold text-[#A0CCF8] transition hover:bg-[#0E33F3]/25 disabled:opacity-60"
              >
                Save Link
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            {gdriveStatus?.configured ? (
              <button
                type="button"
                disabled={gdriveBusy}
                onClick={handleSaveToGdrive}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0E33F3] px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2F51FF] disabled:opacity-60"
              >
                {gdriveBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CloudUpload className="h-4 w-4 shrink-0" />
                )}
                Save {data.month} PDF to Google Drive
              </button>
            ) : (
              <button
                type="button"
                disabled={gdriveBusy}
                onClick={handleDownloadMonthlyPdf}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0E33F3] px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2F51FF] disabled:opacity-60"
              >
                {gdriveBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4 shrink-0" />
                )}
                Download {data.month} Monthly PDF
              </button>
            )}

            {driveLinkUrl ? (
              <a
                href={driveLinkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#37ABFF]/50 bg-[#0E33F3]/15 px-3.5 py-2.5 text-xs font-semibold text-[#A0CCF8] transition hover:bg-[#0E33F3]/25"
              >
                <ExternalLink className="h-4 w-4 shrink-0" />
                Open Google Drive Link
              </a>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#3E4C59]/60 bg-white/5 px-3 py-2.5 text-[11px] text-zinc-400">
                <ExternalLink className="h-3.5 w-3.5" />
                Paste & save Drive link above
              </span>
            )}
          </div>

          {gdriveStatus && !gdriveStatus.configured && (
            <div className="space-y-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-[11px] text-amber-200">
              <p className="font-semibold">
                Auto-upload is disabled: backend <code className="font-mono">GDRIVE_SERVICE_ACCOUNT_JSON</code> is not set.
              </p>
              <ol className="list-decimal space-y-0.5 pl-4 text-amber-100/90">
                <li>In Google Cloud Console, enable the Google Drive API and create a Service Account JSON key.</li>
                <li>Share your Google Drive folder above with the service account&apos;s <code className="font-mono">client_email</code> as <strong>Editor</strong>.</li>
                <li>Add <code className="font-mono">GDRIVE_SERVICE_ACCOUNT_JSON</code> to your backend environment variables and redeploy.</li>
              </ol>
            </div>
          )}

          {gdriveStatus?.configured && gdriveStatus.serviceAccountEmail && (
            <p className="text-[11px] text-zinc-400">
              Share your Drive folder with{" "}
              <code className="font-mono text-zinc-200">
                {gdriveStatus.serviceAccountEmail}
              </code>{" "}
              (Editor) so scheduled backups upload directly to your link.
            </p>
          )}

          {gdriveStatus?.latestBackup?.backedUpAt && (
            <p className="text-[11px] text-zinc-400">
              Latest backup:{" "}
              <span className="font-medium text-zinc-200">
                {gdriveStatus.latestBackup.fileName}
              </span>{" "}
              ({gdriveStatus.latestBackup.source} ·{" "}
              {new Date(gdriveStatus.latestBackup.backedUpAt).toLocaleString()})
            </p>
          )}

          {gdriveNotice && (
            <p className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-300">
              {gdriveNotice}
            </p>
          )}

          {gdriveError && (
            <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-300">
              {gdriveError}
            </p>
          )}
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
