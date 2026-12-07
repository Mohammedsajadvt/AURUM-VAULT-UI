"use client";

import {
  Check,
  FileDown,
  HandCoins,
  Home,
  Pencil,
  Plus,
  Scale,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { formatMoney } from "@/lib/api";
import {
  downloadAllowanceInvoice,
  downloadDebtInvoice,
} from "@/lib/invoice";
import type {
  AllowanceFrequency,
  AuthUser,
  Debt,
  HomeAllowance,
} from "@/lib/types";
import { Modal } from "./Modal";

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
  onAddDebt: (payload: Partial<Debt>) => Promise<void>;
  onUpdateDebt: (id: string, payload: Partial<Debt>) => Promise<void>;
  onRepayDebt: (
    id: string,
    amount: number,
    adjustBalance: boolean,
  ) => Promise<void>;
  onDeleteDebt: (id: string) => Promise<void>;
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
  const [allowanceModalOpen, setAllowanceModalOpen] = useState(false);
  const [editingAllowance, setEditingAllowance] =
    useState<HomeAllowance | null>(null);

  // Debt form
  const [personOrEntity, setPersonOrEntity] = useState("");
  const [direction, setDirection] = useState<"OWED" | "LENT">("OWED");
  const [totalAmount, setTotalAmount] = useState("");
  const [paidAmount, setPaidAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [debtNote, setDebtNote] = useState("");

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
    setDebtNote("");
    setDebtModalOpen(false);
  }

  async function submitRepay(e: React.FormEvent) {
    e.preventDefault();
    if (!repayTarget || !repayAmount) return;
    await onRepayDebt(repayTarget._id, Number(repayAmount), adjustBalance);
    setRepayTarget(null);
    setRepayAmount("");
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#111114] px-5 py-3.5">
        <div className="flex flex-wrap gap-4 text-xs text-zinc-400">
          <span>
            Debt You Owe:{" "}
            <strong className="text-[#d4af37] tabular-nums">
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
            <strong className="text-[#d4af37] tabular-nums">
              {formatMoney(totalAllowance, currencySymbol)}
            </strong>
          </span>
        </div>
        <label className="flex items-center gap-2 text-xs text-zinc-300">
          <input
            type="checkbox"
            checked={adjustBalance}
            onChange={(e) => setAdjustBalance(e.target.checked)}
            className="h-4 w-4 accent-[#d4af37]"
          />
          Sync payments with Bank Balance
        </label>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Current Home Allowance (Family Side Help) */}
        <section className="rounded-2xl border border-white/10 bg-[#111114] p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#d4af37]/30 bg-[#d4af37]/10 text-[#d4af37]">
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#d4af37] px-3.5 py-2 text-xs font-semibold text-[#09090b] transition hover:bg-[#e5c158]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Support
            </button>
          </div>

          {homeAllowances.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 bg-[#09090b] p-6 text-center text-xs text-zinc-400">
              No home allowance scheduled for this month.
            </div>
          ) : (
            <div className="space-y-3">
              {homeAllowances.map((item) => (
                <div
                  key={item._id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-white/8 bg-[#09090b] p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-semibold text-zinc-100">
                        {item.recipient}
                      </h3>
                      <span className="rounded bg-[#d4af37]/12 px-1.5 py-0.5 text-[10px] font-medium text-[#d4af37]">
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
                            ? "border border-white/10 bg-white/5 text-zinc-300"
                            : "border border-[#d4af37]/40 bg-[#d4af37]/15 text-[#d4af37] hover:bg-[#d4af37] hover:text-[#09090b]"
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
                        className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-300 transition hover:border-[#d4af37]/40 hover:text-[#d4af37]"
                        title="Download Receipt Invoice"
                      >
                        <FileDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditAllowanceModal(item)}
                        className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-300 transition hover:border-[#d4af37]/40 hover:text-[#d4af37]"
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
        <section className="rounded-2xl border border-white/10 bg-[#111114] p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#d4af37]/30 bg-[#d4af37]/10 text-[#d4af37]">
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#d4af37] px-3.5 py-2 text-xs font-semibold text-[#09090b] transition hover:bg-[#e5c158]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Debt
            </button>
          </div>

          {debts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 bg-[#09090b] p-6 text-center text-xs text-zinc-400">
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
                    className="rounded-xl border border-white/8 bg-[#09090b] p-4"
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
                                ? "bg-[#d4af37]/15 text-[#d4af37]"
                                : "bg-white/10 text-zinc-200"
                            }`}
                          >
                            {debt.direction === "OWED" ? "I OWE" : "OWED TO ME"}
                          </span>
                          {debt.status === "SETTLED" && (
                            <span className="rounded bg-[#d4af37] px-1.5 py-0.5 text-[10px] font-bold text-[#09090b]">
                              COMPLETED
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          {debt.dueDate ? `Target ${debt.dueDate}` : "Flexible (no fixed date)"}
                          {debt.note ? ` · ${debt.note}` : ""}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold text-[#d4af37] tabular-nums">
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
                        className="h-full rounded-full bg-[#d4af37] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-zinc-500 tabular-nums">
                        Paid {formatMoney(debt.paidAmount, currencySymbol)} ({pct}%)
                      </span>
                      <div className="flex items-center gap-2">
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
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-[#d4af37]/40 hover:text-[#d4af37]"
                          title="Download Debt Invoice"
                        >
                          <FileDown className="h-3 w-3" />
                          Invoice
                        </button>
                        {debt.status !== "SETTLED" && (
                          <button
                            type="button"
                            onClick={() => {
                              setRepayTarget(debt);
                              setRepayAmount(String(remaining));
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#d4af37]/40 bg-[#d4af37]/15 px-2.5 py-1 text-xs font-medium text-[#d4af37] transition hover:bg-[#d4af37] hover:text-[#09090b]"
                          >
                            <HandCoins className="h-3 w-3" />
                            Log Payment
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditDebtModal(debt)}
                          className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-300 transition hover:border-[#d4af37]/40 hover:text-[#d4af37]"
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
                    ? "border-[#d4af37] bg-[#d4af37]/15 text-[#d4af37]"
                    : "border-white/10 bg-[#09090b] text-zinc-400"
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
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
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
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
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
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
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
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
              />
            </div>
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
              className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setDebtModalOpen(false);
                setEditingDebt(null);
              }}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#d4af37] px-5 py-2.5 text-sm font-semibold text-[#09090b] hover:bg-[#e5c158]"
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
        subtitle="Record a partial or full settlement."
      >
        <form onSubmit={submitRepay} autoComplete="off" className="space-y-4">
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
              className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setRepayTarget(null)}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#d4af37] px-5 py-2.5 text-sm font-semibold text-[#09090b] hover:bg-[#e5c158]"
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
              className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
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
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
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
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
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
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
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
                  className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
                />
              </div>
            )}
          </div>

          {schedulePreview.length > 0 && (
            <div className="rounded-xl border border-[#d4af37]/25 bg-[#d4af37]/10 px-3.5 py-2.5 text-xs text-[#f5dfa0]">
              <span className="font-semibold text-[#d4af37]">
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
              className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setAllowanceModalOpen(false);
                setEditingAllowance(null);
              }}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#d4af37] px-5 py-2.5 text-sm font-semibold text-[#09090b] hover:bg-[#e5c158]"
            >
              {editingAllowance ? "Update Support" : "Save Support"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
