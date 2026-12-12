"use client";

import {
  Award,
  Banknote,
  Gift,
  Landmark,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  formatMoney,
  getCurrentDateKey,
  getStoredUser,
} from "@/lib/api";
import type { Earning, PaymentMethod, SavingsGoal } from "@/lib/types";
import { Modal } from "./Modal";

const EARNING_CATEGORIES: Array<{
  name: string;
  icon: typeof Sparkles;
}> = [
  { name: "UPI Cashback", icon: Sparkles },
  { name: "Incentive", icon: Award },
  { name: "Bonus", icon: TrendingUp },
  { name: "Refund", icon: RotateCcw },
  { name: "Freelance", icon: Banknote },
  { name: "Interest", icon: Landmark },
  { name: "Gift", icon: Gift },
  { name: "Other", icon: TrendingUp },
];

interface QuickEarningPreset {
  title: string;
  category: string;
  amount: number;
  paymentMethod?: PaymentMethod;
  count?: number;
  isLearned?: boolean;
}

interface EarningUsageBucket {
  title: string;
  category: string;
  amount: number;
  paymentMethod: PaymentMethod;
  count: number;
  lastDate: string;
}

const DEFAULT_EARNING_PRESETS: QuickEarningPreset[] = [
  {
    title: "GPay Cashback",
    category: "UPI Cashback",
    amount: 15,
    paymentMethod: "UPI",
  },
  {
    title: "PhonePe Cashback",
    category: "UPI Cashback",
    amount: 20,
    paymentMethod: "UPI",
  },
  {
    title: "Paytm Cashback",
    category: "UPI Cashback",
    amount: 10,
    paymentMethod: "UPI",
  },
  {
    title: "CRED Reward",
    category: "UPI Cashback",
    amount: 25,
    paymentMethod: "UPI",
  },
  {
    title: "Incentive",
    category: "Incentive",
    amount: 500,
    paymentMethod: "BANK",
  },
];

const FALLBACK_AMOUNTS_BY_CATEGORY: Record<string, number[]> = {
  "UPI Cashback": [1, 2, 5, 10, 15, 20],
  Incentive: [250, 500, 1000, 2000],
  Bonus: [500, 1000, 2500, 5000],
  Refund: [50, 100, 250, 500],
};

const USAGE_EVENT = "aurum-earning-usage-updated";

function getUsageStorageKey(): string {
  const userId = getStoredUser()?.id || "default";
  return `aurum_vault_earning_usage_v1:${userId}`;
}

function makeBucketKey(title: string, category: string, amount: number): string {
  return `${title.trim().toLowerCase()}::${category.toLowerCase()}::${amount}`;
}

function mergeUsageEntry(
  grouped: Map<string, EarningUsageBucket>,
  entry: {
    title?: string;
    category?: string;
    amount: number;
    paymentMethod?: PaymentMethod;
    count?: number;
    date?: string;
    lastDate?: string;
  },
): void {
  const cleanTitle = entry.title?.trim();
  const cleanAmount = Math.round(Number(entry.amount) * 100) / 100;
  if (!cleanTitle || !Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    return;
  }
  const category = entry.category || "UPI Cashback";
  const key = makeBucketKey(cleanTitle, category, cleanAmount);
  const countDelta = entry.count && entry.count > 0 ? entry.count : 1;
  const entryDate = entry.lastDate ?? entry.date ?? "";
  const existing = grouped.get(key);
  if (!existing) {
    grouped.set(key, {
      title: cleanTitle,
      category,
      amount: cleanAmount,
      paymentMethod: entry.paymentMethod || "UPI",
      count: countDelta,
      lastDate: entryDate,
    });
    return;
  }
  existing.count += countDelta;
  if (entryDate >= existing.lastDate) {
    existing.lastDate = entryDate;
    existing.title = cleanTitle;
    existing.paymentMethod = entry.paymentMethod || existing.paymentMethod;
  }
}

function summarizeEarningsToBuckets(earnings: Earning[]): EarningUsageBucket[] {
  const grouped = new Map<string, EarningUsageBucket>();
  for (const item of earnings) {
    mergeUsageEntry(grouped, item);
  }
  return Array.from(grouped.values());
}

function subscribeUsageStore(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(USAGE_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(USAGE_EVENT, handler);
  };
}

function getUsageSnapshot(): string {
  if (typeof window === "undefined") return "{}";
  try {
    return window.localStorage.getItem(getUsageStorageKey()) || "{}";
  } catch {
    return "{}";
  }
}

function getServerUsageSnapshot(): string {
  return "{}";
}

function getCategoryIcon(category: string) {
  const found = EARNING_CATEGORIES.find(
    (c) => c.name.toLowerCase() === category.toLowerCase(),
  );
  return found?.icon ?? Sparkles;
}

interface EarningsSectionProps {
  earnings: Earning[];
  currentBankBalance: number;
  currencySymbol: string;
  activeMonth: string;
  savingsGoals?: SavingsGoal[];
  onAddEarning: (
    payload: Partial<Earning> & { creditToBalance?: boolean },
  ) => Promise<void>;
  onRouteToGoal?: (
    goalId: string,
    amount: number,
    deductFromBalance: boolean,
  ) => Promise<void>;
  onUpdateEarning: (id: string, payload: Partial<Earning>) => Promise<void>;
  onDeleteEarning: (id: string) => Promise<void>;
  externalModalOpen?: boolean;
  onCloseExternalModal?: () => void;
}

export function EarningsSection({
  earnings,
  currentBankBalance,
  currencySymbol,
  activeMonth,
  savingsGoals = [],
  onAddEarning,
  onRouteToGoal,
  onUpdateEarning,
  onDeleteEarning,
  externalModalOpen,
  onCloseExternalModal,
}: EarningsSectionProps) {
  const [filterCat, setFilterCat] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEarning, setEditingEarning] = useState<Earning | null>(null);

  const [title, setTitle] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("UPI Cashback");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("UPI");
  const [note, setNote] = useState("");
  const [creditToBalance, setCreditToBalance] = useState(true);
  const [routeGoalId, setRouteGoalId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const activeGoals = useMemo(
    () => savingsGoals.filter((g) => g.savedAmount < g.targetAmount),
    [savingsGoals],
  );

  const effectiveDate = date || getCurrentDateKey();
  const isOpen = modalOpen || Boolean(externalModalOpen);

  const cachedUsageRaw = useSyncExternalStore(
    subscribeUsageStore,
    getUsageSnapshot,
    getServerUsageSnapshot,
  );

  const currentMonthBuckets = useMemo(
    () => summarizeEarningsToBuckets(earnings),
    [earnings],
  );

  useEffect(() => {
    if (typeof window === "undefined" || !activeMonth) return;
    try {
      const key = getUsageStorageKey();
      const raw = window.localStorage.getItem(key);
      const parsed: Record<string, EarningUsageBucket[]> = raw
        ? (JSON.parse(raw) as Record<string, EarningUsageBucket[]>)
        : {};
      const nextSerialized = JSON.stringify(currentMonthBuckets);
      if (JSON.stringify(parsed[activeMonth] ?? null) === nextSerialized) {
        return;
      }
      parsed[activeMonth] = currentMonthBuckets;
      window.localStorage.setItem(key, JSON.stringify(parsed));
      window.dispatchEvent(new Event(USAGE_EVENT));
    } catch {
      // ignore localStorage quota or parse errors
    }
  }, [activeMonth, currentMonthBuckets]);

  const mergedUsageBuckets = useMemo(() => {
    const combined = new Map<string, EarningUsageBucket>();
    try {
      const parsed = JSON.parse(cachedUsageRaw) as Record<
        string,
        EarningUsageBucket[]
      >;
      for (const [monthKey, list] of Object.entries(parsed)) {
        if (monthKey === activeMonth || !Array.isArray(list)) continue;
        for (const bucket of list) mergeUsageEntry(combined, bucket);
      }
    } catch {
      // ignore malformed storage
    }

    for (const bucket of currentMonthBuckets) {
      mergeUsageEntry(combined, bucket);
    }

    return Array.from(combined.values()).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      const dateCmp = b.lastDate.localeCompare(a.lastDate);
      if (dateCmp !== 0) return dateCmp;
      return b.amount - a.amount;
    });
  }, [activeMonth, cachedUsageRaw, currentMonthBuckets]);

  const quickPresets = useMemo<QuickEarningPreset[]>(() => {
    const learned: QuickEarningPreset[] = mergedUsageBuckets
      .slice(0, 6)
      .map((b) => ({
        title: b.title,
        category: b.category,
        amount: b.amount,
        paymentMethod: b.paymentMethod,
        count: b.count,
        isLearned: true,
      }));

    if (learned.length >= 6) return learned;

    const seen = new Set(
      learned.map((item) =>
        makeBucketKey(item.title, item.category, item.amount),
      ),
    );
    const result = [...learned];
    const targetCount = learned.length > 0 ? 6 : DEFAULT_EARNING_PRESETS.length;

    for (const fallback of DEFAULT_EARNING_PRESETS) {
      if (result.length >= targetCount) break;
      const key = makeBucketKey(fallback.title, fallback.category, fallback.amount);
      if (!seen.has(key)) {
        seen.add(key);
        result.push(fallback);
      }
    }
    return result;
  }, [mergedUsageBuckets]);

  const hasLearnedPresets = mergedUsageBuckets.length > 0;

  const topUsedTitles = useMemo(() => {
    const byTitle = new Map<
      string,
      {
        title: string;
        category: string;
        paymentMethod: PaymentMethod;
        count: number;
        lastDate: string;
      }
    >();
    for (const b of mergedUsageBuckets) {
      const key = b.title.trim().toLowerCase();
      const existing = byTitle.get(key);
      if (!existing) {
        byTitle.set(key, {
          title: b.title,
          category: b.category,
          paymentMethod: b.paymentMethod,
          count: b.count,
          lastDate: b.lastDate,
        });
      } else {
        existing.count += b.count;
        if (b.lastDate >= existing.lastDate) {
          existing.lastDate = b.lastDate;
          existing.title = b.title;
          existing.category = b.category;
          existing.paymentMethod = b.paymentMethod;
        }
      }
    }
    return Array.from(byTitle.values())
      .sort((a, b) => b.count - a.count || b.lastDate.localeCompare(a.lastDate))
      .slice(0, 5);
  }, [mergedUsageBuckets]);

  const suggestedAmounts = useMemo(() => {
    const byAmount = new Map<
      number,
      {
        amount: number;
        totalCount: number;
        categoryCount: number;
        lastDate: string;
      }
    >();
    for (const b of mergedUsageBuckets) {
      const sameCategory =
        b.category.toLowerCase() === selectedCategory.toLowerCase();
      const existing = byAmount.get(b.amount);
      if (!existing) {
        byAmount.set(b.amount, {
          amount: b.amount,
          totalCount: b.count,
          categoryCount: sameCategory ? b.count : 0,
          lastDate: b.lastDate,
        });
      } else {
        existing.totalCount += b.count;
        if (sameCategory) existing.categoryCount += b.count;
        if (b.lastDate >= existing.lastDate) {
          existing.lastDate = b.lastDate;
        }
      }
    }

    const learnedAmounts = Array.from(byAmount.values())
      .sort((a, b) => {
        if (b.categoryCount !== a.categoryCount) {
          return b.categoryCount - a.categoryCount;
        }
        if (b.totalCount !== a.totalCount) return b.totalCount - a.totalCount;
        return b.lastDate.localeCompare(a.lastDate);
      })
      .slice(0, 6)
      .map((item) => ({
        amount: item.amount,
        count: item.totalCount,
      }));

    if (learnedAmounts.length > 0) return learnedAmounts;

    const defaults =
      FALLBACK_AMOUNTS_BY_CATEGORY[selectedCategory] ?? [10, 20, 50, 100];
    return defaults.map((amt) => ({ amount: amt, count: 0 }));
  }, [mergedUsageBuckets, selectedCategory]);

  function resetForm() {
    setEditingEarning(null);
    setTitle("");
    setSelectedCategory("UPI Cashback");
    setAmount("");
    setDate("");
    setPaymentMethod("UPI");
    setNote("");
    setCreditToBalance(true);
    setRouteGoalId("");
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

  function openEditModal(item: Earning) {
    setEditingEarning(item);
    setTitle(item.title);
    setSelectedCategory(item.category || "UPI Cashback");
    setAmount(String(item.amount));
    setDate(item.date);
    setPaymentMethod(item.paymentMethod);
    setNote(item.note || "");
    setCreditToBalance(item.creditedToBalance !== false);
    setModalOpen(true);
  }

  const filtered = useMemo(() => {
    return earnings.filter((e) => {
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
  }, [earnings, filterCat, search]);

  const filteredTotal = filtered.reduce((sum, e) => sum + e.amount, 0);
  const monthTotal = earnings.reduce((sum, e) => sum + e.amount, 0);

  const parsedAmount = Number(amount) || 0;
  const previewBalance = editingEarning
    ? editingEarning.creditedToBalance !== false
      ? currentBankBalance + (parsedAmount - editingEarning.amount)
      : currentBankBalance
    : creditToBalance
      ? currentBankBalance + parsedAmount
      : currentBankBalance;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !amount) return;
    setSubmitting(true);
    try {
      if (editingEarning) {
        await onUpdateEarning(editingEarning._id, {
          title: title.trim(),
          category: selectedCategory,
          amount: Number(amount),
          date: effectiveDate,
          paymentMethod,
          note: note.trim(),
        });
      } else {
        const numericAmount = Number(amount);
        await onAddEarning({
          title: title.trim(),
          category: selectedCategory,
          amount: numericAmount,
          date: effectiveDate,
          paymentMethod,
          note: note.trim(),
          creditToBalance,
        });
        if (routeGoalId && onRouteToGoal && numericAmount > 0) {
          await onRouteToGoal(routeGoalId, numericAmount, creditToBalance);
        }
      }
      setEditingEarning(null);
      setTitle("");
      setAmount("");
      setNote("");
      closeModal();
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePreset(preset: QuickEarningPreset) {
    const [yr, mo] = activeMonth.split("-").map(Number);
    const maxDays = yr && mo ? new Date(yr, mo, 0).getDate() : 28;
    const clampedDay = Math.min(new Date().getDate(), maxDays);
    const today =
      yr && mo
        ? `${activeMonth}-${String(clampedDay).padStart(2, "0")}`
        : getCurrentDateKey();
    await onAddEarning({
      title: preset.title,
      category: preset.category,
      amount: preset.amount,
      date: today,
      paymentMethod: preset.paymentMethod ?? "UPI",
      note: "Quick earning log",
      creditToBalance: true,
    });
  }

  return (
    <div className="space-y-5">
      {/* Header + Quick Presets */}
      <div className="rounded-2xl border border-white/10 bg-[#111114] p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">
              Earnings, Cashback & Incentives
            </h2>
            <p className="text-xs text-zinc-400">
              Log UPI cashbacks, rewards, incentives, refunds, or extra income — updates your Bank Balance instantly
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 tabular-nums">
              Bank Balance:{" "}
              <strong className="text-emerald-300">
                {formatMoney(currentBankBalance, currencySymbol)}
              </strong>
            </div>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#d4af37] px-4 py-2.5 text-xs font-semibold text-[#09090b] transition hover:bg-[#e5c158]"
            >
              <Plus className="h-4 w-4" />
              Add Earning
            </button>
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              1-Tap Cashback & Incentive Log (Credits Bank Balance Now)
            </p>
            {hasLearnedPresets && (
              <span className="text-[11px] text-emerald-300/80">
                Ranked by most-used amounts
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {quickPresets.map((p) => {
              const Icon = getCategoryIcon(p.category);
              const presetKey = `${p.title.toLowerCase()}::${p.category.toLowerCase()}::${p.amount}`;
              return (
                <button
                  key={presetKey}
                  type="button"
                  onClick={() => handlePreset(p)}
                  title={
                    p.count
                      ? `Used ${p.count} ${p.count === 1 ? "time" : "times"}`
                      : undefined
                  }
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#09090b] px-3 py-1.5 text-xs text-zinc-200 transition hover:border-emerald-400/50 hover:text-emerald-300"
                >
                  <Icon className="h-3.5 w-3.5 text-emerald-400" />
                  <span>{p.title}</span>
                  <span className="font-semibold text-emerald-300 tabular-nums">
                    +{formatMoney(p.amount, currencySymbol)}
                  </span>
                  {p.isLearned && p.count ? (
                    <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300/90 tabular-nums">
                      {p.count}×
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#09090b] px-4 py-2.5 text-xs tabular-nums">
          <span className="text-zinc-300">
            Total Earned This Month:{" "}
            <strong className="text-emerald-300">
              +{formatMoney(monthTotal, currencySymbol)}
            </strong>
          </span>
          <span className="text-zinc-400">
            {earnings.length} {earnings.length === 1 ? "entry" : "entries"} logged
          </span>
        </div>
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
          {EARNING_CATEGORIES.map((cat) => (
            <button
              key={cat.name}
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
            placeholder="Search earnings..."
            className="w-full rounded-xl border border-white/10 bg-[#111114] py-2 pl-9 pr-3 text-xs text-zinc-100 outline-none focus:border-[#d4af37]"
          />
        </div>
      </div>

      {/* Earnings List */}
      <div className="rounded-2xl border border-white/10 bg-[#111114] p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between text-xs text-zinc-400">
          <span>
            Showing <strong className="text-zinc-200">{filtered.length}</strong>{" "}
            entries
          </span>
          <span className="tabular-nums">
            Total:{" "}
            <strong className="text-emerald-300">
              +{formatMoney(filteredTotal, currencySymbol)}
            </strong>
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-[#09090b] p-8 text-center text-xs text-zinc-400">
            No earnings logged yet for this filter. Use 1-Tap Cashback or Add Earning above.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((item) => {
              const Icon = getCategoryIcon(item.category);
              return (
                <div
                  key={item._id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#09090b] px-4 py-3 transition hover:border-white/15"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-100">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-zinc-400">
                        {item.category} · {item.date} · {item.paymentMethod}
                        {item.creditedToBalance !== false
                          ? " · Bank synced"
                          : ""}
                        {item.note ? ` · ${item.note}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="mr-1 text-sm font-semibold text-emerald-300 tabular-nums">
                      +{formatMoney(item.amount, currencySymbol)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      aria-label="Edit earning"
                      title="Edit earning"
                      className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-300 transition hover:border-[#d4af37]/40 hover:text-[#d4af37]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEarning(item._id)}
                      aria-label="Delete earning"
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

      {/* Add / Edit Earning Modal */}
      <Modal
        open={isOpen}
        onClose={closeModal}
        title={
          editingEarning
            ? "Edit Earning / Cashback"
            : "Log Earning / Cashback"
        }
        subtitle={
          editingEarning
            ? "Update source, amount, date, or note."
            : "Record UPI cashback, incentives, refunds, or extra income and update your Bank Balance."
        }
      >
        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          <div>
            <span className="mb-2 block text-xs font-medium text-zinc-400">
              Earning Type
            </span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {EARNING_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const active = selectedCategory === cat.name;
                return (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => setSelectedCategory(cat.name)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                      active
                        ? "border-emerald-400 bg-emerald-500/15 text-emerald-300"
                        : "border-white/10 bg-[#09090b] text-zinc-300 hover:border-white/20"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Source / Title
              </label>
              <input
                type="text"
                required
                autoComplete="off"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="GPay Scratch Card / Office Incentive"
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
              />
              {!editingEarning && topUsedTitles.length > 0 && (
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
                          ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-300"
                          : "border-white/10 bg-[#09090b] text-zinc-400 hover:border-emerald-400/40 hover:text-zinc-200"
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
                placeholder="50"
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
              />
              {!editingEarning && suggestedAmounts.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {suggestedAmounts.map((chip) => (
                    <button
                      key={chip.amount}
                      type="button"
                      onClick={() => setAmount(String(chip.amount))}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] tabular-nums transition ${
                        Number(amount) === chip.amount
                          ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-300"
                          : "border-white/10 bg-[#09090b] text-zinc-300 hover:border-emerald-400/40 hover:text-emerald-300"
                      }`}
                    >
                      <span>+{formatMoney(chip.amount, currencySymbol)}</span>
                      {chip.count > 0 && (
                        <span className="text-[10px] text-emerald-300/75">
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
                Received Via
              </label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
              >
                <option value="UPI">UPI</option>
                <option value="BANK">Bank Transfer</option>
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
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
              placeholder="App name, offer, or incentive details..."
              className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
            />
          </div>

          {editingEarning ? (
            editingEarning.creditedToBalance !== false && (
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200 tabular-nums">
                Bank balance is synced — updating amount adjusts Bank Balance right now to{" "}
                <strong>{formatMoney(previewBalance, currencySymbol)}</strong>.
              </div>
            )
          ) : (
            <>
              <label className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={creditToBalance}
                  onChange={(e) => setCreditToBalance(e.target.checked)}
                  className="h-4 w-4 accent-[#d4af37]"
                />
                Add this amount to Current Bank Balance automatically
              </label>
              {activeGoals.length > 0 && onRouteToGoal && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                    Route to Savings Goal (optional)
                  </label>
                  <select
                    value={routeGoalId}
                    onChange={(e) => setRouteGoalId(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
                  >
                    <option value="">None — Keep in Bank Balance</option>
                    {activeGoals.map((g) => (
                      <option key={g._id} value={g._id}>
                        {g.title} ({formatMoney(g.savedAmount, currencySymbol)} /{" "}
                        {formatMoney(g.targetAmount, currencySymbol)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {creditToBalance && parsedAmount > 0 && !routeGoalId && (
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200 tabular-nums">
                  New Bank Balance Preview:{" "}
                  {formatMoney(currentBankBalance, currencySymbol)} +{" "}
                  {formatMoney(parsedAmount, currencySymbol)} ={" "}
                  <strong className="text-emerald-300">
                    {formatMoney(previewBalance, currencySymbol)}
                  </strong>
                </div>
              )}
            </>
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
                : editingEarning
                  ? "Update Earning"
                  : "Save & Credit Balance"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
