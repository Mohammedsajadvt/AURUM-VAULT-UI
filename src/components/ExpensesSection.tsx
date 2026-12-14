"use client";

import {
  Bike,
  CalendarDays,
  FileUp,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { formatMoney, getCurrentDateKey } from "@/lib/api";
import {
  extractOdometerKm,
  mergeOdometerNote,
  parseCsvExpenses,
  parseSmsExpenses,
  type ParsedExpenseDraft,
} from "@/lib/expenseImport";
import { getCategoryIcon } from "@/lib/icons";
import {
  getServerUsageSnapshot,
  getSuggestedAmountChips,
  getTopUsedTitles,
  makeUsageBucketKey,
  mergeAndRankUsageBuckets,
  persistMonthlyUsageBuckets,
  readUsageSnapshot,
  subscribeUsageStore,
  summarizeEntriesToBuckets,
} from "@/lib/quickUsage";
import type { CategoryItem, Debt, Expense, PaymentMethod } from "@/lib/types";
import { ManageCategoriesModal } from "./ManageCategoriesModal";
import { Modal } from "./Modal";

const EXPENSE_USAGE_STORAGE_PREFIX = "aurum_vault_expense_usage_v1";
const EXPENSE_USAGE_EVENT = "aurum-expense-usage-updated";

interface QuickExpensePreset {
  title: string;
  category: string;
  amount: number;
  icon?: string;
  paymentMethod?: PaymentMethod;
  count?: number;
  lastDate?: string;
  isLearned?: boolean;
}

interface ExpensesSectionProps {
  expenses: Expense[];
  categories: CategoryItem[];
  currencySymbol: string;
  activeMonth: string;
  onAddExpense: (
    payload: Partial<Expense> & { deductFromBalance?: boolean },
  ) => Promise<void>;
  onBatchImportExpenses?: (
    items: Array<Partial<Expense> & { deductFromBalance?: boolean }>,
  ) => Promise<void>;
  onCreateSplitDebt?: (payload: Partial<Debt>) => Promise<void>;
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
  currencySymbol,
  activeMonth,
  onAddExpense,
  onBatchImportExpenses,
  onCreateSplitDebt,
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
  const [quickSortMode, setQuickSortMode] = useState<"most_used" | "recent">(
    "most_used",
  );
  const iconByCategory = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of expenseCategories) {
      map[c.name] = c.icon;
    }
    return map;
  }, [expenseCategories]);

  const cachedUsageRaw = useSyncExternalStore(
    (cb) => subscribeUsageStore(EXPENSE_USAGE_EVENT, cb),
    () => readUsageSnapshot(EXPENSE_USAGE_STORAGE_PREFIX),
    getServerUsageSnapshot,
  );

  const currentMonthBuckets = useMemo(
    () => summarizeEntriesToBuckets(expenses, "Other"),
    [expenses],
  );

  useEffect(() => {
    persistMonthlyUsageBuckets(
      EXPENSE_USAGE_STORAGE_PREFIX,
      EXPENSE_USAGE_EVENT,
      activeMonth,
      currentMonthBuckets,
    );
  }, [activeMonth, currentMonthBuckets]);

  const mergedUsageBuckets = useMemo(() => {
    const base = mergeAndRankUsageBuckets(
      activeMonth,
      cachedUsageRaw,
      currentMonthBuckets,
      "Other",
    );
    if (quickSortMode === "recent") {
      return [...base].sort((a, b) => {
        const dateCmp = b.lastDate.localeCompare(a.lastDate);
        if (dateCmp !== 0) return dateCmp;
        if (b.count !== a.count) return b.count - a.count;
        return b.amount - a.amount;
      });
    }
    return base;
  }, [activeMonth, cachedUsageRaw, currentMonthBuckets, quickSortMode]);

  const quickPresets = useMemo<QuickExpensePreset[]>(() => {
    const learned: QuickExpensePreset[] = mergedUsageBuckets
      .slice(0, 6)
      .map((b) => ({
        title: b.title,
        category: b.category,
        amount: b.amount,
        icon: iconByCategory[b.category],
        paymentMethod: b.paymentMethod,
        count: b.count,
        lastDate: b.lastDate,
        isLearned: true,
      }));

    if (learned.length >= 6) return learned;

    const categoryFallbacks: QuickExpensePreset[] = expenseCategories
      .filter((c) => c.quickAmount > 0)
      .map((c) => ({
        title: c.name,
        category: c.name,
        amount: c.quickAmount,
        icon: c.icon,
        paymentMethod: "UPI",
      }));

    const seen = new Set(
      learned.map((item) =>
        makeUsageBucketKey(item.title, item.category, item.amount),
      ),
    );
    const result = [...learned];
    const targetCount = learned.length > 0 ? 6 : categoryFallbacks.length;

    for (const fallback of categoryFallbacks) {
      if (result.length >= targetCount) break;
      const key = makeUsageBucketKey(
        fallback.title,
        fallback.category,
        fallback.amount,
      );
      if (!seen.has(key)) {
        seen.add(key);
        result.push(fallback);
      }
    }
    return result;
  }, [expenseCategories, iconByCategory, mergedUsageBuckets]);

  const hasLearnedPresets = mergedUsageBuckets.length > 0;

  const [filterCat, setFilterCat] = useState<string>("ALL");
  const [todayOnly, setTodayOnly] = useState(false);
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
  const [odometerKm, setOdometerKm] = useState("");
  const [deductFromBalance, setDeductFromBalance] = useState(true);
  const [splitEnabled, setSplitEnabled] = useState(false);
  const [splitPerson, setSplitPerson] = useState("");
  const [splitAmount, setSplitAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // SMS / CSV Import modal state
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [smsText, setSmsText] = useState("");
  const [importDrafts, setImportDrafts] = useState<ParsedExpenseDraft[]>([]);
  const [importDeductBalance, setImportDeductBalance] = useState(true);
  const [importing, setImporting] = useState(false);

  const activeCategory =
    selectedCategory || expenseCategories[0]?.name || "Other";
  const topUsedTitles = useMemo(
    () => getTopUsedTitles(mergedUsageBuckets, 5),
    [mergedUsageBuckets],
  );
  const suggestedAmounts = useMemo(() => {
    const activeCatItem = expenseCategories.find(
      (c) => c.name === activeCategory,
    );
    const fallback = activeCatItem?.quickAmount
      ? [
          activeCatItem.quickAmount,
          ...[25, 50, 100, 200, 500].filter(
            (n) => n !== activeCatItem.quickAmount,
          ),
        ].slice(0, 5)
      : [25, 50, 100, 200, 500];
    return getSuggestedAmountChips(
      mergedUsageBuckets,
      activeCategory,
      fallback,
      6,
    );
  }, [activeCategory, expenseCategories, mergedUsageBuckets]);
  const isBikeOrFuelCategory = /(bike|petrol|fuel|motorbike)/i.test(
    activeCategory,
  );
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
    setOdometerKm("");
    setDeductFromBalance(true);
    setSplitEnabled(false);
    setSplitPerson("");
    setSplitAmount("");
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
    const parsedOdo = extractOdometerKm(item.note);
    setOdometerKm(parsedOdo ? String(parsedOdo) : "");
    setNote(
      (item.note || "")
        .replace(/\s*·?\s*\bODO\s*:\s*\d+(?:\.\d+)?\s*km\b/gi, "")
        .trim(),
    );
    setDeductFromBalance(item.deductedFromBalance !== false);
    setSplitEnabled(false);
    setSplitPerson("");
    setSplitAmount("");
    setModalOpen(true);
  }

  const todayKey = getCurrentDateKey();

  const todayStats = useMemo(() => {
    const todayEntries = expenses.filter((e) => e.date === todayKey);
    return {
      total: todayEntries.reduce((sum, e) => sum + e.amount, 0),
      count: todayEntries.length,
    };
  }, [expenses, todayKey]);

  const filtered = useMemo(() => {
    return expenses.filter((e) => {
      if (todayOnly && e.date !== todayKey) return false;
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
  }, [expenses, filterCat, search, todayOnly, todayKey]);

  const filteredTotal = filtered.reduce((sum, e) => sum + e.amount, 0);

  const bikeStats = useMemo(() => {
    const vehicleEntries = expenses.filter((e) =>
      /(bike|petrol|fuel|motorbike)/i.test(e.category),
    );
    const fuelSpend = vehicleEntries
      .filter((e) => /(petrol|fuel)/i.test(e.category))
      .reduce((s, e) => s + e.amount, 0);
    const bikeSpend = vehicleEntries
      .filter((e) => /(bike|motorbike)/i.test(e.category))
      .reduce((s, e) => s + e.amount, 0);
    const odoPoints = vehicleEntries
      .map((e) => ({ date: e.date, km: extractOdometerKm(e.note) }))
      .filter((p): p is { date: string; km: number } => p.km !== null)
      .sort((a, b) => a.km - b.km);
    const latestOdo = odoPoints.length > 0 ? odoPoints[odoPoints.length - 1].km : null;
    const distance =
      odoPoints.length >= 2 ? odoPoints[odoPoints.length - 1].km - odoPoints[0].km : 0;
    const costPerKm =
      distance > 0 ? (fuelSpend + bikeSpend) / distance : null;
    return {
      hasEntries: vehicleEntries.length > 0,
      fuelSpend,
      bikeSpend,
      latestOdo,
      distance,
      costPerKm,
    };
  }, [expenses]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !amount) return;
    setSubmitting(true);
    const finalNote = isBikeOrFuelCategory
      ? mergeOdometerNote(note, odometerKm)
      : note.trim();
    try {
      if (editingExpense) {
        await onUpdateExpense(editingExpense._id, {
          title: title.trim(),
          category: activeCategory,
          amount: Number(amount),
          date: effectiveDate,
          paymentMethod,
          note: finalNote,
        });
      } else {
        await onAddExpense({
          title: title.trim(),
          category: activeCategory,
          amount: Number(amount),
          date: effectiveDate,
          paymentMethod,
          note: finalNote,
          deductFromBalance,
        });
        const splitValue = Number(splitAmount);
        if (
          splitEnabled &&
          onCreateSplitDebt &&
          splitPerson.trim() &&
          splitValue > 0
        ) {
          await onCreateSplitDebt({
            personOrEntity: splitPerson.trim(),
            direction: "LENT",
            totalAmount: splitValue,
            paidAmount: 0,
            dueDate: effectiveDate,
            note: `Split from expense: ${title.trim()}`,
          });
        }
      }
      setEditingExpense(null);
      setTitle("");
      setAmount("");
      setNote("");
      setOdometerKm("");
      closeModal();
    } finally {
      setSubmitting(false);
    }
  }

  function handleParseSms() {
    const parsed = parseSmsExpenses(smsText, categories);
    setImportDrafts(parsed);
  }

  async function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseCsvExpenses(text, categories);
    setImportDrafts(parsed);
    e.target.value = "";
  }

  async function handleConfirmImport() {
    const selected = importDrafts.filter((d) => d.selected && d.amount > 0);
    if (selected.length === 0) return;
    setImporting(true);
    try {
      const payloads = selected.map((d) => ({
        title: d.title.trim() || d.category,
        category: d.category,
        amount: d.amount,
        date: d.date,
        paymentMethod: d.paymentMethod,
        note: d.note,
        deductFromBalance: importDeductBalance,
      }));
      if (onBatchImportExpenses) {
        await onBatchImportExpenses(payloads);
      } else {
        for (const item of payloads) {
          await onAddExpense(item);
        }
      }
      setImportDrafts([]);
      setSmsText("");
      setImportModalOpen(false);
    } finally {
      setImporting(false);
    }
  }

  async function handlePreset(preset: QuickExpensePreset) {
    const [yr, mo] = activeMonth.split("-").map(Number);
    const maxDays = yr && mo ? new Date(yr, mo, 0).getDate() : 28;
    const clampedDay = Math.min(new Date().getDate(), maxDays);
    const today = `${activeMonth}-${String(clampedDay).padStart(2, "0")}`;
    await onAddExpense({
      title: preset.title,
      category: preset.category,
      amount: preset.amount,
      date: today,
      paymentMethod: preset.paymentMethod ?? "UPI",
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
              onClick={() => setImportModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-[#d4af37]/50 hover:text-[#d4af37]"
            >
              <FileUp className="h-3.5 w-3.5" />
              Import SMS / CSV
            </button>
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
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                1-Tap Quick Log
              </p>
              {hasLearnedPresets && (
                <div className="flex items-center gap-1 rounded-full border border-white/10 bg-[#09090b] p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setQuickSortMode("most_used")}
                    className={`rounded-full px-2 py-0.5 font-medium transition ${
                      quickSortMode === "most_used"
                        ? "bg-[#d4af37]/20 text-[#d4af37]"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    Most Used
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickSortMode("recent")}
                    className={`rounded-full px-2 py-0.5 font-medium transition ${
                      quickSortMode === "recent"
                        ? "bg-[#d4af37]/20 text-[#d4af37]"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    Recent
                  </button>
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {quickPresets.map((p) => {
                const Icon = getCategoryIcon(
                  p.icon ?? iconByCategory[p.category],
                  p.category,
                );
                const presetKey = makeUsageBucketKey(
                  p.title,
                  p.category,
                  p.amount,
                );
                return (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() => handlePreset(p)}
                    title={
                      p.count
                        ? `Used ${p.count} ${p.count === 1 ? "time" : "times"}${p.lastDate ? ` · Last: ${p.lastDate}` : ""}`
                        : undefined
                    }
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#09090b] px-3 py-1.5 text-xs text-zinc-200 transition hover:border-[#d4af37]/50 hover:text-[#d4af37]"
                  >
                    <Icon className="h-3.5 w-3.5 text-[#d4af37]" />
                    <span>{p.title}</span>
                    <span className="font-semibold text-[#d4af37] tabular-nums">
                      +{formatMoney(p.amount, currencySymbol)}
                    </span>
                    {p.isLearned && p.count ? (
                      <span className="rounded-full bg-[#d4af37]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#d4af37]/90 tabular-nums">
                        {p.count}×
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {bikeStats.hasEntries && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#09090b] px-4 py-2.5 text-xs tabular-nums">
            <span className="inline-flex items-center gap-2 font-medium text-zinc-200">
              <Bike className="h-3.5 w-3.5 text-[#d4af37]" />
              Bike & Fuel Pulse
            </span>
            <div className="flex flex-wrap items-center gap-4 text-zinc-400">
              <span>
                Fuel:{" "}
                <strong className="text-zinc-100">
                  {formatMoney(bikeStats.fuelSpend, currencySymbol)}
                </strong>
              </span>
              <span>
                Bike & Trips:{" "}
                <strong className="text-zinc-100">
                  {formatMoney(bikeStats.bikeSpend, currencySymbol)}
                </strong>
              </span>
              {bikeStats.latestOdo !== null && (
                <span>
                  Latest ODO:{" "}
                  <strong className="text-[#d4af37]">
                    {bikeStats.latestOdo.toLocaleString("en-IN")} km
                  </strong>
                </span>
              )}
              {bikeStats.costPerKm !== null && (
                <span>
                  Running Cost:{" "}
                  <strong className="text-emerald-300">
                    {currencySymbol}
                    {bikeStats.costPerKm.toFixed(2)}/km
                  </strong>{" "}
                  ({bikeStats.distance} km)
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Today Only Expense Value Card */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#d4af37]/30 bg-[#111114] px-5 py-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d4af37]/35 bg-[#d4af37]/10 text-[#d4af37]">
            <CalendarDays className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                Today&apos;s Expense
              </p>
              <span className="rounded-full border border-white/10 bg-[#09090b] px-2 py-0.5 text-[10px] font-medium text-zinc-400 tabular-nums">
                {todayKey}
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-2.5">
              <span className="text-xl font-bold text-[#d4af37] tabular-nums">
                {formatMoney(todayStats.total, currencySymbol)}
              </span>
              <span className="text-xs text-zinc-400 tabular-nums">
                {todayStats.count} {todayStats.count === 1 ? "entry" : "entries"} today
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setTodayOnly((prev) => !prev)}
          aria-pressed={todayOnly}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
            todayOnly
              ? "bg-[#d4af37] text-[#09090b] hover:bg-[#e5c158]"
              : "border border-white/15 bg-[#09090b] text-zinc-200 hover:border-[#d4af37]/50 hover:text-[#d4af37]"
          }`}
        >
          <CalendarDays className="h-3.5 w-3.5" />
          {todayOnly ? "Showing Today Only" : "Show Today Only"}
        </button>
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
              const Icon = getCategoryIcon(
                iconByCategory[item.category],
                item.category,
              );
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
              const Icon = getCategoryIcon(cat.icon, cat.name);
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
              {!editingExpense && topUsedTitles.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {topUsedTitles.map((item) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => {
                        setTitle(item.title);
                        setSelectedCategory(item.category);
                        setPaymentMethod(item.paymentMethod);
                      }}
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] transition ${
                        title.trim().toLowerCase() === item.title.toLowerCase()
                          ? "border-[#d4af37]/60 bg-[#d4af37]/15 text-[#d4af37]"
                          : "border-white/10 bg-[#09090b] text-zinc-400 hover:border-[#d4af37]/40 hover:text-zinc-200"
                      }`}
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              )}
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
              {!editingExpense && suggestedAmounts.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {suggestedAmounts.map((chip) => (
                    <button
                      key={chip.amount}
                      type="button"
                      onClick={() => setAmount(String(chip.amount))}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] tabular-nums transition ${
                        Number(amount) === chip.amount
                          ? "border-[#d4af37]/60 bg-[#d4af37]/15 text-[#d4af37]"
                          : "border-white/10 bg-[#09090b] text-zinc-300 hover:border-[#d4af37]/40 hover:text-[#d4af37]"
                      }`}
                    >
                      <span>+{formatMoney(chip.amount, currencySymbol)}</span>
                      {chip.count > 0 && (
                        <span className="text-[10px] text-[#d4af37]/75">
                          {chip.count}×
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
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

          <div className={`grid grid-cols-1 gap-4 ${isBikeOrFuelCategory ? "sm:grid-cols-2" : ""}`}>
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
            {isBikeOrFuelCategory && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                  Odometer Reading (km, optional)
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  autoComplete="off"
                  value={odometerKm}
                  onChange={(e) => setOdometerKm(e.target.value)}
                  placeholder="e.g. 14520"
                  className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
                />
              </div>
            )}
          </div>

          {editingExpense ? (
            editingExpense.deductedFromBalance !== false && (
              <div className="rounded-xl border border-[#d4af37]/25 bg-[#d4af37]/10 px-3.5 py-2.5 text-xs text-[#f5dfa0]">
                Bank balance is synced with this expense — changing the amount automatically adjusts your bank balance by the difference.
              </div>
            )
          ) : (
            <div className="space-y-2.5">
              <label className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={deductFromBalance}
                  onChange={(e) => setDeductFromBalance(e.target.checked)}
                  className="h-4 w-4 accent-[#d4af37]"
                />
                Deduct this amount from Current Bank Balance automatically
              </label>

              {onCreateSplitDebt && (
                <div className="rounded-xl border border-white/10 bg-[#09090b] p-3 space-y-2.5">
                  <label className="flex items-center gap-2.5 text-xs text-zinc-300">
                    <input
                      type="checkbox"
                      checked={splitEnabled}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setSplitEnabled(checked);
                        if (checked && !splitAmount && Number(amount) > 0) {
                          setSplitAmount(
                            String(Math.round((Number(amount) / 2) * 100) / 100),
                          );
                        }
                      }}
                      className="h-4 w-4 accent-[#d4af37]"
                    />
                    <Users className="h-3.5 w-3.5 text-[#d4af37]" />
                    <span>
                      Split / Paid for someone (auto-log as LENT in Debt & Home)
                    </span>
                  </label>
                  {splitEnabled && (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        type="text"
                        required={splitEnabled}
                        autoComplete="off"
                        value={splitPerson}
                        onChange={(e) => setSplitPerson(e.target.value)}
                        placeholder="Friend / Person name"
                        className="w-full rounded-lg border border-white/10 bg-[#111114] px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#d4af37]"
                      />
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        required={splitEnabled}
                        autoComplete="off"
                        value={splitAmount}
                        onChange={(e) => setSplitAmount(e.target.value)}
                        placeholder={`Recoverable ${currencySymbol}`}
                        className="w-full rounded-lg border border-white/10 bg-[#111114] px-3 py-2 text-xs text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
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

      <Modal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        title="Import UPI / Bank SMS or CSV"
        subtitle="Paste bank/UPI SMS alerts or upload a CSV bank statement to batch-log expenses."
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-zinc-400">
              Paste UPI / Bank SMS Lines
            </label>
            <textarea
              rows={4}
              value={smsText}
              onChange={(e) => setSmsText(e.target.value)}
              placeholder={
                "Paid ₹500 to Barath Petrol via UPI on 10-12-2026\nDebited Rs. 47.00 via UPI to Mini Tea on 10/12/2026"
              }
              className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-xs text-zinc-100 outline-none focus:border-[#d4af37]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-[#09090b] px-3 py-2 text-xs text-zinc-300 hover:border-[#d4af37]/40 hover:text-[#d4af37]">
                <FileUp className="h-3.5 w-3.5" />
                <span>Upload Bank CSV</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvUpload}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={handleParseSms}
                disabled={!smsText.trim()}
                className="rounded-xl border border-[#d4af37]/40 bg-[#d4af37]/15 px-3.5 py-2 text-xs font-semibold text-[#d4af37] transition hover:bg-[#d4af37] hover:text-[#09090b] disabled:opacity-50"
              >
                Parse SMS Text
              </button>
            </div>
          </div>

          {importDrafts.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>
                  Detected{" "}
                  <strong className="text-zinc-100">
                    {importDrafts.filter((d) => d.selected).length}
                  </strong>{" "}
                  / {importDrafts.length} entries
                </span>
                <label className="flex items-center gap-2 text-zinc-300">
                  <input
                    type="checkbox"
                    checked={importDeductBalance}
                    onChange={(e) => setImportDeductBalance(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#d4af37]"
                  />
                  Deduct from Bank Balance
                </label>
              </div>
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {importDrafts.map((draft) => (
                  <div
                    key={draft.id}
                    className="grid grid-cols-12 items-center gap-2 rounded-xl border border-white/8 bg-[#09090b] p-2.5 text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={draft.selected}
                      onChange={(e) =>
                        setImportDrafts((prev) =>
                          prev.map((p) =>
                            p.id === draft.id
                              ? { ...p, selected: e.target.checked }
                              : p,
                          ),
                        )
                      }
                      className="col-span-1 h-4 w-4 accent-[#d4af37]"
                    />
                    <input
                      type="text"
                      value={draft.title}
                      onChange={(e) =>
                        setImportDrafts((prev) =>
                          prev.map((p) =>
                            p.id === draft.id
                              ? { ...p, title: e.target.value }
                              : p,
                          ),
                        )
                      }
                      className="col-span-4 rounded-lg border border-white/10 bg-[#111114] px-2 py-1 text-zinc-100 outline-none focus:border-[#d4af37]"
                    />
                    <select
                      value={draft.category}
                      onChange={(e) =>
                        setImportDrafts((prev) =>
                          prev.map((p) =>
                            p.id === draft.id
                              ? { ...p, category: e.target.value }
                              : p,
                          ),
                        )
                      }
                      className="col-span-4 rounded-lg border border-white/10 bg-[#111114] px-2 py-1 text-zinc-100 outline-none focus:border-[#d4af37]"
                    >
                      {expenseCategories.map((c) => (
                        <option key={c._id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={draft.amount}
                      onChange={(e) =>
                        setImportDrafts((prev) =>
                          prev.map((p) =>
                            p.id === draft.id
                              ? { ...p, amount: Number(e.target.value) || 0 }
                              : p,
                          ),
                        )
                      }
                      className="col-span-3 rounded-lg border border-white/10 bg-[#111114] px-2 py-1 text-right text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setImportModalOpen(false)}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={
                importing ||
                importDrafts.filter((d) => d.selected && d.amount > 0).length ===
                  0
              }
              onClick={handleConfirmImport}
              className="rounded-xl bg-[#d4af37] px-4 py-2 text-xs font-semibold text-[#09090b] transition hover:bg-[#e5c158] disabled:opacity-50"
            >
              {importing
                ? "Importing..."
                : `Import ${importDrafts.filter((d) => d.selected && d.amount > 0).length} Selected`}
            </button>
          </div>
        </div>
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
