import { getStoredUser } from "./api";
import type { PaymentMethod } from "./types";

export interface UsageBucket {
  title: string;
  category: string;
  amount: number;
  paymentMethod: PaymentMethod;
  count: number;
  lastDate: string;
}

export interface UsageEntryInput {
  title?: string;
  category?: string;
  amount: number;
  paymentMethod?: PaymentMethod;
  count?: number;
  date?: string;
  lastDate?: string;
}

export interface SuggestedTitleItem {
  title: string;
  category: string;
  paymentMethod: PaymentMethod;
  count: number;
  lastDate: string;
}

export interface SuggestedAmountChip {
  amount: number;
  count: number;
}

export function makeUsageBucketKey(
  title: string,
  category: string,
  amount: number,
): string {
  return `${title.trim().toLowerCase()}::${category.toLowerCase()}::${amount}`;
}

export function getUserScopedStorageKey(prefix: string): string {
  const userId = getStoredUser()?.id || "default";
  return `${prefix}:${userId}`;
}

export function mergeUsageEntry(
  grouped: Map<string, UsageBucket>,
  entry: UsageEntryInput,
  fallbackCategory: string,
): void {
  const cleanTitle = entry.title?.trim();
  const cleanAmount = Math.round(Number(entry.amount) * 100) / 100;
  if (!cleanTitle || !Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    return;
  }
  const category = entry.category || fallbackCategory;
  const key = makeUsageBucketKey(cleanTitle, category, cleanAmount);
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

export function summarizeEntriesToBuckets(
  entries: UsageEntryInput[],
  fallbackCategory: string,
): UsageBucket[] {
  const grouped = new Map<string, UsageBucket>();
  for (const item of entries) {
    mergeUsageEntry(grouped, item, fallbackCategory);
  }
  return Array.from(grouped.values());
}

export function subscribeUsageStore(
  eventName: string,
  callback: () => void,
): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(eventName, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(eventName, handler);
  };
}

export function readUsageSnapshot(storagePrefix: string): string {
  if (typeof window === "undefined") return "{}";
  try {
    return (
      window.localStorage.getItem(getUserScopedStorageKey(storagePrefix)) || "{}"
    );
  } catch {
    return "{}";
  }
}

export function getServerUsageSnapshot(): string {
  return "{}";
}

export function persistMonthlyUsageBuckets(
  storagePrefix: string,
  eventName: string,
  activeMonth: string,
  buckets: UsageBucket[],
): void {
  if (typeof window === "undefined" || !activeMonth) return;
  try {
    const key = getUserScopedStorageKey(storagePrefix);
    const raw = window.localStorage.getItem(key);
    const parsed: Record<string, UsageBucket[]> = raw
      ? (JSON.parse(raw) as Record<string, UsageBucket[]>)
      : {};
    const nextSerialized = JSON.stringify(buckets);
    if (JSON.stringify(parsed[activeMonth] ?? null) === nextSerialized) {
      return;
    }
    parsed[activeMonth] = buckets;
    window.localStorage.setItem(key, JSON.stringify(parsed));
    window.dispatchEvent(new Event(eventName));
  } catch {
    // ignore localStorage quota or parse errors
  }
}

export function mergeAndRankUsageBuckets(
  activeMonth: string,
  cachedUsageRaw: string,
  currentMonthBuckets: UsageBucket[],
  fallbackCategory: string,
): UsageBucket[] {
  const combined = new Map<string, UsageBucket>();
  try {
    const parsed = JSON.parse(cachedUsageRaw) as Record<string, UsageBucket[]>;
    for (const [monthKey, list] of Object.entries(parsed)) {
      if (monthKey === activeMonth || !Array.isArray(list)) continue;
      for (const bucket of list) {
        mergeUsageEntry(combined, bucket, fallbackCategory);
      }
    }
  } catch {
    // ignore malformed storage
  }

  for (const bucket of currentMonthBuckets) {
    mergeUsageEntry(combined, bucket, fallbackCategory);
  }

  return Array.from(combined.values()).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    const dateCmp = b.lastDate.localeCompare(a.lastDate);
    if (dateCmp !== 0) return dateCmp;
    return b.amount - a.amount;
  });
}

export function getTopUsedTitles(
  buckets: UsageBucket[],
  limit = 5,
): SuggestedTitleItem[] {
  const byTitle = new Map<string, SuggestedTitleItem>();
  for (const b of buckets) {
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
    .slice(0, limit);
}

export function getSuggestedAmountChips(
  buckets: UsageBucket[],
  selectedCategory: string,
  fallbackAmounts: number[],
  limit = 6,
): SuggestedAmountChip[] {
  const byAmount = new Map<
    number,
    {
      amount: number;
      totalCount: number;
      categoryCount: number;
      lastDate: string;
    }
  >();

  for (const b of buckets) {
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

  const learned = Array.from(byAmount.values())
    .sort((a, b) => {
      if (b.categoryCount !== a.categoryCount) {
        return b.categoryCount - a.categoryCount;
      }
      if (b.totalCount !== a.totalCount) return b.totalCount - a.totalCount;
      return b.lastDate.localeCompare(a.lastDate);
    })
    .slice(0, limit)
    .map((item) => ({
      amount: item.amount,
      count: item.totalCount,
    }));

  if (learned.length > 0) return learned;
  return fallbackAmounts.map((amount) => ({ amount, count: 0 }));
}
