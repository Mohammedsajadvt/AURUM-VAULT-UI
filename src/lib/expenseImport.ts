import { getCurrentDateKey } from "./api";
import type { CategoryItem, PaymentMethod } from "./types";

export interface ParsedExpenseDraft {
  id: string;
  selected: boolean;
  title: string;
  category: string;
  amount: number;
  date: string;
  paymentMethod: PaymentMethod;
  note: string;
}

const CATEGORY_KEYWORDS: Array<{ keywords: string[]; match: string[] }> = [
  { keywords: ["petrol", "fuel", "diesel", "hpcl", "bpcl", "iocl", "indian oil", "shell", "bharat petroleum"], match: ["petrol", "fuel"] },
  { keywords: ["bike", "motorbike", "helmet", "tyre", "puncture", "service", "chain", "garage"], match: ["bike", "motorbike"] },
  { keywords: ["tea", "chai", "coffee", "cafe", "bakery", "snack"], match: ["tea", "coffee"] },
  { keywords: ["food", "swiggy", "zomato", "restaurant", "hotel", "dinner", "lunch", "breakfast", "biryani", "mess"], match: ["food", "dining"] },
  { keywords: ["uber", "ola", "rapido", "metro", "train", "bus", "auto", "ticket", "toll"], match: ["travel", "transport"] },
  { keywords: ["amazon", "flipkart", "myntra", "mart", "bazaar", "supermarket", "grocery", "zepto", "blinkit", "instamart"], match: ["shopping", "grocery"] },
  { keywords: ["pharmacy", "medical", "clinic", "hospital", "doctor", "apollo", "medplus", "health"], match: ["health", "medical"] },
];

export function suggestExpenseCategory(
  text: string,
  categories: CategoryItem[],
): string {
  const expenseCats = categories.filter((c) => c.type === "EXPENSE");
  const lower = text.toLowerCase();

  for (const rule of CATEGORY_KEYWORDS) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      const found = expenseCats.find((c) =>
        rule.match.some((m) => c.name.toLowerCase().includes(m)),
      );
      if (found) return found.name;
    }
  }

  for (const cat of expenseCats) {
    if (cat.name.length > 2 && lower.includes(cat.name.toLowerCase())) {
      return cat.name;
    }
  }

  return (
    expenseCats.find((c) => c.name.toLowerCase() === "other")?.name ||
    expenseCats[0]?.name ||
    "Other"
  );
}

function normalizeDate(raw?: string): string {
  if (!raw) return getCurrentDateKey();
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

  const dmy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, "0");
    const month = dmy[2].padStart(2, "0");
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    if (Number(month) >= 1 && Number(month) <= 12 && Number(day) >= 1 && Number(day) <= 31) {
      return `${year}-${month}-${day}`;
    }
  }
  return getCurrentDateKey();
}

function detectPaymentMethod(text: string): PaymentMethod {
  const lower = text.toLowerCase();
  if (/(card|visa|mastercard|rupay|pos|swipe)/i.test(lower)) return "CARD";
  if (/(neft|imps|rtgs|netbanking|bank transfer)/i.test(lower)) return "BANK";
  if (/\bcash\b/i.test(lower)) return "CASH";
  return "UPI";
}

function extractAmount(text: string): number {
  const currencyMatch = text.match(
    /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i,
  );
  if (currencyMatch) {
    return Number(currencyMatch[1].replace(/,/g, "")) || 0;
  }
  const verbMatch = text.match(
    /(?:debited|paid|spent|sent|withdrawn)\s*(?:by|of|for)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  );
  if (verbMatch) {
    return Number(verbMatch[1].replace(/,/g, "")) || 0;
  }
  return 0;
}

function extractTitle(text: string, fallbackCategory: string): string {
  const toMatch = text.match(
    /(?:\bto\b|\bat\b|\bmerchant\b[:\s]+)\s*([A-Za-z0-9][A-Za-z0-9 &._-]{1,36})/i,
  );
  if (toMatch) {
    const cleaned = toMatch[1]
      .replace(/\b(on|via|for|ref|upi|avl|bal)\b.*$/i, "")
      .trim();
    if (cleaned.length >= 2) return cleaned;
  }
  const firstWords = text
    .replace(/(?:₹|rs\.?|inr)\s*[\d,]+(?:\.\d{1,2})?/gi, "")
    .replace(/\d{1,2}[/-]\d{1,2}[/-]\d{2,4}/g, "")
    .replace(/[^A-Za-z0-9 &.-]+/g, " ")
    .trim()
    .split(/\s+/)
    .slice(0, 4)
    .join(" ");
  return firstWords.length >= 2 ? firstWords : `${fallbackCategory} expense`;
}

export function parseSmsExpenses(
  rawText: string,
  categories: CategoryItem[],
): ParsedExpenseDraft[] {
  const blocks = rawText
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const drafts: ParsedExpenseDraft[] = [];
  blocks.forEach((line, idx) => {
    const amount = extractAmount(line);
    if (amount <= 0) return;
    if (/\bcredited\b/i.test(line) && !/\bdebited\b/i.test(line)) return;

    const dateMatch = line.match(
      /(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/,
    );
    const category = suggestExpenseCategory(line, categories);
    const title = extractTitle(line, category);
    drafts.push({
      id: `sms-${idx}-${amount}`,
      selected: true,
      title,
      category,
      amount: Math.round(amount * 100) / 100,
      date: normalizeDate(dateMatch?.[1]),
      paymentMethod: detectPaymentMethod(line),
      note: "Imported from SMS",
    });
  });

  return drafts;
}

function splitCsvRow(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseCsvExpenses(
  csvText: string,
  categories: CategoryItem[],
): ParsedExpenseDraft[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const header = splitCsvRow(lines[0]).map((h) => h.toLowerCase());
  const dateIdx = header.findIndex((h) => h.includes("date"));
  const titleIdx = header.findIndex(
    (h) =>
      h.includes("title") ||
      h.includes("description") ||
      h.includes("narration") ||
      h.includes("particular") ||
      h.includes("merchant") ||
      h.includes("remark"),
  );
  const debitIdx = header.findIndex(
    (h) =>
      h.includes("debit") ||
      h.includes("withdrawal") ||
      h.includes("amount") ||
      h.includes("spent"),
  );
  const categoryIdx = header.findIndex((h) => h.includes("category"));

  if (debitIdx === -1) return [];

  const drafts: ParsedExpenseDraft[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const row = splitCsvRow(lines[i]);
    const rawAmount = row[debitIdx]?.replace(/[₹,\s]/g, "") || "";
    const amount = Math.abs(Number(rawAmount));
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const rawTitle = (titleIdx >= 0 ? row[titleIdx] : "") || "Bank Expense";
    const explicitCat = categoryIdx >= 0 ? row[categoryIdx] : "";
    const matchedExplicit = explicitCat
      ? categories.find(
          (c) =>
            c.type === "EXPENSE" &&
            c.name.toLowerCase() === explicitCat.toLowerCase(),
        )?.name
      : undefined;
    const category =
      matchedExplicit || suggestExpenseCategory(rawTitle, categories);

    drafts.push({
      id: `csv-${i}-${amount}`,
      selected: true,
      title: rawTitle.slice(0, 60),
      category,
      amount: Math.round(amount * 100) / 100,
      date: normalizeDate(dateIdx >= 0 ? row[dateIdx] : undefined),
      paymentMethod: detectPaymentMethod(rawTitle),
      note: "Imported from CSV",
    });
  }

  return drafts;
}

export function extractOdometerKm(note?: string): number | null {
  if (!note) return null;
  const match = note.match(/\bODO\s*:\s*(\d+(?:\.\d+)?)\s*km\b/i);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function mergeOdometerNote(note: string, odometerKm: string): string {
  const cleaned = note
    .replace(/\s*·?\s*\bODO\s*:\s*\d+(?:\.\d+)?\s*km\b/gi, "")
    .trim();
  const parsed = Number(odometerKm);
  if (!Number.isFinite(parsed) || parsed <= 0) return cleaned;
  const tag = `ODO: ${Math.round(parsed)} km`;
  return cleaned ? `${cleaned} · ${tag}` : tag;
}
