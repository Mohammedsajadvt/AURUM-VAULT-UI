"use client";

import {
  AlertTriangle,
  Flame,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { formatMoney, getCurrentDateKey } from "@/lib/api";
import { getCategoryIcon } from "@/lib/icons";
import type {
  BudgetSummaryData,
  CategoryItem,
  Expense,
  PaymentMethod,
} from "@/lib/types";
import { ManageCategoriesModal } from "./ManageCategoriesModal";
import { Modal } from "./Modal";

interface ExpensesSectionProps {
  expenses: Expense[];
  categories: CategoryItem[];
  budget?: BudgetSummaryData | null;
  currencySymbol: string;
  activeMonth: string;
  onAddExpense: (
    payload: Partial<Expense> & { deductFromBalance?: boolean },
  ) => Promise<void>;
  onUpdateExpense: (id: string, payload: Partial<Expense>) => Promise<void>;
  onDeleteExpense: (id: string) => Promise<void>;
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
  externalModalOpen?: boolean;
  onCloseExternalModal?: () => void;
}

export function ExpensesSection({
  expenses,
  categories,
  budget,
  currencySymbol,
  activeMonth,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  externalModalOpen,
  onCloseExternalModal,
}: ExpensesSectionProps) {
  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === "EXPENSE"),
    [categories],
  );
  const quickPresets = useMemo(
    () => expenseCategories.filter((c) => c.quickAmount > 0),
    [expenseCategories],
  );
  const iconByCategory = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of expenseCategories) {
      map[c.name] = c.icon;
    }
    return map;
  }, [expenseCategories]);

  const [filterCat, setFilterCat] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [manageCatsOpen, setManageCatsOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("UPI");
  const [note, setNote] = useState("");
  const [deductFromBalance, setDeductFromBalance] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const activeCategory =
    selectedCategory || expenseCategories[0]?.name || "Other";
  const effectiveDate = date || getCurrentDateKey();
  const isOpen = modalOpen || Boolean(externalModalOpen);

  function resetForm() {
    setEditingExpense(null);
    setTitle("");
    setSelectedCategory(expenseCategories[0]?.name || "Other");
    setAmount("");
    setDate("");
    setPaymentMethod("UPI");
    setNote("");
    setDeductFromBalance(true);
  }

  const closeModal = () => {
    setModalOpen(false);
    resetForm();
    onCloseExternalModal?.();
  };

  function openAddModal() {
    resetForm();
    setModalOpen(true);
  }

  function openEditModal(item: Expense) {
    setEditingExpense(item);
    setTitle(item.title);
    setSelectedCategory(item.category);
    setAmount(String(item.amount));
    setDate(item.date);
    setPaymentMethod(item.paymentMethod);
    setNote(item.note || "");
    setDeductFromBalance(item.deductedFromBalance !== false);
    setModalOpen(true);
  }

  const filtered = useMemo(() => {
    return expenses.filter((e) => {
      if (filterCat !== "ALL" && e.category !== filterCat) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          e.title.toLowerCase().includes(q) ||
          e.note.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [expenses, filterCat, search]);

  const filteredTotal = filtered.reduce((sum, e) => sum + e.amount, 0);
  const selectedCatBudget = budget?.categories.find(
    (c) => c.category.toLowerCase() === activeCategory.toLowerCase(),
  );
  const activeFilterCatBudget =
    filterCat !== "ALL"
      ? budget?.categories.find(
          (c) => c.category.toLowerCase() === filterCat.toLowerCase(),
        )
      : undefined;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !amount) return;
    setSubmitting(true);
    try {
      if (editingExpense) {
        await onUpdateExpense(editingExpense._id, {
          title: title.trim(),
          category: activeCategory,
          amount: Number(amount),
          date: effectiveDate,
          paymentMethod,
          note: note.trim(),
        });
      } else {
        await onAddExpense({
          title: title.trim(),
          category: activeCategory,
          amount: Number(amount),
          date: effectiveDate,
          paymentMethod,
          note: note.trim(),
          deductFromBalance,
        });
      }
      setEditingExpense(null);
      setTitle("");
      setAmount("");
      setNote("");
      closeModal();
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePreset(preset: CategoryItem) {
    const [yr, mo] = activeMonth.split("-").map(Number);
    const maxDays = yr && mo ? new Date(yr, mo, 0).getDate() : 28;
    const clampedDay = Math.min(new Date().getDate(), maxDays);
    const today = `${activeMonth}-${String(clampedDay).padStart(2, "0")}`;
    await onAddExpense({
      title: preset.name,
      category: preset.name,
      amount: preset.quickAmount,
      date: today,
      paymentMethod: "UPI",
      note: "Quick log",
      deductFromBalance: true,
    });
  }

  return (
    <div className="space-y-5">
      {/* Header + Dynamic Quick Presets */}
      <div className="rounded-2xl border border-white/10 bg-[#111114] p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">
              Personal Daily Expenses
            </h2>
            <p className="text-xs text-zinc-400">
              Track spending across your custom categories
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setManageCatsOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-[#d4af37]/50 hover:text-[#d4af37]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Categories
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#d4af37] px-4 py-2.5 text-xs font-semibold text-[#09090b] transition hover:bg-[#e5c158]"
            >
              <Plus className="h-4 w-4" />
              Add Expense
            </button>
          </div>
        </div>

        {quickPresets.length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              1-Tap Quick Log
            </p>
            <div className="flex flex-wrap gap-2">
              {quickPresets.map((p) => {
                const Icon = getCategoryIcon(p.icon);
                return (
                  <button
                    key={p._id}
                    type="button"
                    onClick={() => handlePreset(p)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#09090b] px-3 py-1.5 text-xs text-zinc-200 transition hover:border-[#d4af37]/50 hover:text-[#d4af37]"
                  >
                    <Icon className="h-3.5 w-3.5 text-[#d4af37]" />
                    <span>{p.name}</span>
                    <span className="font-semibold text-[#d4af37] tabular-nums">
                      +{formatMoney(p.quickAmount, currencySymbol)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {budget && budget.monthly.effectiveBudget > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#09090b] px-4 py-2.5 text-xs tabular-nums">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-zinc-300">
                <Flame className="h-3.5 w-3.5 text-[#d4af37]" />
                Daily Safe Allowance:{" "}
                <strong className="text-[#d4af37]">
                  {formatMoney(
                    budget.dailyAllowance.safeDailyAllowance,
                    currencySymbol,
                  )}
                  /day
                </strong>
              </span>
              <span className="text-zinc-500">
                Today: {formatMoney(budget.dailyAllowance.spentToday, currencySymbol)}{" "}
                spent
              </span>
            </div>
            <span
              className={
                budget.monthly.status === "OVER_BUDGET"
                  ? "font-semibold text-rose-300"
                  : budget.monthly.status === "NEAR_LIMIT"
                    ? "font-semibold text-[#f5dfa0]"
                    : "text-zinc-400"
              }
            >
              Monthly: {formatMoney(budget.monthly.actualSpent, currencySymbol)} /{" "}
              {formatMoney(budget.monthly.effectiveBudget, currencySymbol)} (
              {budget.monthly.utilizationPercent}%)
            </span>
          </div>
        )}

        {activeFilterCatBudget && activeFilterCatBudget.effectiveLimit > 0 && (
          <div
            className={`mt-3 flex items-center justify-between gap-2 rounded-xl border px-4 py-2 text-xs tabular-nums ${
              activeFilterCatBudget.status === "OVER_BUDGET"
                ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                : activeFilterCatBudget.status === "NEAR_LIMIT"
                  ? "border-[#d4af37]/40 bg-[#d4af37]/10 text-[#f5dfa0]"
                  : "border-white/8 bg-[#09090b] text-zinc-300"
            }`}
          >
            <span className="flex items-center gap-1.5">
              {activeFilterCatBudget.status !== "ON_TRACK" && (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              )}
              {activeFilterCatBudget.category} Budget:{" "}
              {formatMoney(activeFilterCatBudget.actualSpent, currencySymbol)} /{" "}
              {formatMoney(activeFilterCatBudget.effectiveLimit, currencySymbol)} (
              {activeFilterCatBudget.utilizationPercent}%)
            </span>
            <span>
              {activeFilterCatBudget.remaining >= 0
                ? `${formatMoney(activeFilterCatBudget.remaining, currencySymbol)} left`
                : `Over by ${formatMoney(Math.abs(activeFilterCatBudget.remaining), currencySymbol)}`}
            </span>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFilterCat("ALL")}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition ${
              filterCat === "ALL"
                ? "bg-[#d4af37] text-[#09090b]"
                : "border border-white/10 bg-[#111114] text-zinc-300 hover:border-[#d4af37]/40"
            }`}
          >
            All
          </button>
          {expenseCategories.map((cat) => (
            <button
              key={cat._id}
              type="button"
              onClick={() => setFilterCat(cat.name)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                filterCat === cat.name
                  ? "bg-[#d4af37] text-[#09090b]"
                  : "border border-white/10 bg-[#111114] text-zinc-300 hover:border-[#d4af37]/40"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            autoComplete="off"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search expenses..."
            className="w-full rounded-xl border border-white/10 bg-[#111114] py-2 pl-9 pr-3 text-xs text-zinc-100 outline-none focus:border-[#d4af37]"
          />
        </div>
      </div>

      {/* Expense List */}
      <div className="rounded-2xl border border-white/10 bg-[#111114] p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between text-xs text-zinc-400">
          <span>
            Showing <strong className="text-zinc-200">{filtered.length}</strong>{" "}
            entries
          </span>
          <span className="tabular-nums">
            Total:{" "}
            <strong className="text-[#d4af37]">
              {formatMoney(filteredTotal, currencySymbol)}
            </strong>
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-[#09090b] p-8 text-center text-xs text-zinc-400">
            No expenses found for this filter. Use Quick Log or Add Expense above.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((item) => {
              const Icon = getCategoryIcon(iconByCategory[item.category]);
              return (
                <div
                  key={item._id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#09090b] px-4 py-3 transition hover:border-white/15"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d4af37]/25 bg-[#d4af37]/10 text-[#d4af37]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-100">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-zinc-400">
                        {item.category} · {item.date} · {item.paymentMethod}
                        {item.deductedFromBalance !== false ? " · Bank synced" : ""}
                        {item.note ? ` · ${item.note}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="mr-1 text-sm font-semibold text-zinc-100 tabular-nums">
                      -{formatMoney(item.amount, currencySymbol)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      aria-label="Edit expense"
                      title="Edit expense"
                      className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-300 transition hover:border-[#d4af37]/40 hover:text-[#d4af37]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteExpense(item._id)}
                      aria-label="Delete expense"
                      className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-zinc-200"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Expense Modal */}
      <Modal
        open={isOpen}
        onClose={closeModal}
        title={editingExpense ? "Edit Personal Expense" : "Log Personal Expense"}
        subtitle={
          editingExpense
            ? "Update expense category, amount, date, or note."
            : "Pick a category and record your expense."
        }
      >
        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">Category</span>
            <button
              type="button"
              onClick={() => {
                closeModal();
                setManageCatsOpen(true);
              }}
              className="text-xs font-medium text-[#d4af37] hover:underline"
            >
              + Customize Categories
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {expenseCategories.map((cat) => {
              const Icon = getCategoryIcon(cat.icon);
              const active = activeCategory === cat.name;
              return (
                <button
                  key={cat._id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.name)}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                    active
                      ? "border-[#d4af37] bg-[#d4af37]/15 text-[#d4af37]"
                      : "border-white/10 bg-[#09090b] text-zinc-300 hover:border-white/20"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{cat.name}</span>
                </button>
              );
            })}
          </div>

          {selectedCatBudget && selectedCatBudget.effectiveLimit > 0 && (
            <div
              className={`rounded-xl border px-3 py-2 text-[11px] tabular-nums ${
                selectedCatBudget.status === "OVER_BUDGET"
                  ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                  : selectedCatBudget.status === "NEAR_LIMIT"
                    ? "border-[#d4af37]/40 bg-[#d4af37]/10 text-[#f5dfa0]"
                    : "border-white/10 bg-[#09090b] text-zinc-400"
              }`}
            >
              {selectedCatBudget.category} limit:{" "}
              {formatMoney(selectedCatBudget.actualSpent, currencySymbol)} /{" "}
              {formatMoney(selectedCatBudget.effectiveLimit, currencySymbol)} (
              {selectedCatBudget.remaining >= 0
                ? `${formatMoney(selectedCatBudget.remaining, currencySymbol)} remaining`
                : `over by ${formatMoney(Math.abs(selectedCatBudget.remaining), currencySymbol)}`}
              )
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Title
              </label>
              <input
                type="text"
                required
                autoComplete="off"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`${activeCategory} expense`}
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Amount ({currencySymbol})
              </label>
              <input
                type="number"
                min="0.01"
                step="any"
                required
                autoComplete="off"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="250"
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Date
              </label>
              <input
                type="date"
                required
                value={effectiveDate}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Payment Mode
              </label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
              >
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
                <option value="BANK">Bank Transfer</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Note (optional)
            </label>
            <input
              type="text"
              autoComplete="off"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Where or with whom..."
              className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
            />
          </div>

          {editingExpense ? (
            editingExpense.deductedFromBalance !== false && (
              <div className="rounded-xl border border-[#d4af37]/25 bg-[#d4af37]/10 px-3.5 py-2.5 text-xs text-[#f5dfa0]">
                Bank balance is synced with this expense — changing the amount automatically adjusts your bank balance by the difference.
              </div>
            )
          ) : (
            <label className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={deductFromBalance}
                onChange={(e) => setDeductFromBalance(e.target.checked)}
                className="h-4 w-4 accent-[#d4af37]"
              />
              Deduct this amount from Current Bank Balance automatically
            </label>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={closeModal}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#d4af37] px-5 py-2.5 text-sm font-semibold text-[#09090b] transition hover:bg-[#e5c158] disabled:opacity-60"
            >
              {submitting
                ? "Saving..."
                : editingExpense
                  ? "Update Expense"
                  : "Save Expense"}
            </button>
          </div>
        </form>
      </Modal>

      <ManageCategoriesModal
        open={manageCatsOpen}
        onClose={() => setManageCatsOpen(false)}
        type="EXPENSE"
        categories={categories}
        currencySymbol={currencySymbol}
        onCreate={onCreateCategory}
        onUpdate={onUpdateCategory}
        onDelete={onDeleteCategory}
      />
    </div>
  );
}
