"use client";

import {
  CalendarClock,
  Check,
  CreditCard,
  FileDown,
  Plus,
  Receipt,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { formatMoney } from "@/lib/api";
import { downloadBillInvoice, downloadEmiInvoice } from "@/lib/invoice";
import type { AuthUser, Bill, CategoryItem, Emi } from "@/lib/types";
import { ManageCategoriesModal } from "./ManageCategoriesModal";
import { Modal } from "./Modal";

interface CommitmentsSectionProps {
  emis: Emi[];
  bills: Bill[];
  categories: CategoryItem[];
  currencySymbol: string;
  user: AuthUser;
  vaultName?: string;
  onAddEmi: (payload: Partial<Emi>) => Promise<void>;
  onToggleEmi: (id: string, adjustBalance: boolean) => Promise<void>;
  onDeleteEmi: (id: string) => Promise<void>;
  onAddBill: (payload: Partial<Bill>) => Promise<void>;
  onToggleBill: (id: string, adjustBalance: boolean) => Promise<void>;
  onDeleteBill: (id: string) => Promise<void>;
  onCreateCategory: (payload: {
    name: string;
    type: "EXPENSE" | "BILL";
    icon?: string;
    quickAmount?: number;
  }) => Promise<void>;
  onUpdateCategory: (
    id: string,
    payload: { name?: string; icon?: string; quickAmount?: number },
  ) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
}

export function CommitmentsSection({
  emis,
  bills,
  categories,
  currencySymbol,
  user,
  vaultName,
  onAddEmi,
  onToggleEmi,
  onDeleteEmi,
  onAddBill,
  onToggleBill,
  onDeleteBill,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
}: CommitmentsSectionProps) {
  const billCategories = useMemo(
    () => categories.filter((c) => c.type === "BILL"),
    [categories],
  );

  const [adjustBalance, setAdjustBalance] = useState(true);
  const [emiModalOpen, setEmiModalOpen] = useState(false);
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [manageBillCatsOpen, setManageBillCatsOpen] = useState(false);

  // EMI form
  const [emiTitle, setEmiTitle] = useState("");
  const [lender, setLender] = useState("");
  const [emiAmount, setEmiAmount] = useState("");
  const [totalMonths, setTotalMonths] = useState("");
  const [remainingMonths, setRemainingMonths] = useState("");
  const [emiDueDay, setEmiDueDay] = useState("");

  // Bill form
  const [billTitle, setBillTitle] = useState("");
  const [billCategory, setBillCategory] = useState("");
  const [billAmount, setBillAmount] = useState("");
  const [billDueDay, setBillDueDay] = useState("");
  const [autopay, setAutopay] = useState(false);

  const activeBillCategory =
    billCategory || billCategories[0]?.name || "Utility";

  const totalEmi = emis.reduce((s, e) => s + e.monthlyAmount, 0);
  const totalBills = bills.reduce((s, b) => s + b.amount, 0);

  async function submitEmi(e: React.FormEvent) {
    e.preventDefault();
    if (!emiTitle.trim() || !emiAmount) return;
    await onAddEmi({
      title: emiTitle.trim(),
      lender: lender.trim(),
      monthlyAmount: Number(emiAmount),
      totalMonths: Number(totalMonths) || 12,
      remainingMonths: Number(remainingMonths) || Number(totalMonths) || 12,
      dueDay: Number(emiDueDay) || 5,
    });
    setEmiTitle("");
    setLender("");
    setEmiAmount("");
    setTotalMonths("");
    setRemainingMonths("");
    setEmiDueDay("");
    setEmiModalOpen(false);
  }

  async function submitBill(e: React.FormEvent) {
    e.preventDefault();
    if (!billTitle.trim() || !billAmount) return;
    await onAddBill({
      title: billTitle.trim(),
      category: activeBillCategory,
      amount: Number(billAmount),
      dueDay: Number(billDueDay) || 10,
      autopay,
    });
    setBillTitle("");
    setBillAmount("");
    setBillDueDay("");
    setAutopay(false);
    setBillModalOpen(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#111114] px-5 py-3.5">
        <div className="text-xs text-zinc-400">
          Combined Monthly Fixed Commitments:{" "}
          <strong className="text-sm text-[#d4af37] tabular-nums">
            {formatMoney(totalEmi + totalBills, currencySymbol)}
          </strong>
        </div>
        <label className="flex items-center gap-2 text-xs text-zinc-300">
          <input
            type="checkbox"
            checked={adjustBalance}
            onChange={(e) => setAdjustBalance(e.target.checked)}
            className="h-4 w-4 accent-[#d4af37]"
          />
          Adjust Bank Balance when marking Paid
        </label>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Current EMIs */}
        <section className="rounded-2xl border border-white/10 bg-[#111114] p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#d4af37]/30 bg-[#d4af37]/10 text-[#d4af37]">
                <CreditCard className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-zinc-100">
                  Current EMIs
                </h2>
                <p className="text-xs text-zinc-400 tabular-nums">
                  Monthly total: {formatMoney(totalEmi, currencySymbol)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEmiModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#d4af37] px-3.5 py-2 text-xs font-semibold text-[#09090b] transition hover:bg-[#e5c158]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add EMI
            </button>
          </div>

          {emis.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 bg-[#09090b] p-6 text-center text-xs text-zinc-400">
              No active EMIs recorded.
            </div>
          ) : (
            <div className="space-y-3">
              {emis.map((emi) => {
                const completed = Math.max(
                  0,
                  emi.totalMonths - emi.remainingMonths,
                );
                const progressPct = Math.min(
                  100,
                  Math.round((completed / Math.max(1, emi.totalMonths)) * 100),
                );
                return (
                  <div
                    key={emi._id}
                    className="rounded-xl border border-white/8 bg-[#09090b] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-sm font-semibold text-zinc-100">
                            {emi.title}
                          </h3>
                          {emi.paidCurrentMonth && (
                            <span className="rounded-full border border-[#d4af37]/40 bg-[#d4af37]/15 px-2 py-0.5 text-[10px] font-semibold text-[#d4af37]">
                              PAID
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          {emi.lender || "Lender"} · Due day {emi.dueDay} ·{" "}
                          {emi.remainingMonths} of {emi.totalMonths} months left
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold text-zinc-100 tabular-nums">
                          {formatMoney(emi.monthlyAmount, currencySymbol)}/mo
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-900">
                      <div
                        className="h-full rounded-full bg-[#d4af37] transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-zinc-500 tabular-nums">
                        {progressPct}% tenure complete
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            downloadEmiInvoice(
                              emi,
                              currencySymbol,
                              user,
                              vaultName,
                            )
                          }
                          className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-300 transition hover:border-[#d4af37]/40 hover:text-[#d4af37]"
                          title="Download EMI Invoice"
                        >
                          <FileDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleEmi(emi._id, adjustBalance)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                            emi.paidCurrentMonth
                              ? "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                              : "border border-[#d4af37]/40 bg-[#d4af37]/15 text-[#d4af37] hover:bg-[#d4af37] hover:text-[#09090b]"
                          }`}
                        >
                          <Check className="h-3 w-3" />
                          {emi.paidCurrentMonth ? "Undo Paid" : "Mark Paid"}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEmi(emi._id)}
                          className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-zinc-200"
                          aria-label="Delete EMI"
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

        {/* Current Bills */}
        <section className="rounded-2xl border border-white/10 bg-[#111114] p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#d4af37]/30 bg-[#d4af37]/10 text-[#d4af37]">
                <Receipt className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-zinc-100">
                  Current Bills
                </h2>
                <p className="text-xs text-zinc-400 tabular-nums">
                  Monthly total: {formatMoney(totalBills, currencySymbol)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setManageBillCatsOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-[#d4af37]/50 hover:text-[#d4af37]"
                title="Manage Bill Categories"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Categories</span>
              </button>
              <button
                type="button"
                onClick={() => setBillModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#d4af37] px-3.5 py-2 text-xs font-semibold text-[#09090b] transition hover:bg-[#e5c158]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Bill
              </button>
            </div>
          </div>

          {bills.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 bg-[#09090b] p-6 text-center text-xs text-zinc-400">
              No monthly bills added yet.
            </div>
          ) : (
            <div className="space-y-3">
              {bills.map((bill) => (
                <div
                  key={bill._id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-white/8 bg-[#09090b] p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-semibold text-zinc-100">
                        {bill.title}
                      </h3>
                      <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
                        {bill.category}
                      </span>
                      {bill.autopay && (
                        <span className="rounded bg-[#d4af37]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#d4af37]">
                          AUTOPAY
                        </span>
                      )}
                    </div>
                    <p className="mt-1 flex items-center gap-1 text-xs text-zinc-400">
                      <CalendarClock className="h-3 w-3 text-zinc-500" />
                      Due day {bill.dueDay}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span className="text-sm font-bold text-zinc-100 tabular-nums">
                      {formatMoney(bill.amount, currencySymbol)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          downloadBillInvoice(
                            bill,
                            currencySymbol,
                            user,
                            vaultName,
                          )
                        }
                        className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-300 transition hover:border-[#d4af37]/40 hover:text-[#d4af37]"
                        title="Download Bill Receipt"
                      >
                        <FileDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleBill(bill._id, adjustBalance)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                          bill.paidCurrentMonth
                            ? "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                            : "border border-[#d4af37]/40 bg-[#d4af37]/15 text-[#d4af37] hover:bg-[#d4af37] hover:text-[#09090b]"
                        }`}
                      >
                        <Check className="h-3 w-3" />
                        {bill.paidCurrentMonth ? "Paid" : "Pay"}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBill(bill._id)}
                        className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-zinc-200"
                        aria-label="Delete bill"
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
      </div>

      {/* Add EMI Modal */}
      <Modal
        open={emiModalOpen}
        onClose={() => setEmiModalOpen(false)}
        title="Add Monthly EMI"
        subtitle="Track bike, car, phone, or personal loan EMIs."
      >
        <form onSubmit={submitEmi} autoComplete="off" className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                EMI Title
              </label>
              <input
                type="text"
                required
                autoComplete="off"
                value={emiTitle}
                onChange={(e) => setEmiTitle(e.target.value)}
                placeholder="Bike EMI / Phone EMI"
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Bank / Lender
              </label>
              <input
                type="text"
                autoComplete="off"
                value={lender}
                onChange={(e) => setLender(e.target.value)}
                placeholder="HDFC / Bajaj"
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Monthly Amount ({currencySymbol})
              </label>
              <input
                type="number"
                min="1"
                step="any"
                required
                autoComplete="off"
                placeholder="5000"
                value={emiAmount}
                onChange={(e) => setEmiAmount(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Total Months
              </label>
              <input
                type="number"
                min="1"
                autoComplete="off"
                placeholder="12"
                value={totalMonths}
                onChange={(e) => setTotalMonths(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Left Months
              </label>
              <input
                type="number"
                min="0"
                autoComplete="off"
                placeholder="12"
                value={remainingMonths}
                onChange={(e) => setRemainingMonths(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Due Day of Month (1–31)
            </label>
            <input
              type="number"
              min="1"
              max="31"
              autoComplete="off"
              placeholder="5"
              value={emiDueDay}
              onChange={(e) => setEmiDueDay(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEmiModalOpen(false)}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#d4af37] px-5 py-2.5 text-sm font-semibold text-[#09090b] hover:bg-[#e5c158]"
            >
              Save EMI
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Bill Modal */}
      <Modal
        open={billModalOpen}
        onClose={() => setBillModalOpen(false)}
        title="Add Monthly Bill"
        subtitle="Track electricity, Wi-Fi, rent, mobile recharge & subscriptions."
      >
        <form onSubmit={submitBill} autoComplete="off" className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Bill Title
              </label>
              <input
                type="text"
                required
                autoComplete="off"
                value={billTitle}
                onChange={(e) => setBillTitle(e.target.value)}
                placeholder="Electricity / Wi-Fi / Rent"
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
              />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-zinc-400">
                  Category
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setBillModalOpen(false);
                    setManageBillCatsOpen(true);
                  }}
                  className="text-[11px] font-medium text-[#d4af37] hover:underline"
                >
                  + Manage
                </button>
              </div>
              <select
                value={activeBillCategory}
                onChange={(e) => setBillCategory(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
              >
                {billCategories.map((cat) => (
                  <option key={cat._id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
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
                placeholder="1000"
                value={billAmount}
                onChange={(e) => setBillAmount(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Due Day (1–31)
              </label>
              <input
                type="number"
                min="1"
                max="31"
                autoComplete="off"
                placeholder="10"
                value={billDueDay}
                onChange={(e) => setBillDueDay(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={autopay}
              onChange={(e) => setAutopay(e.target.checked)}
              className="h-4 w-4 accent-[#d4af37]"
            />
            Autopay enabled
          </label>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setBillModalOpen(false)}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#d4af37] px-5 py-2.5 text-sm font-semibold text-[#09090b] hover:bg-[#e5c158]"
            >
              Save Bill
            </button>
          </div>
        </form>
      </Modal>

      <ManageCategoriesModal
        open={manageBillCatsOpen}
        onClose={() => setManageBillCatsOpen(false)}
        type="BILL"
        categories={categories}
        currencySymbol={currencySymbol}
        onCreate={onCreateCategory}
        onUpdate={onUpdateCategory}
        onDelete={onDeleteCategory}
      />
    </div>
  );
}
