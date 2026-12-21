"use client";

import {
  Check,
  FileDown,
  HandCoins,
  Home,
  ImagePlus,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  QrCode,
  Receipt,
  Scale,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { api, formatMoney, getCurrentDateKey } from "@/lib/api";
import {
  downloadAllowanceInvoice,
  downloadDebtInvoice,
} from "@/lib/invoice";
import type {
  AllowanceFrequency,
  AuthUser,
  Debt,
  DebtPaymentHistoryItem,
  HomeAllowance,
  WhatsAppDeliveryResult,
  WhatsAppSessionStatus,
} from "@/lib/types";
import { DebtReceiptModal } from "./DebtReceiptModal";
import { Modal } from "./Modal";
import { WhatsAppLinkModal } from "./WhatsAppLinkModal";

async function compressReceiptImage(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read screenshot."));
    reader.readAsDataURL(file);
  });

  if (typeof document === "undefined") return dataUrl;

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1024;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function formatFrequencyBadge(item: HomeAllowance): string {
  switch (item.frequency) {
    case "BI_MONTHLY":
      return "EVERY 2 MONTHS";
    case "EVERY_3_MONTHS":
      return "EVERY 3 MONTHS";
    case "CUSTOM":
      return `EVERY ${item.intervalMonths || 2} MONTHS`;
    case "ONE_TIME":
      return "ONE-TIME";
    default:
      return "MONTHLY";
  }
}

function getPreviewMonths(
  startMonth: string,
  frequency: AllowanceFrequency,
  intervalMonths: number,
): string[] {
  if (!startMonth || !startMonth.includes("-")) return [];
  const [y, m] = startMonth.split("-").map(Number);
  if (!y || !m) return [];
  const fmt = (date: Date) =>
    date.toLocaleDateString("en-US", { month: "short", year: "numeric" });

  if (frequency === "ONE_TIME") {
    return [fmt(new Date(y, m - 1, 1))];
  }

  const step =
    frequency === "BI_MONTHLY"
      ? 2
      : frequency === "EVERY_3_MONTHS"
        ? 3
        : frequency === "CUSTOM"
          ? Math.max(1, intervalMonths || 2)
          : 1;

  const list: string[] = [];
  for (let i = 0; i < 4; i++) {
    list.push(fmt(new Date(y, m - 1 + i * step, 1)));
  }
  return list;
}

interface DebtHomeSectionProps {
  debts: Debt[];
  homeAllowances: HomeAllowance[];
  currencySymbol: string;
  activeMonth: string;
  user: AuthUser;
  vaultName?: string;
  onAddDebt: (payload: Partial<Debt>) => Promise<unknown>;
  onUpdateDebt: (id: string, payload: Partial<Debt>) => Promise<unknown>;
  onRepayDebt: (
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
  ) => Promise<Debt | undefined>;
  onSendDebtWhatsapp?: (
    id: string,
  ) => Promise<
    | {
        debtId: string;
        personOrEntity: string;
        delivery: WhatsAppDeliveryResult;
      }
    | undefined
  >;
  onDeleteDebt: (id: string) => Promise<unknown>;
  onAddAllowance: (payload: Partial<HomeAllowance>) => Promise<void>;
  onUpdateAllowance: (
    id: string,
    payload: Partial<HomeAllowance>,
  ) => Promise<void>;
  onToggleAllowance: (id: string, adjustBalance: boolean) => Promise<void>;
  onDeleteAllowance: (id: string) => Promise<void>;
}

export function DebtHomeSection({
  debts,
  homeAllowances,
  currencySymbol,
  activeMonth,
  user,
  vaultName,
  onAddDebt,
  onUpdateDebt,
  onRepayDebt,
  onSendDebtWhatsapp,
  onDeleteDebt,
  onAddAllowance,
  onUpdateAllowance,
  onToggleAllowance,
  onDeleteAllowance,
}: DebtHomeSectionProps) {
  const [adjustBalance, setAdjustBalance] = useState(true);
  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<Debt | null>(null);
  const [repayTarget, setRepayTarget] = useState<Debt | null>(null);
  const [repayAmount, setRepayAmount] = useState("");
  const [repaySendWhatsapp, setRepaySendWhatsapp] = useState(true);
  const [repayTransactionId, setRepayTransactionId] = useState("");
  const [repayPaymentMethod, setRepayPaymentMethod] = useState("UPI");
  const [repayPaymentApp, setRepayPaymentApp] = useState("");
  const [repayPaymentDate, setRepayPaymentDate] = useState("");
  const [repayProofDataUrl, setRepayProofDataUrl] = useState("");
  const [analyzingReceipt, setAnalyzingReceipt] = useState(false);
  const [receiptAnalyzeNote, setReceiptAnalyzeNote] = useState<string | null>(
    null,
  );
  const [activeReceipt, setActiveReceipt] = useState<{
    debt: Debt;
    payment: DebtPaymentHistoryItem;
    delivery?: WhatsAppDeliveryResult;
  } | null>(null);
  const [whatsappModalOpen, setWhatsappModalOpen] = useState(false);
  const [whatsappStatus, setWhatsappStatus] =
    useState<WhatsAppSessionStatus | null>(null);
  const [whatsappBanner, setWhatsappBanner] = useState<{
    tone: "success" | "info";
    text: string;
  } | null>(null);
  const [allowanceModalOpen, setAllowanceModalOpen] = useState(false);
  const [editingAllowance, setEditingAllowance] =
    useState<HomeAllowance | null>(null);

  // Debt form
  const [personOrEntity, setPersonOrEntity] = useState("");
  const [direction, setDirection] = useState<"OWED" | "LENT">("OWED");
  const [totalAmount, setTotalAmount] = useState("");
  const [paidAmount, setPaidAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [debtWhatsappNumber, setDebtWhatsappNumber] = useState("");
  const [autoSendWhatsapp, setAutoSendWhatsapp] = useState(true);
  const [debtNote, setDebtNote] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .getWhatsappStatus()
      .then((res) => {
        if (!cancelled) setWhatsappStatus(res);
      })
      .catch(() => {
        // ignore if offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Home allowance form
  const [recipient, setRecipient] = useState("");
  const [allowanceAmount, setAllowanceAmount] = useState("");
  const [frequency, setFrequency] = useState<AllowanceFrequency>("MONTHLY");
  const [customInterval, setCustomInterval] = useState("2");
  const [startMonth, setStartMonth] = useState("");
  const [allowanceNote, setAllowanceNote] = useState("");

  const effectiveStartMonth = startMonth || activeMonth;
  const effectiveInterval =
    frequency === "BI_MONTHLY"
      ? 2
      : frequency === "EVERY_3_MONTHS"
        ? 3
        : frequency === "CUSTOM"
          ? Math.max(1, Number(customInterval) || 2)
          : 1;
  const schedulePreview = getPreviewMonths(
    effectiveStartMonth,
    frequency,
    effectiveInterval,
  );

  const totalOwed = debts
    .filter((d) => d.direction === "OWED" && d.status === "ACTIVE")
    .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);

  const totalLent = debts
    .filter((d) => d.direction === "LENT" && d.status === "ACTIVE")
    .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);

  const totalAllowance = homeAllowances.reduce((s, h) => s + h.amount, 0);

  function openAddDebtModal() {
    setEditingDebt(null);
    setPersonOrEntity("");
    setDirection("OWED");
    setTotalAmount("");
    setPaidAmount("");
    setDueDate("");
    setDebtWhatsappNumber("");
    setAutoSendWhatsapp(true);
    setDebtNote("");
    setDebtModalOpen(true);
  }

  function openEditDebtModal(debt: Debt) {
    setEditingDebt(debt);
    setPersonOrEntity(debt.personOrEntity);
    setDirection(debt.direction);
    setTotalAmount(String(debt.totalAmount));
    setPaidAmount(String(debt.paidAmount));
    setDueDate(debt.dueDate || "");
    setDebtWhatsappNumber(debt.whatsappNumber || "");
    setAutoSendWhatsapp(debt.autoSendWhatsappReceipt !== false);
    setDebtNote(debt.note || "");
    setDebtModalOpen(true);
  }

  function openAddAllowanceModal() {
    setEditingAllowance(null);
    setRecipient("");
    setAllowanceAmount("");
    setFrequency("MONTHLY");
    setCustomInterval("2");
    setStartMonth("");
    setAllowanceNote("");
    setAllowanceModalOpen(true);
  }

  function openEditAllowanceModal(item: HomeAllowance) {
    setEditingAllowance(item);
    setRecipient(item.recipient);
    setAllowanceAmount(String(item.amount));
    setFrequency(item.frequency);
    setCustomInterval(String(item.intervalMonths || 2));
    setStartMonth(item.month || "");
    setAllowanceNote(item.note || "");
    setAllowanceModalOpen(true);
  }

  async function submitDebt(e: React.FormEvent) {
    e.preventDefault();
    if (!personOrEntity.trim() || totalAmount === "") return;
    const payload: Partial<Debt> = {
      personOrEntity: personOrEntity.trim(),
      direction,
      totalAmount: Number(totalAmount),
      paidAmount: Number(paidAmount) || 0,
      dueDate,
      whatsappNumber: debtWhatsappNumber.trim(),
      autoSendWhatsappReceipt: autoSendWhatsapp,
      note: debtNote.trim(),
    };
    if (editingDebt) {
      await onUpdateDebt(editingDebt._id, payload);
    } else {
      await onAddDebt(payload);
    }
    setEditingDebt(null);
    setPersonOrEntity("");
    setTotalAmount("");
    setPaidAmount("");
    setDueDate("");
    setDebtWhatsappNumber("");
    setAutoSendWhatsapp(true);
    setDebtNote("");
    setDebtModalOpen(false);
  }

  function showDeliveryFeedback(
    person: string,
    delivery?: WhatsAppDeliveryResult,
  ) {
    if (!delivery || !delivery.attempted) return;
    if (delivery.sent) {
      setWhatsappBanner({
        tone: "success",
        text: `WhatsApp receipt sent automatically to ${person} (${delivery.recipientNumber || "WhatsApp"}).`,
      });
    } else {
      setWhatsappBanner({
        tone: "info",
        text: `Payment saved, but WhatsApp receipt could not be sent to ${person}: ${delivery.error || delivery.status}`,
      });
    }
  }

  function openRepayModal(debt: Debt, defaultAmount: number) {
    setRepayTarget(debt);
    setRepayAmount(String(defaultAmount));
    setRepaySendWhatsapp(
      Boolean(debt.whatsappNumber) && debt.autoSendWhatsappReceipt !== false,
    );
    setRepayTransactionId("");
    setRepayPaymentMethod("UPI");
    setRepayPaymentApp("");
    setRepayPaymentDate(getCurrentDateKey());
    setRepayProofDataUrl("");
    setAnalyzingReceipt(false);
    setReceiptAnalyzeNote(null);
  }

  async function handleReceiptFileChange(
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setAnalyzingReceipt(true);
    setReceiptAnalyzeNote(null);
    try {
      const compressed = await compressReceiptImage(file);
      setRepayProofDataUrl(compressed);
      const analyzed = await api.analyzeDebtReceipt(compressed);
      if (analyzed.amount && analyzed.amount > 0) {
        setRepayAmount(String(analyzed.amount));
      }
      if (analyzed.transactionId) {
        setRepayTransactionId(analyzed.transactionId);
      }
      if (analyzed.paymentMethod) {
        setRepayPaymentMethod(analyzed.paymentMethod);
      }
      if (analyzed.paymentApp) {
        setRepayPaymentApp(analyzed.paymentApp);
      }
      if (analyzed.paymentDate) {
        setRepayPaymentDate(analyzed.paymentDate);
      }
      const detectedParts = [
        analyzed.amount ? `${currencySymbol}${analyzed.amount}` : null,
        analyzed.transactionId ? `TXN ${analyzed.transactionId}` : null,
        analyzed.paymentApp || null,
      ].filter(Boolean);
      setReceiptAnalyzeNote(
        detectedParts.length > 0
          ? `Detected: ${detectedParts.join(" · ")} (review or edit below)`
          : "Screenshot attached. Could not auto-read fields — please verify amount and transaction ID manually.",
      );
    } catch (err) {
      setReceiptAnalyzeNote(
        err instanceof Error
          ? err.message
          : "Screenshot attached. Please verify amount and transaction ID manually.",
      );
    } finally {
      setAnalyzingReceipt(false);
    }
  }

  async function submitRepay(e: React.FormEvent) {
    e.preventDefault();
    if (!repayTarget || !repayAmount) return;
    const target = repayTarget;
    const paidValue = Number(repayAmount);
    const shouldSend = Boolean(target.whatsappNumber?.trim()) && repaySendWhatsapp;
    const updated = await onRepayDebt(target._id, paidValue, adjustBalance, {
      sendWhatsappReceipt: shouldSend,
      transactionId: repayTransactionId.trim(),
      paymentMethod: repayPaymentMethod,
      paymentApp: repayPaymentApp.trim(),
      paymentDate: repayPaymentDate || getCurrentDateKey(),
      proofImageDataUrl: repayProofDataUrl || undefined,
    });
    showDeliveryFeedback(target.personOrEntity, updated?.lastReceiptDelivery);
    setRepayTarget(null);
    setRepayAmount("");
    setRepayTransactionId("");
    setRepayProofDataUrl("");
    setReceiptAnalyzeNote(null);

    if (updated) {
      const paymentItem: DebtPaymentHistoryItem = updated.lastPayment ??
        updated.paymentHistory?.[updated.paymentHistory.length - 1] ?? {
          date: repayPaymentDate || getCurrentDateKey(),
          amount: paidValue,
          paidTotalAfter: updated.paidAmount,
          remainingAfter: Math.max(0, updated.totalAmount - updated.paidAmount),
          receiptRef: `AV-DEBT-${getCurrentDateKey().replaceAll("-", "")}`,
          transactionId: repayTransactionId.trim(),
          paymentMethod: repayPaymentMethod,
          paymentApp: repayPaymentApp.trim(),
          proofImageDataUrl: repayProofDataUrl || "",
          whatsappStatus: updated.lastReceiptDelivery?.status || "SKIPPED",
          whatsappError: updated.lastReceiptDelivery?.error,
        };
      setActiveReceipt({
        debt: updated,
        payment: paymentItem,
        delivery: updated.lastReceiptDelivery,
      });
    }
  }

  async function handleManualWhatsappSend(debt: Debt) {
    if (!onSendDebtWhatsapp) return;
    const res = await onSendDebtWhatsapp(debt._id);
    if (res) {
      showDeliveryFeedback(debt.personOrEntity, res.delivery);
    }
  }

  async function submitAllowance(e: React.FormEvent) {
    e.preventDefault();
    if (!recipient.trim() || allowanceAmount === "") return;
    const payload: Partial<HomeAllowance> = {
      recipient: recipient.trim(),
      amount: Number(allowanceAmount),
      frequency,
      intervalMonths: effectiveInterval,
      month: effectiveStartMonth,
      note: allowanceNote.trim(),
    };
    if (editingAllowance) {
      await onUpdateAllowance(editingAllowance._id, payload);
    } else {
      await onAddAllowance(payload);
    }
    setEditingAllowance(null);
    setRecipient("");
    setAllowanceAmount("");
    setFrequency("MONTHLY");
    setCustomInterval("2");
    setStartMonth("");
    setAllowanceNote("");
    setAllowanceModalOpen(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] px-5 py-3.5">
        <div className="flex flex-wrap gap-4 text-xs text-zinc-400">
          <span>
            Debt You Owe:{" "}
            <strong className="text-[#57A4F2] tabular-nums">
              {formatMoney(totalOwed, currencySymbol)}
            </strong>
          </span>
          <span>
            Money Owed To You:{" "}
            <strong className="text-zinc-100 tabular-nums">
              {formatMoney(totalLent, currencySymbol)}
            </strong>
          </span>
          <span>
            Home Allowance:{" "}
            <strong className="text-[#57A4F2] tabular-nums">
              {formatMoney(totalAllowance, currencySymbol)}
            </strong>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setWhatsappModalOpen(true)}
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
              whatsappStatus?.status === "CONNECTED"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                : "border-[#37ABFF]/40 bg-[#0E33F3]/10 text-[#57A4F2] hover:bg-[#0E33F3]/20"
            }`}
          >
            {whatsappStatus?.status === "CONNECTED" ? (
              <>
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span>
                  WhatsApp Linked
                  {whatsappStatus.phoneNumber
                    ? ` (${whatsappStatus.phoneNumber})`
                    : ""}
                </span>
              </>
            ) : (
              <>
                <QrCode className="h-3.5 w-3.5" />
                <span>Link WhatsApp (QR)</span>
              </>
            )}
          </button>

          <label className="flex items-center gap-2 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={adjustBalance}
              onChange={(e) => setAdjustBalance(e.target.checked)}
              className="h-4 w-4 accent-[#0E33F3]"
            />
            Sync payments with Bank Balance
          </label>
        </div>
      </div>

      {whatsappBanner && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
            whatsappBanner.tone === "success"
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
              : "border-[#37ABFF]/40 bg-[#0E33F3]/10 text-[#A0CCF8]"
          }`}
        >
          <span>{whatsappBanner.text}</span>
          <button
            type="button"
            onClick={() => setWhatsappBanner(null)}
            className="text-[11px] font-semibold underline opacity-80 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Current Home Allowance (Family Side Help) */}
        <section className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#37ABFF]/30 bg-[#0E33F3]/10 text-[#57A4F2]">
                <Home className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-zinc-100">
                  Home Allowance (Family Support)
                </h2>
                <p className="text-xs text-zinc-400">
                  Monthly, alternate-month, or custom-interval family help
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openAddAllowanceModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E33F3] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#2F51FF]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Support
            </button>
          </div>

          {homeAllowances.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#3E4C59]/65 bg-[#1F2933] p-6 text-center text-xs text-zinc-400">
              No home allowance scheduled for this month.
            </div>
          ) : (
            <div className="space-y-3">
              {homeAllowances.map((item) => (
                <div
                  key={item._id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-semibold text-zinc-100">
                        {item.recipient}
                      </h3>
                      <span className="rounded bg-[#0E33F3]/12 px-1.5 py-0.5 text-[10px] font-medium text-[#57A4F2]">
                        {formatFrequencyBadge(item)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      Flexible · Starts {item.month}
                      {item.note ? ` · ${item.note}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span className="text-sm font-bold text-zinc-100 tabular-nums">
                      {formatMoney(item.amount, currencySymbol)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onToggleAllowance(item._id, adjustBalance)
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                          item.sentThisMonth
                            ? "border border-[#3E4C59]/65 bg-white/5 text-zinc-300"
                            : "border border-[#37ABFF]/40 bg-[#0E33F3]/15 text-[#57A4F2] hover:bg-[#0E33F3] hover:text-white"
                        }`}
                      >
                        <Check className="h-3 w-3" />
                        {item.sentThisMonth ? "Sent" : "Mark Sent"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadAllowanceInvoice(
                            item,
                            activeMonth,
                            currencySymbol,
                            user,
                            vaultName,
                          )
                        }
                        className="rounded-lg border border-[#3E4C59]/65 bg-white/5 p-1.5 text-zinc-300 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
                        title="Download Receipt Invoice"
                      >
                        <FileDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditAllowanceModal(item)}
                        className="rounded-lg border border-[#3E4C59]/65 bg-white/5 p-1.5 text-zinc-300 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
                        title="Edit allowance"
                        aria-label="Edit allowance"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAllowance(item._id)}
                        className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-zinc-200"
                        aria-label="Delete allowance"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Current Debt Tracking */}
        <section className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#37ABFF]/30 bg-[#0E33F3]/10 text-[#57A4F2]">
                <Scale className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-zinc-100">
                  Current Debt Tracking
                </h2>
                <p className="text-xs text-zinc-400">
                  Track credit card dues, personal borrowings & money lent
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openAddDebtModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E33F3] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#2F51FF]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Debt
            </button>
          </div>

          {debts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#3E4C59]/65 bg-[#1F2933] p-6 text-center text-xs text-zinc-400">
              Debt-free! No active debts or receivables tracked.
            </div>
          ) : (
            <div className="space-y-3">
              {debts.map((debt) => {
                const remaining = Math.max(0, debt.totalAmount - debt.paidAmount);
                const pct = Math.min(
                  100,
                  Math.round(
                    (debt.paidAmount / Math.max(1, debt.totalAmount)) * 100,
                  ),
                );
                return (
                  <div
                    key={debt._id}
                    className="rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-sm font-semibold text-zinc-100">
                            {debt.personOrEntity}
                          </h3>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              debt.direction === "OWED"
                                ? "bg-[#0E33F3]/15 text-[#57A4F2]"
                                : "bg-white/10 text-zinc-200"
                            }`}
                          >
                            {debt.direction === "OWED" ? "I OWE" : "OWED TO ME"}
                          </span>
                          {debt.status === "SETTLED" && (
                            <span className="rounded bg-[#0E33F3] px-1.5 py-0.5 text-[10px] font-bold text-white">
                              COMPLETED
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          {debt.dueDate ? `Target ${debt.dueDate}` : "Flexible (no fixed date)"}
                          {debt.note ? ` · ${debt.note}` : ""}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {debt.whatsappNumber ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                              <MessageCircle className="h-3 w-3" />
                              {debt.whatsappNumber}
                              {debt.autoSendWhatsappReceipt !== false
                                ? " · Auto-receipt ON"
                                : ""}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openEditDebtModal(debt)}
                              className="inline-flex items-center gap-1 rounded-full border border-[#3E4C59]/65 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-zinc-300 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
                            >
                              <MessageCircle className="h-3 w-3" />
                              + Add WhatsApp
                            </button>
                          )}
                          {debt.paymentHistory &&
                            debt.paymentHistory.length > 0 && (
                              <span className="text-[10px] text-zinc-500 tabular-nums">
                                Last:{" "}
                                {formatMoney(
                                  debt.paymentHistory[
                                    debt.paymentHistory.length - 1
                                  ].amount,
                                  currencySymbol,
                                )}{" "}
                                ({
                                  debt.paymentHistory[
                                    debt.paymentHistory.length - 1
                                  ].whatsappStatus
                                })
                              </span>
                            )}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold text-[#57A4F2] tabular-nums">
                          {debt.status === "SETTLED"
                            ? "Settled"
                            : `${formatMoney(remaining, currencySymbol)} left`}
                        </p>
                        <p className="text-[11px] text-zinc-500 tabular-nums">
                          of {formatMoney(debt.totalAmount, currencySymbol)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-900">
                      <div
                        className="h-full rounded-full bg-[#0E33F3] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-zinc-500 tabular-nums">
                        Paid {formatMoney(debt.paidAmount, currencySymbol)} ({pct}%)
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            downloadDebtInvoice(
                              debt,
                              currencySymbol,
                              user,
                              vaultName,
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#3E4C59]/65 bg-white/5 px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
                          title="Download Debt Invoice"
                        >
                          <FileDown className="h-3 w-3" />
                          Invoice
                        </button>
                        {debt.whatsappNumber && onSendDebtWhatsapp && (
                          <button
                            type="button"
                            onClick={() => void handleManualWhatsappSend(debt)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20"
                            title="Send Debt Receipt via WhatsApp"
                          >
                            <Send className="h-3 w-3" />
                            Send WhatsApp
                          </button>
                        )}
                        {debt.status !== "SETTLED" && (
                          <button
                            type="button"
                            onClick={() => openRepayModal(debt, remaining)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#37ABFF]/40 bg-[#0E33F3]/15 px-2.5 py-1 text-xs font-medium text-[#57A4F2] transition hover:bg-[#0E33F3] hover:text-white"
                          >
                            <HandCoins className="h-3 w-3" />
                            Log Payment
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditDebtModal(debt)}
                          className="rounded-lg border border-[#3E4C59]/65 bg-white/5 p-1.5 text-zinc-300 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
                          title="Edit debt"
                          aria-label="Edit debt"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteDebt(debt._id)}
                          className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-zinc-200"
                          aria-label="Delete debt"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {debt.paymentHistory && debt.paymentHistory.length > 0 && (
                      <div className="mt-3 space-y-1.5 border-t border-[#3E4C59]/55 pt-2.5">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                          Payment Receipts ({debt.paymentHistory.length})
                        </p>
                        {[...debt.paymentHistory]
                          .reverse()
                          .slice(0, 3)
                          .map((p, idx) => (
                            <div
                              key={`${p.receiptRef}-${idx}`}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/6 bg-[#0F1B26] px-2.5 py-1.5 text-[11px]"
                            >
                              <div className="flex flex-wrap items-center gap-2 text-zinc-300">
                                <span className="font-semibold text-[#57A4F2] tabular-nums">
                                  {formatMoney(p.amount, currencySymbol)}
                                </span>
                                <span className="text-zinc-500">{p.date}</span>
                                {p.transactionId && (
                                  <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                                    TXN: {p.transactionId}
                                  </span>
                                )}
                                {(p.paymentApp || p.paymentMethod) && (
                                  <span className="text-[10px] text-zinc-400">
                                    {p.paymentApp || p.paymentMethod}
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveReceipt({ debt, payment: p })
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-[#3E4C59]/65 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-zinc-200 transition hover:border-[#37ABFF]/50 hover:text-[#57A4F2]"
                              >
                                <Receipt className="h-3 w-3" />
                                View Bill
                              </button>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Add / Edit Debt Modal */}
      <Modal
        open={debtModalOpen}
        onClose={() => {
          setDebtModalOpen(false);
          setEditingDebt(null);
        }}
        title={editingDebt ? "Edit Debt / Receivable" : "Add Debt / Receivable"}
        subtitle={
          editingDebt
            ? "Update amounts, direction, due date, or notes."
            : "Track money you owe or money lent to someone."
        }
      >
        <form onSubmit={submitDebt} autoComplete="off" className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(["OWED", "LENT"] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => setDirection(dir)}
                className={`rounded-xl border py-2.5 text-xs font-semibold transition ${
                  direction === dir
                    ? "border-[#37ABFF] bg-[#0E33F3]/15 text-[#57A4F2]"
                    : "border-[#3E4C59]/65 bg-[#1F2933] text-zinc-400"
                }`}
              >
                {dir === "OWED" ? "I Owe Someone" : "Someone Owes Me"}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Person / Card / Entity
              </label>
              <input
                type="text"
                required
                autoComplete="off"
                value={personOrEntity}
                onChange={(e) => setPersonOrEntity(e.target.value)}
                placeholder="Credit Card / Friend Name"
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Total Amount ({currencySymbol})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                required
                autoComplete="off"
                placeholder="10000"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Already Paid ({currencySymbol})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                autoComplete="off"
                placeholder="0"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Target Due Date
              </label>
              <input
                type="date"
                autoComplete="off"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Person&apos;s WhatsApp Number
              </label>
              <input
                type="tel"
                autoComplete="off"
                value={debtWhatsappNumber}
                onChange={(e) => setDebtWhatsappNumber(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
              />
              <p className="mt-1 text-[10px] text-zinc-500">
                Include country code (e.g. +91 for India) to auto-send receipts
              </p>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Note
              </label>
              <input
                type="text"
                autoComplete="off"
                value={debtNote}
                onChange={(e) => setDebtNote(e.target.value)}
                placeholder="Repayment plan or context"
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
              />
            </div>
          </div>

          {debtWhatsappNumber.trim().length > 0 && (
            <label className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
              <input
                type="checkbox"
                checked={autoSendWhatsapp}
                onChange={(e) => setAutoSendWhatsapp(e.target.checked)}
                className="h-4 w-4 accent-[#0E33F3]"
              />
              Auto-send WhatsApp receipt whenever a payment is logged
            </label>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setDebtModalOpen(false);
                setEditingDebt(null);
              }}
              className="rounded-xl border border-[#3E4C59]/65 px-4 py-2.5 text-sm font-medium text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#0E33F3] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F51FF]"
            >
              {editingDebt ? "Update Debt" : "Save Debt"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Repay Debt Modal */}
      <Modal
        open={Boolean(repayTarget)}
        onClose={() => setRepayTarget(null)}
        title={`Log Payment — ${repayTarget?.personOrEntity ?? ""}`}
        subtitle="Attach a UPI / bank screenshot to auto-extract amount & transaction ID, then generate an instant bill."
      >
        <form onSubmit={submitRepay} autoComplete="off" className="space-y-4">
          {/* Attach & Analyze UPI / Bank Screenshot */}
          <div className="rounded-xl border border-dashed border-[#37ABFF]/35 bg-[#1F2933] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#57A4F2]" />
                <div>
                  <p className="text-xs font-semibold text-zinc-100">
                    Attach UPI / Bank Screenshot
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Auto-reads paid amount, UTR / Transaction ID &amp; payment app
                  </p>
                </div>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#37ABFF]/40 bg-[#0E33F3]/15 px-3 py-1.5 text-xs font-semibold text-[#57A4F2] transition hover:bg-[#0E33F3] hover:text-white">
                {analyzingReceipt ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <ImagePlus className="h-3.5 w-3.5" />
                    {repayProofDataUrl ? "Change Image" : "Upload Screenshot"}
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  disabled={analyzingReceipt}
                  onChange={(e) => void handleReceiptFileChange(e)}
                  className="hidden"
                />
              </label>
            </div>

            {repayProofDataUrl && (
              <div className="mt-3 flex items-start gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={repayProofDataUrl}
                  alt="Payment screenshot preview"
                  className="h-20 w-20 rounded-lg border border-[#3E4C59]/65 object-cover"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  {receiptAnalyzeNote && (
                    <p className="text-[11px] text-emerald-300">
                      {receiptAnalyzeNote}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setRepayProofDataUrl("");
                      setReceiptAnalyzeNote(null);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200"
                  >
                    <X className="h-3 w-3" />
                    Remove screenshot
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Payment Amount ({currencySymbol})
              </label>
              <input
                type="number"
                min="0.01"
                step="any"
                required
                autoComplete="off"
                value={repayAmount}
                onChange={(e) => setRepayAmount(e.target.value)}
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Transaction ID / UTR
              </label>
              <input
                type="text"
                autoComplete="off"
                value={repayTransactionId}
                onChange={(e) =>
                  setRepayTransactionId(e.target.value.toUpperCase())
                }
                placeholder="UTR / UPI Ref No"
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 font-mono text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Payment Mode
              </label>
              <select
                value={repayPaymentMethod}
                onChange={(e) => setRepayPaymentMethod(e.target.value)}
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
              >
                <option value="UPI">UPI</option>
                <option value="BANK">Bank Transfer</option>
                <option value="CASH">Cash</option>
                <option value="MANUAL">Other</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                App / Bank Name
              </label>
              <input
                type="text"
                autoComplete="off"
                value={repayPaymentApp}
                onChange={(e) => setRepayPaymentApp(e.target.value)}
                placeholder="GPay / PhonePe / HDFC"
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Payment Date
              </label>
              <input
                type="date"
                value={repayPaymentDate}
                onChange={(e) => setRepayPaymentDate(e.target.value)}
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
              />
            </div>
          </div>

          {repayTarget?.whatsappNumber ? (
            <div className="space-y-2 rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] p-3">
              <label className="flex items-center gap-2 text-xs text-zinc-200">
                <input
                  type="checkbox"
                  checked={repaySendWhatsapp}
                  onChange={(e) => setRepaySendWhatsapp(e.target.checked)}
                  className="h-4 w-4 accent-[#0E33F3]"
                />
                <span>
                  Auto-send receipt to{" "}
                  <strong>{repayTarget.personOrEntity}</strong> (
                  {repayTarget.whatsappNumber}) via WhatsApp
                </span>
              </label>
              {repaySendWhatsapp && whatsappStatus?.status !== "CONNECTED" && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#37ABFF]/30 bg-[#0E33F3]/10 px-2.5 py-2 text-[11px] text-[#A0CCF8]">
                  <span>Your WhatsApp is not linked yet.</span>
                  <button
                    type="button"
                    onClick={() => setWhatsappModalOpen(true)}
                    className="font-semibold text-[#57A4F2] underline"
                  >
                    Scan QR Now
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3 py-2.5 text-[11px] text-zinc-400">
              <span>No WhatsApp number saved for {repayTarget?.personOrEntity}.</span>
              {repayTarget && (
                <button
                  type="button"
                  onClick={() => {
                    const target = repayTarget;
                    setRepayTarget(null);
                    openEditDebtModal(target);
                  }}
                  className="font-semibold text-[#57A4F2] hover:underline"
                >
                  Add Number
                </button>
              )}
            </div>
          )}
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setRepayTarget(null)}
              className="rounded-xl border border-[#3E4C59]/65 px-4 py-2.5 text-sm font-medium text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#0E33F3] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F51FF]"
            >
              Confirm Payment
            </button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Home Allowance Modal */}
      <Modal
        open={allowanceModalOpen}
        onClose={() => {
          setAllowanceModalOpen(false);
          setEditingAllowance(null);
        }}
        title={editingAllowance ? "Edit Home Allowance" : "Add Home Allowance"}
        subtitle={
          editingAllowance
            ? "Update recipient, amount, schedule, or notes."
            : "Schedule monthly, alternate-month (Jul, Sep...), 2-month gap, or one-time support."
        }
      >
        <form
          onSubmit={submitAllowance}
          autoComplete="off"
          className="space-y-4"
        >
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Recipient / Purpose
            </label>
            <input
              type="text"
              required
              autoComplete="off"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="Mom / Parents Monthly Support / Home Groceries"
              className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Amount ({currencySymbol})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                required
                autoComplete="off"
                placeholder="6000"
                value={allowanceAmount}
                onChange={(e) => setAllowanceAmount(e.target.value)}
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Frequency
              </label>
              <select
                value={frequency}
                onChange={(e) =>
                  setFrequency(e.target.value as AllowanceFrequency)
                }
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
              >
                <option value="MONTHLY">Recurring Monthly (Every Month)</option>
                <option value="BI_MONTHLY">
                  Every 2 Months (Alternate — e.g. Jul, Sep, Nov)
                </option>
                <option value="EVERY_3_MONTHS">
                  Every 3 Months (2-Month Gap — e.g. Jul, Oct)
                </option>
                <option value="CUSTOM">Custom Interval (Every N Months)</option>
                <option value="ONE_TIME">This Month Only</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                {frequency === "ONE_TIME" ? "Month" : "Starting Month"}
              </label>
              <input
                type="month"
                required
                value={effectiveStartMonth}
                onChange={(e) => setStartMonth(e.target.value)}
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
              />
            </div>

            {frequency === "CUSTOM" && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                  Repeat Every (Months)
                </label>
                <input
                  type="number"
                  min="1"
                  max="24"
                  required
                  autoComplete="off"
                  value={customInterval}
                  onChange={(e) => setCustomInterval(e.target.value)}
                  className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
                />
              </div>
            )}
          </div>

          {schedulePreview.length > 0 && (
            <div className="rounded-xl border border-[#37ABFF]/25 bg-[#0E33F3]/10 px-3.5 py-2.5 text-xs text-[#A0CCF8]">
              <span className="font-semibold text-[#57A4F2]">
                Active Schedule:{" "}
              </span>
              {schedulePreview.join(" · ")}
              {frequency !== "ONE_TIME" ? " ..." : ""}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Note
            </label>
            <input
              type="text"
              autoComplete="off"
              value={allowanceNote}
              onChange={(e) => setAllowanceNote(e.target.value)}
              placeholder="Family support details"
              className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setAllowanceModalOpen(false);
                setEditingAllowance(null);
              }}
              className="rounded-xl border border-[#3E4C59]/65 px-4 py-2.5 text-sm font-medium text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#0E33F3] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F51FF]"
            >
              {editingAllowance ? "Update Support" : "Save Support"}
            </button>
          </div>
        </form>
      </Modal>

      <WhatsAppLinkModal
        open={whatsappModalOpen}
        onClose={() => setWhatsappModalOpen(false)}
        status={whatsappStatus}
        onStatusChange={setWhatsappStatus}
      />

      <DebtReceiptModal
        open={Boolean(activeReceipt)}
        onClose={() => setActiveReceipt(null)}
        debt={activeReceipt?.debt ?? null}
        payment={activeReceipt?.payment ?? null}
        delivery={activeReceipt?.delivery}
        currencySymbol={currencySymbol}
        user={user}
        vaultName={vaultName}
        onSendWhatsapp={
          onSendDebtWhatsapp ? handleManualWhatsappSend : undefined
        }
      />
    </div>
  );
}
