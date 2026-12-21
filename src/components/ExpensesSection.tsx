"use client";

import {
  Bike,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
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

const CATEGORY_CHART_PALETTE = [
  "#0E33F3",
  "#57A4F2",
  "#A0CCF8",
  "#37ABFF",
  "#6C7CFF",
  "#38BDF8",
  "#2F51FF",
  "#93C5FD",
];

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
  monthlyBudget?: number;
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

const WEEKDAY_LABELS = ["Mo", "Tu", "We", "Th", "Fri", "Sa", "Su"] as const;

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseDateKey(dateKey: string): Date {
  const parts = dateKey.split("-").map(Number);
  if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  return new Date();
}

function getMondayOfWeek(anchorDate: Date): Date {
  const day = anchorDate.getDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  return new Date(
    anchorDate.getFullYear(),
    anchorDate.getMonth(),
    anchorDate.getDate() + diff,
  );
}

function getDefaultAnchorDateKey(activeMonth: string): string {
  const todayKey = getCurrentDateKey();
  if (todayKey.startsWith(activeMonth)) return todayKey;
  return `${activeMonth}-01`;
}

function formatMonthYearLabel(date: Date): string {
  const month = date.toLocaleDateString("en-US", { month: "long" });
  return `${month} - ${date.getFullYear()}`;
}

function formatReadableDate(dateKey: string): string {
  const parts = dateKey.split("-").map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    return dateKey;
  }
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatPaymentLabel(method: PaymentMethod): string {
  switch (method) {
    case "UPI":
      return "UPI";
    case "CASH":
      return "Cash";
    case "CARD":
      return "Card";
    case "BANK":
      return "Bank Transfer";
  }
}

function polarPoint(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string {
  const start = polarPoint(cx, cy, r, startDeg);
  const end = polarPoint(cx, cy, r, endDeg);
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

interface WeekCalendarCardProps {
  weekAnchorDateKey: string;
  selectedDateKey: string | null;
  activeMonth: string;
  expenseDateSet: Set<string>;
  onShiftWeek: (deltaWeeks: number) => void;
  onSelectDate: (dateKey: string) => void;
  compact?: boolean;
}

function WeekCalendarCard({
  weekAnchorDateKey,
  selectedDateKey,
  activeMonth,
  expenseDateSet,
  onShiftWeek,
  onSelectDate,
  compact = false,
}: WeekCalendarCardProps) {
  const anchorDate = parseDateKey(weekAnchorDateKey);
  const monday = getMondayOfWeek(anchorDate);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + i,
    );
    return {
      date: d,
      key: toDateKey(d),
      dayNum: d.getDate(),
      inActiveMonth: toDateKey(d).startsWith(activeMonth),
    };
  });

  const headerDate = selectedDateKey ? parseDateKey(selectedDateKey) : anchorDate;

  return (
    <div
      className={`rounded-[24px] bg-[#0F1B26] border border-[#3E4C59]/40 shadow-[0_8px_32px_rgba(27,32,37,0.85)] ${
        compact ? "p-3.5" : "p-4 sm:p-5"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onShiftWeek(-1)}
          aria-label="Previous week"
          className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#9BA1A8]/50 text-[#F5F6F7] transition hover:border-[#37ABFF] hover:bg-[#1F2933]"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <span className="text-[14px] font-semibold text-[#F5F6F7]">
          {formatMonthYearLabel(headerDate)}
        </span>

        <button
          type="button"
          onClick={() => onShiftWeek(1)}
          aria-label="Next week"
          className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#9BA1A8]/50 text-[#F5F6F7] transition hover:border-[#37ABFF] hover:bg-[#1F2933]"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            className="py-1.5 text-[12px] font-semibold tracking-[0.02em] text-[#F5F6F7]"
          >
            {label}
          </div>
        ))}
        {weekDays.map((day) => {
          const isSelected = selectedDateKey === day.key;
          const hasEntries = expenseDateSet.has(day.key);
          return (
            <button
              key={day.key}
              type="button"
              onClick={() => onSelectDate(day.key)}
              className={`relative flex h-10 flex-col items-center justify-center rounded-[12px] text-[14px] tabular-nums transition ${
                isSelected
                  ? "bg-[#0E33F3] font-semibold text-white shadow-[0_6px_16px_rgba(14,51,243,0.45)]"
                  : day.inActiveMonth
                    ? "text-[#F5F6F7] hover:bg-[#1F2933]"
                    : "text-[#9BA1A8] hover:bg-[#1F2933]/60"
              }`}
            >
              <span>{day.dayNum}</span>
              {hasEntries && (
                <span
                  className={`mt-0.5 h-1 w-1 rounded-full ${
                    isSelected ? "bg-white" : "bg-[#57A4F2]"
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface BudgetRingHeroProps {
  spentAmount: number;
  budgetAmount: number;
  currencySymbol: string;
  label: string;
}

function BudgetRingHero({
  spentAmount,
  budgetAmount,
  currencySymbol,
  label,
}: BudgetRingHeroProps) {
  const safeBudget = budgetAmount > 0 ? budgetAmount : Math.max(spentAmount, 1);
  const rawPercent = Math.round((spentAmount / safeBudget) * 100);
  const clampedFraction = Math.max(0, Math.min(1, spentAmount / safeBudget));
  const ringRadius = 72;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const dashOffset = ringCircumference * (1 - clampedFraction);

  return (
    <div className="flex flex-col items-center justify-center gap-3.5 text-center">
      <div className="relative flex h-[164px] w-[164px] items-center justify-center">
        <svg
          className="absolute inset-0 h-full w-full -rotate-90"
          viewBox="0 0 164 164"
          aria-hidden="true"
        >
          <circle
            cx="82"
            cy="82"
            r={ringRadius}
            fill="none"
            stroke="#3E4C59"
            strokeOpacity="0.65"
            strokeWidth="12"
          />
          <circle
            cx="82"
            cy="82"
            r={ringRadius}
            fill="none"
            stroke="url(#expenseRingGrad)"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={ringCircumference}
            strokeDashoffset={dashOffset}
          />
          <defs>
            <linearGradient
              id="expenseRingGrad"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#57A4F2" />
              <stop offset="100%" stopColor="#0E33F3" />
            </linearGradient>
          </defs>
        </svg>

        <div
          className="flex h-[120px] w-[120px] items-center justify-center rounded-full px-2 shadow-[0_12px_28px_rgba(29,65,249,0.45)]"
          style={{
            backgroundImage:
              "linear-gradient(210deg, rgb(47, 81, 255) 0%, rgb(14, 51, 243) 100%)",
          }}
        >
          <span className="text-[22px] font-medium leading-tight text-white tabular-nums">
            {formatMoney(spentAmount, currencySymbol)}
          </span>
        </div>
      </div>

      <p className="max-w-[210px] text-[13px] font-semibold leading-[19px] text-[#F5F6F7]">
        {budgetAmount > 0
          ? `You have spent ${rawPercent}% of your budget`
          : label}
      </p>
    </div>
  );
}

interface CategoryBreakdownSlice {
  category: string;
  amount: number;
  percent: number;
  color: string;
}

function buildGaugeSegments(
  slices: CategoryBreakdownSlice[],
  cx: number,
  cy: number,
  radius: number,
  activeCategory: string,
) {
  const startAngle = 180;
  const totalSweep = 180;
  const gapDeg = slices.length > 1 ? 3 : 0;
  const usableSweep = Math.max(20, totalSweep - gapDeg * (slices.length - 1));
  const result: Array<
    CategoryBreakdownSlice & {
      idx: number;
      path: string;
      labelPos: { x: number; y: number };
    }
  > = [];

  let cursor = startAngle;
  for (let idx = 0; idx < slices.length; idx++) {
    const slice = slices[idx];
    const span = (slice.percent / 100) * usableSweep;
    const segStart = cursor;
    const segEnd = cursor + Math.max(4, span);
    cursor = segEnd + gapDeg;
    const midAngle = (segStart + segEnd) / 2;
    const labelPos = polarPoint(cx, cy, radius - 30, midAngle);
    const activeRadius = activeCategory === slice.category ? radius + 3 : radius;
    result.push({
      ...slice,
      idx,
      path: describeArc(cx, cy, activeRadius, segStart, segEnd),
      labelPos,
    });
  }
  return result;
}

function CategoryGaugeChart({
  slices,
  currencySymbol,
  activeCategory,
  onSelectCategory,
}: {
  slices: CategoryBreakdownSlice[];
  currencySymbol: string;
  activeCategory: string;
  onSelectCategory: (cat: string) => void;
}) {
  const cx = 130;
  const cy = 128;
  const radius = 94;
  const segments = useMemo(
    () => buildGaugeSegments(slices, cx, cy, radius, activeCategory),
    [slices, activeCategory],
  );

  if (slices.length === 0) {
    return (
      <div className="rounded-[20px] bg-[#242D35] p-6 text-center text-xs text-[#9BA1A8]">
        Log expenses to view category breakdown.
      </div>
    );
  }

  return (
    <div className="rounded-[20px] bg-[#242D35] p-5 border border-[#3E4C59]/40">
      <div className="flex flex-col items-center">
        <svg
          viewBox="0 0 260 148"
          className="w-full max-w-[260px] overflow-visible"
          role="img"
          aria-label="Expense categories chart"
        >
          {segments.map((seg) => (
            <g
              key={seg.category}
              onClick={() =>
                onSelectCategory(
                  activeCategory === seg.category ? "ALL" : seg.category,
                )
              }
              className="cursor-pointer transition-opacity hover:opacity-90"
            >
              <path
                d={seg.path}
                fill="none"
                stroke={seg.color}
                strokeWidth={activeCategory === seg.category ? 28 : 24}
                strokeLinecap="round"
              />
              {seg.percent >= 7 && (
                <text
                  x={seg.labelPos.x}
                  y={seg.labelPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#B0B8BF"
                  fontSize="12"
                  fontWeight="600"
                >
                  {Math.round(seg.percent)}%
                </text>
              )}
            </g>
          ))}
          <circle
            cx={cx}
            cy={cy - 10}
            r="9"
            fill="#6B7580"
            stroke="#9BA1A8"
            strokeWidth="2"
          />
        </svg>

        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5">
          {slices.map((slice) => {
            const isActive = activeCategory === slice.category;
            return (
              <button
                key={slice.category}
                type="button"
                onClick={() =>
                  onSelectCategory(isActive ? "ALL" : slice.category)
                }
                className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-[13px] transition ${
                  isActive
                    ? "bg-[#0F1B26] text-white ring-1 ring-[#37ABFF]"
                    : "text-[#F5F6F7] hover:bg-[#0F1B26]/60"
                }`}
              >
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.color }}
                />
                <span>{slice.category}</span>
                <span className="text-[11px] text-[#B0B8BF] tabular-nums">
                  {formatMoney(slice.amount, currencySymbol)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ExpensesSection({
  expenses,
  categories,
  currencySymbol,
  activeMonth,
  monthlyBudget = 0,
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
  const [activeSubTab, setActiveSubTab] = useState<"spends" | "categories">(
    "spends",
  );

  const defaultAnchorKey = getDefaultAnchorDateKey(activeMonth);
  const [weekAnchorState, setWeekAnchorState] = useState<{
    month: string;
    key: string;
  }>(() => ({ month: activeMonth, key: defaultAnchorKey }));
  const [selectedDayState, setSelectedDayState] = useState<{
    month: string;
    key: string | null;
  }>(() => ({ month: activeMonth, key: null }));

  const weekAnchorKey =
    weekAnchorState.month === activeMonth
      ? weekAnchorState.key
      : defaultAnchorKey;
  const selectedDayKey =
    selectedDayState.month === activeMonth ? selectedDayState.key : null;

  const setWeekAnchorKey = (updater: string | ((prev: string) => string)) => {
    setWeekAnchorState((prev) => {
      const current = prev.month === activeMonth ? prev.key : defaultAnchorKey;
      const next = typeof updater === "function" ? updater(current) : updater;
      return { month: activeMonth, key: next };
    });
  };

  const setSelectedDayKey = (
    updater: string | null | ((prev: string | null) => string | null),
  ) => {
    setSelectedDayState((prev) => {
      const current = prev.month === activeMonth ? prev.key : null;
      const next = typeof updater === "function" ? updater(current) : updater;
      return { month: activeMonth, key: next };
    });
  };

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
  const [modalWeekAnchor, setModalWeekAnchor] = useState<string>(
    getCurrentDateKey(),
  );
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
  const effectiveDate = date || selectedDayKey || getCurrentDateKey();
  const isOpen = modalOpen || Boolean(externalModalOpen);

  function resetForm() {
    const defaultDate = selectedDayKey || getCurrentDateKey();
    setEditingExpense(null);
    setTitle("");
    setSelectedCategory(expenseCategories[0]?.name || "Other");
    setAmount("");
    setDate(selectedDayKey || "");
    setModalWeekAnchor(defaultDate);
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
    setModalWeekAnchor(item.date);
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

  const expenseDateSet = useMemo(() => {
    const set = new Set<string>();
    for (const e of expenses) {
      if (e.date) set.add(e.date);
    }
    return set;
  }, [expenses]);

  const todayStats = useMemo(() => {
    const todayEntries = expenses.filter((e) => e.date === todayKey);
    return {
      total: todayEntries.reduce((sum, e) => sum + e.amount, 0),
      count: todayEntries.length,
    };
  }, [expenses, todayKey]);

  const monthExpensesTotal = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amount, 0),
    [expenses],
  );

  const filtered = useMemo(() => {
    return expenses.filter((e) => {
      if (todayOnly && e.date !== todayKey) return false;
      if (!todayOnly && selectedDayKey && e.date !== selectedDayKey) {
        return false;
      }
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
  }, [expenses, filterCat, search, todayOnly, todayKey, selectedDayKey]);

  const filteredTotal = filtered.reduce((sum, e) => sum + e.amount, 0);

  const categoryBreakdown = useMemo<CategoryBreakdownSlice[]>(() => {
    const baseEntries = expenses.filter((e) => {
      if (todayOnly && e.date !== todayKey) return false;
      if (!todayOnly && selectedDayKey && e.date !== selectedDayKey) {
        return false;
      }
      return true;
    });
    const totalsByCat = new Map<string, number>();
    let grandTotal = 0;
    for (const item of baseEntries) {
      totalsByCat.set(
        item.category,
        (totalsByCat.get(item.category) ?? 0) + item.amount,
      );
      grandTotal += item.amount;
    }
    if (grandTotal <= 0) return [];
    return [...totalsByCat.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([category, amountValue], index) => ({
        category,
        amount: amountValue,
        percent: (amountValue / grandTotal) * 100,
        color: CATEGORY_CHART_PALETTE[index % CATEGORY_CHART_PALETTE.length],
      }));
  }, [expenses, todayOnly, todayKey, selectedDayKey]);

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
    const latestOdo =
      odoPoints.length > 0 ? odoPoints[odoPoints.length - 1].km : null;
    const distance =
      odoPoints.length >= 2
        ? odoPoints[odoPoints.length - 1].km - odoPoints[0].km
        : 0;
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

  function shiftWeekAnchor(currentKey: string, deltaWeeks: number): string {
    const d = parseDateKey(currentKey);
    const next = new Date(
      d.getFullYear(),
      d.getMonth(),
      d.getDate() + deltaWeeks * 7,
    );
    return toDateKey(next);
  }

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

  const ringDisplayAmount =
    todayOnly || selectedDayKey ? filteredTotal : monthExpensesTotal;

  return (
    <div className="space-y-6 rounded-[28px] bg-[#242D35] p-4 sm:p-6 border border-[#3E4C59]/45 shadow-[0_12px_40px_rgba(15,27,38,0.65)]">
      {/* Top Action Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-[20px] font-semibold tracking-[0.01em] text-[#F5F6F7]">
            Total Expenses
          </h2>
          <p className="mt-0.5 text-xs text-[#B0B8BF]">
            Track daily spending, weekly dates, and category breakdown
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-[12px] border border-[#9BA1A8]/40 bg-[#0F1B26] px-3.5 py-2 text-xs font-medium text-[#F5F6F7] transition hover:border-[#37ABFF]"
          >
            <FileUp className="h-3.5 w-3.5 text-[#57A4F2]" />
            Import SMS / CSV
          </button>
          <button
            type="button"
            onClick={() => setManageCatsOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-[12px] border border-[#9BA1A8]/40 bg-[#0F1B26] px-3.5 py-2 text-xs font-medium text-[#F5F6F7] transition hover:border-[#37ABFF]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#57A4F2]" />
            Categories
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-1.5 rounded-[14px] px-4 py-2 text-xs font-semibold text-white shadow-[0_8px_20px_rgba(29,65,249,0.45)] transition hover:brightness-110"
            style={{
              backgroundImage:
                "linear-gradient(190deg, rgb(47, 81, 255) 0%, rgb(14, 51, 243) 100%)",
            }}
          >
            <Plus className="h-4 w-4" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Hero Row: Week Date Picker + Total Budget Ring (Figma 02-02 / 02-03) */}
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <WeekCalendarCard
            weekAnchorDateKey={weekAnchorKey}
            selectedDateKey={todayOnly ? todayKey : selectedDayKey}
            activeMonth={activeMonth}
            expenseDateSet={expenseDateSet}
            onShiftWeek={(delta) =>
              setWeekAnchorKey((prev) => shiftWeekAnchor(prev, delta))
            }
            onSelectDate={(dayKey) => {
              setTodayOnly(false);
              setWeekAnchorKey(dayKey);
              setSelectedDayKey((prev) => (prev === dayKey ? null : dayKey));
            }}
          />

          {/* Today's Expense & Active Date Quick Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-[#0F1B26] px-4 py-3.5 border border-[#3E4C59]/40">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#3E4C59]/75 text-[#57A4F2]">
                <CalendarDays className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B0B8BF]">
                    Today&apos;s Expense
                  </p>
                  <span className="rounded-full bg-[#1F2933] px-2 py-0.5 text-[10px] text-[#9BA1A8] tabular-nums">
                    {todayKey}
                  </span>
                </div>
                <div className="mt-0.5 flex items-baseline gap-2">
                  <span className="text-lg font-bold text-[#F5F6F7] tabular-nums">
                    {formatMoney(todayStats.total, currencySymbol)}
                  </span>
                  <span className="text-xs text-[#9BA1A8] tabular-nums">
                    {todayStats.count}{" "}
                    {todayStats.count === 1 ? "entry" : "entries"} today
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {selectedDayKey && !todayOnly && (
                <button
                  type="button"
                  onClick={() => setSelectedDayKey(null)}
                  className="rounded-[10px] border border-[#9BA1A8]/40 bg-[#1F2933] px-3 py-1.5 text-xs font-medium text-[#F5F6F7] hover:border-[#37ABFF]"
                >
                  All Month
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedDayKey(null);
                  setTodayOnly((prev) => !prev);
                }}
                aria-pressed={todayOnly}
                className={`inline-flex items-center gap-1.5 rounded-[12px] px-3.5 py-2 text-xs font-semibold transition ${
                  todayOnly
                    ? "bg-[#0E33F3] text-white shadow-[0_6px_16px_rgba(14,51,243,0.45)]"
                    : "border border-[#9BA1A8]/40 bg-[#1F2933] text-[#F5F6F7] hover:border-[#37ABFF]"
                }`}
              >
                <CalendarDays className="h-3.5 w-3.5" />
                {todayOnly ? "Showing Today Only" : "Show Today Only"}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center rounded-[24px] bg-[#0F1B26]/65 py-6 px-4 border border-[#3E4C59]/35 lg:col-span-5">
          <BudgetRingHero
            spentAmount={ringDisplayAmount}
            budgetAmount={monthlyBudget}
            currencySymbol={currencySymbol}
            label={
              todayOnly
                ? "Today's total spend"
                : selectedDayKey
                  ? `Spent on ${formatReadableDate(selectedDayKey)}`
                  : "Total spend this month"
            }
          />
        </div>
      </div>

      {/* Quick Log + Bike Pulse Strip */}
      {(quickPresets.length > 0 || bikeStats.hasEntries) && (
        <div className="space-y-3 rounded-[20px] bg-[#0F1B26] p-4 border border-[#3E4C59]/40">
          {quickPresets.length > 0 && (
            <div>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B0B8BF]">
                  1-Tap Quick Log
                </p>
                {hasLearnedPresets && (
                  <div className="flex items-center gap-1 rounded-full bg-[#1F2933] p-0.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setQuickSortMode("most_used")}
                      className={`rounded-full px-2.5 py-0.5 font-semibold transition ${
                        quickSortMode === "most_used"
                          ? "bg-[#0E33F3] text-white"
                          : "text-[#B0B8BF] hover:text-white"
                      }`}
                    >
                      Most Used
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickSortMode("recent")}
                      className={`rounded-full px-2.5 py-0.5 font-semibold transition ${
                        quickSortMode === "recent"
                          ? "bg-[#0E33F3] text-white"
                          : "text-[#B0B8BF] hover:text-white"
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
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#3E4C59] bg-[#1F2933] px-3 py-1.5 text-xs text-[#F5F6F7] transition hover:border-[#37ABFF] hover:bg-[#242D35]"
                    >
                      <Icon className="h-3.5 w-3.5 text-[#57A4F2]" />
                      <span>{p.title}</span>
                      <span className="font-semibold text-[#57A4F2] tabular-nums">
                        +{formatMoney(p.amount, currencySymbol)}
                      </span>
                      {p.isLearned && p.count ? (
                        <span className="rounded-full bg-[#0E33F3]/25 px-1.5 py-0.5 text-[10px] font-medium text-[#A0CCF8] tabular-nums">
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
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-[#1F2933] px-4 py-2.5 text-xs tabular-nums border border-[#3E4C59]/40">
              <span className="inline-flex items-center gap-2 font-semibold text-[#F5F6F7]">
                <Bike className="h-3.5 w-3.5 text-[#57A4F2]" />
                Bike & Fuel Pulse
              </span>
              <div className="flex flex-wrap items-center gap-4 text-[#B0B8BF]">
                <span>
                  Fuel:{" "}
                  <strong className="text-[#F5F6F7]">
                    {formatMoney(bikeStats.fuelSpend, currencySymbol)}
                  </strong>
                </span>
                <span>
                  Bike & Trips:{" "}
                  <strong className="text-[#F5F6F7]">
                    {formatMoney(bikeStats.bikeSpend, currencySymbol)}
                  </strong>
                </span>
                {bikeStats.latestOdo !== null && (
                  <span>
                    Latest ODO:{" "}
                    <strong className="text-[#57A4F2]">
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
      )}

      {/* Bottom Sheet Panel: Spends | Categories (Figma 02-02 & 02-03) */}
      <div className="rounded-[24px] bg-[#0F1B26] pt-4 pb-6 px-4 sm:px-6 border border-[#3E4C59]/40 shadow-[0_8px_32px_rgba(27,32,37,0.75)]">
        {/* Tab Bar */}
        <div className="grid grid-cols-2 border-b border-[#3E4C59]/65">
          <button
            type="button"
            onClick={() => setActiveSubTab("spends")}
            className={`relative pb-3.5 text-center text-[16px] font-semibold transition ${
              activeSubTab === "spends"
                ? "text-[#F5F6F7]"
                : "text-[#B0B8BF] hover:text-white"
            }`}
          >
            Spends
            {activeSubTab === "spends" && (
              <span className="absolute inset-x-0 bottom-0 h-[4px] rounded-t-full bg-[#1262FB]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab("categories")}
            className={`relative pb-3.5 text-center text-[16px] font-semibold transition ${
              activeSubTab === "categories"
                ? "text-[#F5F6F7]"
                : "text-[#B0B8BF] hover:text-white"
            }`}
          >
            Categories
            {activeSubTab === "categories" && (
              <span className="absolute inset-x-0 bottom-0 h-[4px] rounded-t-full bg-[#1262FB]" />
            )}
          </button>
        </div>

        {/* Category Gauge Chart when Categories tab is active */}
        {activeSubTab === "categories" && (
          <div className="mt-5">
            <CategoryGaugeChart
              slices={categoryBreakdown}
              currencySymbol={currencySymbol}
              activeCategory={filterCat}
              onSelectCategory={setFilterCat}
            />
          </div>
        )}

        {/* Filters & Search */}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setFilterCat("ALL")}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filterCat === "ALL"
                  ? "bg-[#0E33F3] text-white"
                  : "border border-[#3E4C59] bg-[#1F2933] text-[#B0B8BF] hover:border-[#37ABFF] hover:text-white"
              }`}
            >
              All
            </button>
            {expenseCategories.map((cat) => (
              <button
                key={cat._id}
                type="button"
                onClick={() => setFilterCat(cat.name)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  filterCat === cat.name
                    ? "bg-[#0E33F3] text-white"
                    : "border border-[#3E4C59] bg-[#1F2933] text-[#B0B8BF] hover:border-[#37ABFF] hover:text-white"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9BA1A8]" />
            <input
              type="text"
              autoComplete="off"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search expenses..."
              className="w-full rounded-[14px] border border-[#3E4C59] bg-[#1F2933] py-2 pl-9 pr-3 text-xs text-[#F5F6F7] placeholder-[#9BA1A8] outline-none focus:border-[#37ABFF] focus:shadow-[0_0_0_2px_#1890FF33]"
            />
          </div>
        </div>

        {/* Summary Strip */}
        <div className="mt-4 mb-3 flex items-center justify-between text-xs text-[#B0B8BF]">
          <span>
            Showing <strong className="text-[#F5F6F7]">{filtered.length}</strong>{" "}
            entries
          </span>
          <span className="tabular-nums">
            Total:{" "}
            <strong className="text-[#57A4F2]">
              {formatMoney(filteredTotal, currencySymbol)}
            </strong>
          </span>
        </div>

        {/* Expense Entries List (Figma list item/entries) */}
        {filtered.length === 0 ? (
          <div className="rounded-[16px] border border-dashed border-[#3E4C59] bg-[#1F2933]/50 p-8 text-center text-xs text-[#9BA1A8]">
            No expenses found for this filter. Use Quick Log or Add Expense above.
          </div>
        ) : (
          <div className="divide-y divide-[#3E4C59]/40">
            {filtered.map((item) => {
              const Icon = getCategoryIcon(
                iconByCategory[item.category],
                item.category,
              );
              return (
                <div
                  key={item._id}
                  className="flex items-center justify-between gap-3 py-3.5 transition hover:bg-[#1F2933]/35 px-2 rounded-[14px]"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[12px] bg-[#3E4C59] text-[#F5F6F7]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[16px] font-semibold leading-[20px] text-[#F5F6F7]">
                        {item.title}
                      </p>
                      <p className="mt-0.5 truncate text-[13px] leading-[18px] text-[#B0B8BF]">
                        {formatReadableDate(item.date)} · {item.category}
                        {item.note ? ` · ${item.note}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-right">
                      <p className="text-[15px] font-semibold leading-[20px] text-[#F5F6F7] tabular-nums">
                        - {formatMoney(item.amount, currencySymbol)}
                      </p>
                      <p className="mt-0.5 text-[12px] leading-[16px] text-[#B0B8BF]">
                        {formatPaymentLabel(item.paymentMethod)}
                        {item.deductedFromBalance !== false ? " · Synced" : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      aria-label="Edit expense"
                      title="Edit expense"
                      className="rounded-lg border border-[#3E4C59] bg-[#1F2933] p-1.5 text-[#B0B8BF] transition hover:border-[#37ABFF] hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteExpense(item._id)}
                      aria-label="Delete expense"
                      className="rounded-lg p-1.5 text-[#9BA1A8] transition hover:bg-[#1F2933] hover:text-[#EF4E4E]"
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

      {/* Add / Edit Expense Modal (Figma 02-06_add expense_dark) */}
      <Modal
        open={isOpen}
        onClose={closeModal}
        variant="expense"
        title={editingExpense ? "Edit Expense" : "Add Expense"}
      >
        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-5">
          {/* Interactive Week Date Picker inside modal */}
          <WeekCalendarCard
            compact
            weekAnchorDateKey={modalWeekAnchor}
            selectedDateKey={effectiveDate}
            activeMonth={effectiveDate.slice(0, 7)}
            expenseDateSet={expenseDateSet}
            onShiftWeek={(delta) =>
              setModalWeekAnchor((prev) => shiftWeekAnchor(prev, delta))
            }
            onSelectDate={(dayKey) => {
              setDate(dayKey);
              setModalWeekAnchor(dayKey);
            }}
          />

          {/* Expense Title */}
          <div>
            <label className="mb-2 block text-[14px] font-semibold text-[#B0B8BF]">
              Expense Title
            </label>
            <input
              type="text"
              required
              autoComplete="off"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`${activeCategory} expense`}
              className="h-[48px] w-full rounded-[14px] border border-[#3E4C59] bg-[#0F1B26] px-4 text-[15px] text-[#F5F6F7] placeholder-[#9BA1A8] outline-none transition focus:border-[#37ABFF] focus:shadow-[0_0_0_2px_#1890FF33]"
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
                        ? "border-[#37ABFF] bg-[#0E33F3]/25 text-white"
                        : "border-[#3E4C59] bg-[#0F1B26] text-[#B0B8BF] hover:border-[#37ABFF] hover:text-white"
                    }`}
                  >
                    {item.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Amount */}
          <div>
            <label className="mb-2 block text-[14px] font-semibold text-[#B0B8BF]">
              Amount
            </label>
            <div className="relative flex items-center">
              <input
                type="number"
                min="0.01"
                step="any"
                required
                autoComplete="off"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="250"
                className="h-[48px] w-full rounded-[14px] border border-[#3E4C59] bg-[#0F1B26] pl-4 pr-10 text-[15px] text-[#F5F6F7] placeholder-[#9BA1A8] tabular-nums outline-none transition focus:border-[#37ABFF] focus:shadow-[0_0_0_2px_#1890FF33]"
              />
              <span className="pointer-events-none absolute right-4 text-[15px] font-medium text-[#B0B8BF]">
                {currencySymbol}
              </span>
            </div>
            {!editingExpense && suggestedAmounts.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {suggestedAmounts.map((chip) => (
                  <button
                    key={chip.amount}
                    type="button"
                    onClick={() => setAmount(String(chip.amount))}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] tabular-nums transition ${
                      Number(amount) === chip.amount
                        ? "border-[#37ABFF] bg-[#0E33F3]/25 text-white"
                        : "border-[#3E4C59] bg-[#0F1B26] text-[#B0B8BF] hover:border-[#37ABFF] hover:text-white"
                    }`}
                  >
                    <span>+{formatMoney(chip.amount, currencySymbol)}</span>
                    {chip.count > 0 && (
                      <span className="text-[10px] text-[#57A4F2]">
                        {chip.count}×
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Expense Category Cards (Figma 02-06 dashed + tile + blue gradient selected tile) */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[14px] font-semibold text-[#B0B8BF]">
                Expense Category
              </span>
              <button
                type="button"
                onClick={() => {
                  closeModal();
                  setManageCatsOpen(true);
                }}
                className="text-xs font-medium text-[#57A4F2] hover:underline"
              >
                + Customize Categories
              </button>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  closeModal();
                  setManageCatsOpen(true);
                }}
                aria-label="Add or customize categories"
                className="flex h-[56px] w-[56px] shrink-0 items-center justify-center rounded-[16px] border border-dashed border-[#9BA1A8] bg-[#1F2933] text-[#F5F6F7] transition hover:border-[#37ABFF]"
              >
                <Plus className="h-4 w-4" />
              </button>

              {expenseCategories.map((cat) => {
                const Icon = getCategoryIcon(cat.icon, cat.name);
                const active = activeCategory === cat.name;
                return (
                  <button
                    key={cat._id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.name)}
                    style={
                      active
                        ? {
                            backgroundImage:
                              "linear-gradient(210deg, rgb(47, 81, 255) 0%, rgb(14, 51, 243) 100%)",
                          }
                        : undefined
                    }
                    className={`flex h-[56px] items-center gap-2 rounded-[20px] px-4 text-[12px] font-medium transition ${
                      active
                        ? "text-white shadow-[0_8px_20px_rgba(29,65,249,0.5)]"
                        : "bg-[#0F1B26] text-[#F5F6F7] border border-[#3E4C59]/45 hover:border-[#37ABFF]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#B0B8BF]">
                Exact Date
              </label>
              <input
                type="date"
                required
                value={effectiveDate}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (e.target.value) setModalWeekAnchor(e.target.value);
                }}
                className="h-[44px] w-full rounded-[14px] border border-[#3E4C59] bg-[#0F1B26] px-3.5 text-sm text-[#F5F6F7] outline-none focus:border-[#37ABFF]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#B0B8BF]">
                Payment Mode
              </label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
                className="h-[44px] w-full rounded-[14px] border border-[#3E4C59] bg-[#0F1B26] px-3.5 text-sm text-[#F5F6F7] outline-none focus:border-[#37ABFF]"
              >
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
                <option value="BANK">Bank Transfer</option>
              </select>
            </div>
          </div>

          <div
            className={`grid grid-cols-1 gap-4 ${isBikeOrFuelCategory ? "sm:grid-cols-2" : ""}`}
          >
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#B0B8BF]">
                Note (optional)
              </label>
              <input
                type="text"
                autoComplete="off"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Where or with whom..."
                className="h-[44px] w-full rounded-[14px] border border-[#3E4C59] bg-[#0F1B26] px-3.5 text-sm text-[#F5F6F7] placeholder-[#9BA1A8] outline-none focus:border-[#37ABFF]"
              />
            </div>
            {isBikeOrFuelCategory && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#B0B8BF]">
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
                  className="h-[44px] w-full rounded-[14px] border border-[#3E4C59] bg-[#0F1B26] px-3.5 text-sm text-[#F5F6F7] tabular-nums outline-none focus:border-[#37ABFF]"
                />
              </div>
            )}
          </div>

          {editingExpense ? (
            editingExpense.deductedFromBalance !== false && (
              <div className="rounded-[14px] border border-[#37ABFF]/40 bg-[#0F1B26] px-3.5 py-2.5 text-xs text-[#A0CCF8]">
                Bank balance is synced with this expense — changing the amount
                automatically adjusts your bank balance by the difference.
              </div>
            )
          ) : (
            <div className="space-y-2.5">
              <label className="flex items-center gap-2.5 rounded-[14px] border border-[#3E4C59]/60 bg-[#0F1B26] px-3.5 py-2.5 text-xs text-[#F5F6F7]">
                <input
                  type="checkbox"
                  checked={deductFromBalance}
                  onChange={(e) => setDeductFromBalance(e.target.checked)}
                  className="h-4 w-4 accent-[#0E33F3]"
                />
                Deduct this amount from Current Bank Balance automatically
              </label>

              {onCreateSplitDebt && (
                <div className="rounded-[14px] border border-[#3E4C59]/60 bg-[#0F1B26] p-3 space-y-2.5">
                  <label className="flex items-center gap-2.5 text-xs text-[#F5F6F7]">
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
                      className="h-4 w-4 accent-[#0E33F3]"
                    />
                    <Users className="h-3.5 w-3.5 text-[#57A4F2]" />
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
                        className="w-full rounded-[10px] border border-[#3E4C59] bg-[#1F2933] px-3 py-2 text-xs text-[#F5F6F7] outline-none focus:border-[#37ABFF]"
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
                        className="w-full rounded-[10px] border border-[#3E4C59] bg-[#1F2933] px-3 py-2 text-xs text-[#F5F6F7] tabular-nums outline-none focus:border-[#37ABFF]"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            style={{
              backgroundImage:
                "linear-gradient(188deg, rgb(47, 81, 255) 0%, rgb(14, 51, 243) 100%)",
            }}
            className="h-[48px] w-full rounded-[14px] px-5 text-[15px] font-semibold uppercase tracking-wide text-white shadow-[0_10px_24px_rgba(29,65,249,0.5)] transition hover:brightness-110 disabled:opacity-60"
          >
            {submitting
              ? "SAVING..."
              : editingExpense
                ? "UPDATE EXPENSE"
                : "ADD EXPENSE"}
          </button>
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
              className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-xs text-zinc-100 outline-none focus:border-[#37ABFF]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3 py-2 text-xs text-zinc-300 hover:border-[#37ABFF] hover:text-white">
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
                className="rounded-xl border border-[#37ABFF]/50 bg-[#0E33F3]/20 px-3.5 py-2 text-xs font-semibold text-[#57A4F2] transition hover:bg-[#0E33F3] hover:text-white disabled:opacity-50"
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
                    className="h-3.5 w-3.5 accent-[#0E33F3]"
                  />
                  Deduct from Bank Balance
                </label>
              </div>
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {importDrafts.map((draft) => (
                  <div
                    key={draft.id}
                    className="grid grid-cols-12 items-center gap-2 rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] p-2.5 text-xs"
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
                      className="col-span-1 h-4 w-4 accent-[#0E33F3]"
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
                      className="col-span-4 rounded-lg border border-[#3E4C59]/65 bg-[#0F1B26] px-2 py-1 text-zinc-100 outline-none focus:border-[#37ABFF]"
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
                      className="col-span-4 rounded-lg border border-[#3E4C59]/65 bg-[#0F1B26] px-2 py-1 text-zinc-100 outline-none focus:border-[#37ABFF]"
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
                      className="col-span-3 rounded-lg border border-[#3E4C59]/65 bg-[#0F1B26] px-2 py-1 text-right text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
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
              className="rounded-xl border border-[#3E4C59]/65 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/5"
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
              className="rounded-xl bg-[#0E33F3] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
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
