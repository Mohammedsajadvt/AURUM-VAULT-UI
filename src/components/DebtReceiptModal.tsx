"use client";

import {
  CheckCircle2,
  FileDown,
  Printer,
  Receipt,
  Send,
  ShieldCheck,
} from "lucide-react";
import { formatMoney } from "@/lib/api";
import { downloadDebtPaymentReceiptPdf } from "@/lib/invoice";
import type {
  AuthUser,
  Debt,
  DebtPaymentHistoryItem,
  WhatsAppDeliveryResult,
} from "@/lib/types";
import { Modal } from "./Modal";

interface DebtReceiptModalProps {
  open: boolean;
  onClose: () => void;
  debt: Debt | null;
  payment: DebtPaymentHistoryItem | null;
  delivery?: WhatsAppDeliveryResult;
  currencySymbol: string;
  user: AuthUser;
  vaultName?: string;
  onSendWhatsapp?: (debt: Debt) => Promise<void>;
}

export function DebtReceiptModal({
  open,
  onClose,
  debt,
  payment,
  delivery,
  currencySymbol,
  user,
  vaultName,
  onSendWhatsapp,
}: DebtReceiptModalProps) {
  if (!debt || !payment) return null;

  const pct = Math.min(
    100,
    Math.round((payment.paidTotalAfter / Math.max(1, debt.totalAmount)) * 100),
  );
  const previousPaid = Math.max(0, payment.paidTotalAfter - payment.amount);
  const modeDisplay =
    payment.paymentApp || payment.paymentMethod || "Manual Entry";
  const whatsappStatus = delivery?.status || payment.whatsappStatus;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Official Debt Payment Receipt"
      subtitle={`Receipt Ref: ${payment.receiptRef}`}
    >
      <div className="space-y-4">
        {/* Professional Bill Card */}
        <div className="overflow-hidden rounded-2xl border border-[#37ABFF]/35 bg-[#1F2933]">
          {/* Bill Header */}
          <div className="flex items-start justify-between gap-3 border-b border-[#3E4C59]/65 bg-gradient-to-r from-[#2F51FF]/15 via-[#0F1B26] to-[#0F1B26] px-4 py-3.5">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#57A4F2]">
                <Receipt className="h-3.5 w-3.5" />
                <span>Aurum Vault · Payment Bill</span>
              </div>
              <p className="mt-1 text-xs text-zinc-400">
                {vaultName || "Personal Vault"} · {payment.date}
              </p>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                payment.remainingAfter <= 0
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-[#0E33F3]/20 text-[#57A4F2] border border-[#37ABFF]/40"
              }`}
            >
              {payment.remainingAfter <= 0 ? "Settled in Full" : "Installment Paid"}
            </span>
          </div>

          {/* Highlight Amount + Transaction ID */}
          <div className="grid grid-cols-1 gap-3 border-b border-[#3E4C59]/65 px-4 py-4 sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                Amount Paid Now
              </p>
              <p className="mt-1 text-2xl font-bold text-[#57A4F2] tabular-nums">
                {formatMoney(payment.amount, currencySymbol)}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-400">{modeDisplay}</p>
            </div>
            <div className="rounded-xl border border-[#3E4C59]/65 bg-[#0F1B26] p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                <span>Transaction ID / UTR</span>
              </div>
              <p className="mt-1 break-all font-mono text-xs font-semibold text-zinc-100">
                {payment.transactionId || "Not provided"}
              </p>
            </div>
          </div>

          {/* Parties & Breakdown */}
          <div className="space-y-2.5 px-4 py-3.5 text-xs">
            <div className="flex justify-between gap-2 text-zinc-400">
              <span>{debt.direction === "OWED" ? "Paid By" : "Received By"}</span>
              <span className="font-medium text-zinc-100">{user.name}</span>
            </div>
            <div className="flex justify-between gap-2 text-zinc-400">
              <span>{debt.direction === "OWED" ? "Paid To" : "Paid By"}</span>
              <span className="font-medium text-zinc-100">
                {debt.personOrEntity}
                {debt.whatsappNumber ? ` (${debt.whatsappNumber})` : ""}
              </span>
            </div>
            <div className="my-2 border-t border-dashed border-[#3E4C59]/65" />
            <div className="flex justify-between gap-2 text-zinc-400 tabular-nums">
              <span>Total Debt Principal</span>
              <span className="text-zinc-200">
                {formatMoney(debt.totalAmount, currencySymbol)}
              </span>
            </div>
            <div className="flex justify-between gap-2 text-zinc-400 tabular-nums">
              <span>Previously Paid</span>
              <span className="text-zinc-200">
                {formatMoney(previousPaid, currencySymbol)}
              </span>
            </div>
            <div className="flex justify-between gap-2 text-zinc-400 tabular-nums">
              <span>Total Paid To Date ({pct}%)</span>
              <span className="font-medium text-emerald-300">
                {formatMoney(payment.paidTotalAfter, currencySymbol)}
              </span>
            </div>
            <div className="flex justify-between gap-2 pt-1 text-sm font-semibold tabular-nums">
              <span className="text-zinc-200">Remaining Balance</span>
              <span className="text-[#57A4F2]">
                {formatMoney(payment.remainingAfter, currencySymbol)}
              </span>
            </div>
          </div>

          {/* Attached Screenshot Proof */}
          {payment.proofImageDataUrl && (
            <div className="border-t border-[#3E4C59]/65 bg-[#0F1B26] px-4 py-3">
              <p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                Attached UPI / Bank Proof
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={payment.proofImageDataUrl}
                alt="Attached payment proof"
                className="max-h-48 w-auto rounded-xl border border-[#3E4C59]/65 object-contain"
              />
            </div>
          )}

          {/* WhatsApp Status Strip */}
          <div className="border-t border-[#3E4C59]/65 bg-[#0F1B26] px-4 py-2.5 text-[11px]">
            {whatsappStatus === "SENT" ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Receipt sent to {debt.personOrEntity} on WhatsApp.
              </span>
            ) : (
              <span className="text-zinc-400">
                WhatsApp status: {whatsappStatus}
                {delivery?.error || payment.whatsappError
                  ? ` — ${delivery?.error || payment.whatsappError}`
                  : ""}
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {debt.whatsappNumber && onSendWhatsapp && (
            <button
              type="button"
              onClick={() => void onSendWhatsapp(debt)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
            >
              <Send className="h-3.5 w-3.5" />
              {whatsappStatus === "SENT" ? "Resend WhatsApp" : "Send WhatsApp"}
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              downloadDebtPaymentReceiptPdf(
                debt,
                payment,
                currencySymbol,
                user,
                vaultName,
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#3E4C59] bg-white/5 px-3.5 py-2 text-xs font-semibold text-zinc-100 transition hover:border-[#37ABFF]/50 hover:text-[#57A4F2]"
          >
            <Printer className="h-3.5 w-3.5" />
            <FileDown className="h-3.5 w-3.5" />
            Print / Save Bill PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#0E33F3] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2F51FF]"
          >
            Done
          </button>
        </div>
      </div>
    </Modal>
  );
}
