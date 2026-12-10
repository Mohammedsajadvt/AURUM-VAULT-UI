"use client";

import {
  Check,
  CheckCircle2,
  CloudUpload,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Link2,
  Printer,
  Settings2,
  Unlink,
} from "lucide-react";
import { useEffect, useState } from "react";
import { api, formatMoney } from "@/lib/api";
import {
  downloadFullInvoicePdf,
  downloadFullStatementCsv,
} from "@/lib/invoice";
import type {
  AuthUser,
  DashboardData,
  DriveBackupStatus,
  DriveConnectionMode,
} from "@/lib/types";
import { Modal } from "./Modal";

interface InvoiceModalProps {
  open: boolean;
  onClose: () => void;
  data: DashboardData;
  user: AuthUser;
}

const APPS_SCRIPT_TEMPLATE = `const SHARED_SECRET = ''; // Optional: match Secret field in Aurum Vault

function getOrCreateFolder(parentFolder, name) {
  const iter = parentFolder.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parentFolder.createFolder(name);
}

function upsertFile(folder, fileName, bytes, mimeType) {
  const existing = folder.getFilesByName(fileName);
  while (existing.hasNext()) existing.next().setTrashed(true);
  return folder.createFile(Utilities.newBlob(bytes, mimeType, fileName));
}

function doPost(e) {
  const payload = JSON.parse(e.postData.contents);
  if (SHARED_SECRET && payload.secret !== SHARED_SECRET) {
    return ContentService.createTextOutput(
      JSON.stringify({ error: 'Unauthorized' })
    ).setMimeType(ContentService.MimeType.JSON);
  }
  const rootFolder = payload.rootFolderId
    ? DriveApp.getFolderById(payload.rootFolderId)
    : getOrCreateFolder(DriveApp.getRootFolder(), 'Aurum Vault Backups');
  const userFolder = payload.directFolder
    ? rootFolder
    : getOrCreateFolder(rootFolder, payload.userFolderName || 'Vault User');
  const monthFolder = getOrCreateFolder(userFolder, payload.month);
  const pdfFile = upsertFile(monthFolder, payload.pdfFileName, Utilities.base64Decode(payload.pdfBase64), 'application/pdf');
  const csvFile = upsertFile(monthFolder, payload.csvFileName, Utilities.newBlob(payload.csvContent).getBytes(), 'text/csv');
  return ContentService.createTextOutput(JSON.stringify({
    userFolderId: userFolder.getId(),
    monthFolderId: monthFolder.getId(),
    pdfFileId: pdfFile.getId(),
    csvFileId: csvFile.getId(),
    pdfLink: pdfFile.getUrl(),
  })).setMimeType(ContentService.MimeType.JSON);
}`;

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
  const [savingConfig, setSavingConfig] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);

  const [mode, setMode] = useState<DriveConnectionMode>("WEBHOOK");
  const [folderInput, setFolderInput] = useState("");
  const [folderName, setFolderName] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [oauthClientId, setOauthClientId] = useState("");
  const [oauthClientSecret, setOauthClientSecret] = useState("");
  const [copiedScript, setCopiedScript] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    api
      .getBackupStatus()
      .then((res) => {
        if (cancelled) return;
        setBackupStatus(res);
        setFolderInput(res.folderUrl || res.folderId || "");
        setFolderName(res.folderName || "");
        setWebhookUrl(res.webhookUrl || "");
        if (res.connectionMode) {
          setMode(res.connectionMode);
        } else if (res.serverOAuthAvailable) {
          setMode("OAUTH2");
        } else {
          setMode("WEBHOOK");
        }
        if (!res.configured) {
          setShowSetup(true);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onOAuthMessage(event: MessageEvent) {
      const payload = event.data as
        | { type?: string; ok?: boolean; email?: string; message?: string }
        | undefined;
      if (!payload || payload.type !== "AURUM_DRIVE_OAUTH") return;
      if (payload.ok) {
        setBackupError(null);
        setBackupMessage(payload.message || "Google Drive connected!");
        setShowSetup(false);
        void api
          .getBackupStatus()
          .then((res) => {
            setBackupStatus(res);
            setFolderInput(res.folderUrl || res.folderId || "");
          })
          .catch(() => undefined);
      } else {
        setBackupError(payload.message || "Google Drive authorization failed.");
      }
    }
    window.addEventListener("message", onOAuthMessage);
    return () => window.removeEventListener("message", onOAuthMessage);
  }, [open]);

  function handleClose() {
    setBackupMessage(null);
    setBackupError(null);
    setShowSetup(false);
    onClose();
  }

  async function handleCopyScript() {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_TEMPLATE);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      setBackupError("Could not copy automatically — please copy manually.");
    }
  }

  async function handleSaveConnection(e: React.FormEvent) {
    e.preventDefault();
    setSavingConfig(true);
    setBackupError(null);
    setBackupMessage(null);
    try {
      const res = await api.saveDriveConnection({
        enabled: true,
        connectionMode: mode,
        folderInput: folderInput.trim(),
        folderName: folderName.trim(),
        ...(mode === "WEBHOOK"
          ? {
              webhookUrl: webhookUrl.trim(),
              ...(webhookSecret.trim()
                ? { webhookSecret: webhookSecret.trim() }
                : {}),
            }
          : {}),
      });
      setBackupStatus(res);
      setShowSetup(false);
      setBackupMessage("Google Drive folder connected! You can run a backup now.");
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : "Unable to save Drive settings.",
      );
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleGoogleOAuthConnect() {
    setSavingConfig(true);
    setBackupError(null);
    setBackupMessage(null);
    try {
      const { url } = await api.getDriveOAuthUrl({
        folderInput: folderInput.trim() || undefined,
        origin: window.location.origin,
        clientId: oauthClientId.trim() || undefined,
        clientSecret: oauthClientSecret.trim() || undefined,
      });
      const popup = window.open(
        url,
        "aurum-google-drive-oauth",
        "width=520,height=640,noopener=no",
      );
      if (!popup) {
        window.location.href = url;
      }
    } catch (err) {
      setBackupError(
        err instanceof Error
          ? err.message
          : "Unable to start Google Drive sign-in.",
      );
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleDisconnect() {
    setSavingConfig(true);
    setBackupError(null);
    setBackupMessage(null);
    try {
      const res = await api.disconnectDrive();
      setBackupStatus(res);
      setFolderInput("");
      setFolderName("");
      setWebhookUrl("");
      setWebhookSecret("");
      setShowSetup(true);
      setBackupMessage("Disconnected personal Google Drive folder.");
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : "Failed to disconnect Drive.",
      );
    } finally {
      setSavingConfig(false);
    }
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
    backupStatus?.folderUrl || backupStatus?.rootFolderUrl || "";
  const isConnected = Boolean(backupStatus?.configured);
  const latestSuccessLog = backupStatus?.logs?.find(
    (l) => l.status === "SUCCESS",
  );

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
        <div className="rounded-2xl border border-[#d4af37]/25 bg-[#09090b] p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CloudUpload className="h-4 w-4 text-[#d4af37]" />
              <span className="font-semibold text-zinc-100">
                Auto Monthly Google Drive Backup
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              {driveFolderUrl && (
                <a
                  href={driveFolderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#d4af37] hover:underline"
                >
                  Open Backup Folder
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setShowSetup((s) => !s)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#111114] px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition hover:border-[#d4af37]/40 hover:text-[#d4af37]"
              >
                <Settings2 className="h-3 w-3" />
                {showSetup
                  ? "Hide Setup"
                  : isConnected
                    ? "Folder Settings"
                    : "Connect Folder"}
              </button>
            </div>
          </div>

          <p className="text-[11px] text-zinc-400">
            Connect your own Google Drive folder so monthly PDF invoices &amp; CSV statements automatically back up on the 1st of every month — or anytime on demand.
          </p>

          {isConnected && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="truncate">
                  {backupStatus?.userConfigured
                    ? `Connected (${backupStatus.connectedEmail || backupStatus.authMode})`
                    : `Server Drive Active (${backupStatus?.authMode})`}
                  {backupStatus?.folderName
                    ? ` · ${backupStatus.folderName}`
                    : backupStatus?.folderId
                      ? ` · Folder ${backupStatus.folderId.slice(0, 10)}…`
                      : ""}
                </span>
              </div>
              {backupStatus?.userConfigured && (
                <button
                  type="button"
                  disabled={savingConfig}
                  onClick={() => void handleDisconnect()}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-300 hover:underline disabled:opacity-50"
                >
                  <Unlink className="h-3 w-3" />
                  Disconnect
                </button>
              )}
            </div>
          )}

          {showSetup && (
            <div className="space-y-3 rounded-xl border border-white/10 bg-[#111114] p-3.5">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setMode("WEBHOOK")}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    mode === "WEBHOOK"
                      ? "bg-[#d4af37] text-[#09090b]"
                      : "border border-white/10 bg-[#09090b] text-zinc-300 hover:text-white"
                  }`}
                >
                  Personal Folder (Apps Script)
                </button>
                <button
                  type="button"
                  onClick={() => setMode("OAUTH2")}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    mode === "OAUTH2"
                      ? "bg-[#d4af37] text-[#09090b]"
                      : "border border-white/10 bg-[#09090b] text-zinc-300 hover:text-white"
                  }`}
                >
                  Google Sign-In (OAuth2)
                </button>
                {backupStatus?.serverConfigured && (
                  <button
                    type="button"
                    onClick={() => setMode("SERVER_FOLDER")}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                      mode === "SERVER_FOLDER"
                        ? "bg-[#d4af37] text-[#09090b]"
                        : "border border-white/10 bg-[#09090b] text-zinc-300 hover:text-white"
                    }`}
                  >
                    Share Folder w/ Server
                  </button>
                )}
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
                  <FolderOpen className="h-3.5 w-3.5 text-[#d4af37]" />
                  Your Google Drive Folder Link or ID
                </label>
                <input
                  type="text"
                  value={folderInput}
                  onChange={(e) => setFolderInput(e.target.value)}
                  placeholder="https://drive.google.com/drive/folders/..."
                  className="w-full rounded-lg border border-white/10 bg-[#09090b] px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#d4af37]"
                />
                <p className="mt-1 text-[10px] text-zinc-500">
                  Leave blank to auto-create an &ldquo;Aurum Vault Backups&rdquo; folder in your Drive.
                </p>
              </div>

              {mode === "WEBHOOK" && (
                <form onSubmit={handleSaveConnection} className="space-y-2.5">
                  <div className="rounded-lg border border-white/8 bg-[#09090b] p-2.5 text-[11px] text-zinc-300 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#d4af37]">
                        Quick Setup (No Server Config Needed)
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyScript()}
                        className="inline-flex items-center gap-1 rounded border border-[#d4af37]/40 bg-[#d4af37]/10 px-2 py-0.5 text-[10px] font-semibold text-[#d4af37] hover:bg-[#d4af37]/20"
                      >
                        {copiedScript ? (
                          <>
                            <Check className="h-3 w-3" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy Script
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-[10px] text-zinc-400">
                      1. Open{" "}
                      <a
                        href="https://script.google.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#d4af37] underline"
                      >
                        script.google.com
                      </a>{" "}
                      → New Project → paste copied script.
                      <br />
                      2. Click Deploy → New deployment → Web app (Execute as:{" "}
                      <strong>Me</strong>, Who has access: <strong>Anyone</strong>).
                      <br />
                      3. Paste the Web App URL below and click Connect Folder.
                    </p>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-zinc-300">
                      Apps Script Web App URL
                    </label>
                    <input
                      type="url"
                      required
                      value={webhookUrl}
                      onChange={(e) => setWebhookUrl(e.target.value)}
                      placeholder="https://script.google.com/macros/s/.../exec"
                      className="w-full rounded-lg border border-white/10 bg-[#09090b] px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#d4af37]"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={folderName}
                      onChange={(e) => setFolderName(e.target.value)}
                      placeholder="Folder label (optional)"
                      className="rounded-lg border border-white/10 bg-[#09090b] px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#d4af37]"
                    />
                    <input
                      type="password"
                      value={webhookSecret}
                      onChange={(e) => setWebhookSecret(e.target.value)}
                      placeholder="Shared secret (optional)"
                      className="rounded-lg border border-white/10 bg-[#09090b] px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#d4af37]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingConfig}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#d4af37] px-3.5 py-2 text-xs font-semibold text-[#09090b] transition hover:bg-[#e5c158] disabled:opacity-60"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    {savingConfig ? "Connecting..." : "Connect Google Drive Folder"}
                  </button>
                </form>
              )}

              {mode === "OAUTH2" && (
                <div className="space-y-2.5">
                  {!backupStatus?.serverOAuthAvailable && (
                    <div className="space-y-2 rounded-lg border border-white/8 bg-[#09090b] p-2.5">
                      <p className="text-[10px] text-zinc-400">
                        Enter your Google Cloud OAuth2 Client ID &amp; Secret (or switch to &ldquo;Personal Folder (Apps Script)&rdquo; above for zero-setup connection).
                      </p>
                      <input
                        type="text"
                        value={oauthClientId}
                        onChange={(e) => setOauthClientId(e.target.value)}
                        placeholder="Google OAuth Client ID"
                        className="w-full rounded-lg border border-white/10 bg-[#111114] px-3 py-1.5 text-xs text-zinc-100 outline-none focus:border-[#d4af37]"
                      />
                      <input
                        type="password"
                        value={oauthClientSecret}
                        onChange={(e) => setOauthClientSecret(e.target.value)}
                        placeholder="Google OAuth Client Secret"
                        className="w-full rounded-lg border border-white/10 bg-[#111114] px-3 py-1.5 text-xs text-zinc-100 outline-none focus:border-[#d4af37]"
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={savingConfig}
                    onClick={() => void handleGoogleOAuthConnect()}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#d4af37] px-3.5 py-2 text-xs font-semibold text-[#09090b] transition hover:bg-[#e5c158] disabled:opacity-60"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    {savingConfig
                      ? "Opening Google Sign-In..."
                      : "Sign in with Google & Connect Drive"}
                  </button>
                </div>
              )}

              {mode === "SERVER_FOLDER" && (
                <form onSubmit={handleSaveConnection} className="space-y-2.5">
                  {backupStatus?.serviceAccountEmail && (
                    <p className="rounded-lg border border-white/8 bg-[#09090b] p-2 text-[11px] text-zinc-300">
                      Share your Google Drive folder (Editor access) with:{" "}
                      <strong className="text-[#d4af37] select-all">
                        {backupStatus.serviceAccountEmail}
                      </strong>
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={savingConfig || !folderInput.trim()}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#d4af37] px-3.5 py-2 text-xs font-semibold text-[#09090b] transition hover:bg-[#e5c158] disabled:opacity-60"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    {savingConfig ? "Saving..." : "Link My Drive Folder"}
                  </button>
                </form>
              )}
            </div>
          )}

          {backupMessage && (
            <p className="flex items-center gap-1.5 text-[11px] text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>{backupMessage}</span>
              {latestSuccessLog?.drivePdfLink && (
                <a
                  href={latestSuccessLog.drivePdfLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto inline-flex items-center gap-1 text-[#d4af37] hover:underline"
                >
                  View PDF
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </p>
          )}

          {backupError && (
            <p className="text-[11px] text-rose-300">{backupError}</p>
          )}

          <button
            type="button"
            disabled={backingUp || !isConnected}
            onClick={() => void handleBackupNow()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#111114] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-[#d4af37]/40 hover:text-[#d4af37] disabled:opacity-50"
          >
            <CloudUpload className="h-3.5 w-3.5 text-[#d4af37]" />
            {backingUp
              ? `Backing up ${data.month} to Drive...`
              : isConnected
                ? `Backup ${data.month} to Google Drive Now`
                : "Connect Your Drive Folder Above to Enable Backup"}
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
