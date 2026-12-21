"use client";

import {
  Calculator,
  CalendarClock,
  CalendarDays,
  Check,
  CreditCard,
  FileDown,
  History,
  List,
  Pencil,
  Plus,
  Receipt,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { formatMoney } from "@/lib/api";
import { downloadBillInvoice, downloadEmiInvoice } from "@/lib/invoice";
import type {
  AuthUser,
  Bill,
  CategoryItem,
  Emi,
  IntelligenceData,
  LoanAnalytics,
} from "@/lib/types";
import { ManageCategoriesModal } from "./ManageCategoriesModal";
import { Modal } from "./Modal";

interface CommitmentsSectionProps {
  emis: Emi[];
  bills: Bill[];
  categories: CategoryItem[];
  currencySymbol: string;
  user: AuthUser;
  vaultName?: string;
  activeMonth?: string;
  salaryDay?: number;
  salaryIsFlexible?: boolean;
  salaryCreditedThisMonth?: boolean;
  currentSalary?: number;
  debtManager?: IntelligenceData["debtManager"];
  onAddEmi: (payload: Partial<Emi>) => Promise<void>;
  onUpdateEmi: (id: string, payload: Partial<Emi>) => Promise<void>;
  onToggleEmi: (id: string, adjustBalance: boolean) => Promise<void>;
  onDeleteEmi: (id: string) => Promise<void>;
  onAddBill: (payload: Partial<Bill>) => Promise<void>;
  onUpdateBill: (id: string, payload: Partial<Bill>) => Promise<void>;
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

function simulateCustomPayoff(
  principal: number,
  monthlyPayment: number,
  annualRate: number,
): { months: number; totalInterest: number } {
  if (principal <= 0 || monthlyPayment <= 0) return { months: 0, totalInterest: 0 };
  const r = annualRate / 1200;
  if (r <= 0) {
    return { months: Math.ceil(principal / monthlyPayment), totalInterest: 0 };
  }
  let balance = principal;
  let totalInterest = 0;
  let months = 0;
  while (balance > 0.5 && months < 360) {
    const interest = balance * r;
    if (monthlyPayment <= interest) return { months: 360, totalInterest: Math.round(totalInterest) };
    balance -= Math.min(balance, monthlyPayment - interest);
    totalInterest += interest;
    months += 1;
  }
  return { months, totalInterest: Math.round(totalInterest) };
}

export function CommitmentsSection({
  emis,
  bills,
  categories,
  currencySymbol,
  user,
  vaultName,
  activeMonth,
  salaryDay = 5,
  salaryIsFlexible = true,
  salaryCreditedThisMonth = false,
  currentSalary = 0,
  debtManager,
  onAddEmi,
  onUpdateEmi,
  onToggleEmi,
  onDeleteEmi,
  onAddBill,
  onUpdateBill,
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
  const [viewMode, setViewMode] = useState<"LIST" | "CALENDAR">("LIST");
  const [emiModalOpen, setEmiModalOpen] = useState(false);
  const [editingEmi, setEditingEmi] = useState<Emi | null>(null);
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [manageBillCatsOpen, setManageBillCatsOpen] = useState(false);
  const [simulatorLoan, setSimulatorLoan] = useState<LoanAnalytics | null>(null);
  const [extraMonthly, setExtraMonthly] = useState("2000");
  const [historyEmiId, setHistoryEmiId] = useState<string | null>(null);

  // EMI form
  const [emiTitle, setEmiTitle] = useState("");
  const [lender, setLender] = useState("");
  const [emiAmount, setEmiAmount] = useState("");
  const [totalMonths, setTotalMonths] = useState("");
  const [remainingMonths, setRemainingMonths] = useState("");
  const [emiDueDay, setEmiDueDay] = useState("");
  const [interestRateAnnual, setInterestRateAnnual] = useState("");
  const [principalAmount, setPrincipalAmount] = useState("");

  const loanById = useMemo(
    () => new Map((debtManager?.loans ?? []).map((l) => [l.id, l])),
    [debtManager],
  );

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

  const calendarMeta = useMemo(() => {
    const monthKey = activeMonth || new Date().toISOString().slice(0, 7);
    const [year, month] = monthKey.split("-").map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();
    const firstWeekday = new Date(year, month - 1, 1).getDay();
    const label = new Date(year, month - 1, 1).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
    return { daysInMonth, firstWeekday, label };
  }, [activeMonth]);

  const flexibleBills = useMemo(
    () => bills.filter((b) => !b.dueDay || b.dueDay <= 0),
    [bills],
  );

  function openAddEmiModal() {
    setEditingEmi(null);
    setEmiTitle("");
    setLender("");
    setEmiAmount("");
    setTotalMonths("");
    setRemainingMonths("");
    setEmiDueDay("");
    setInterestRateAnnual("");
    setPrincipalAmount("");
    setEmiModalOpen(true);
  }

  function openEditEmiModal(emi: Emi) {
    setEditingEmi(emi);
    setEmiTitle(emi.title);
    setLender(emi.lender || "");
    setEmiAmount(String(emi.monthlyAmount));
    setTotalMonths(String(emi.totalMonths));
    setRemainingMonths(String(emi.remainingMonths));
    setEmiDueDay(String(emi.dueDay));
    setInterestRateAnnual(
      emi.interestRateAnnual ? String(emi.interestRateAnnual) : "",
    );
    setPrincipalAmount(emi.principalAmount ? String(emi.principalAmount) : "");
    setEmiModalOpen(true);
  }

  function openAddBillModal() {
    setEditingBill(null);
    setBillTitle("");
    setBillCategory(billCategories[0]?.name || "Utility");
    setBillAmount("");
    setBillDueDay("");
    setAutopay(false);
    setBillModalOpen(true);
  }

  function openEditBillModal(bill: Bill) {
    setEditingBill(bill);
    setBillTitle(bill.title);
    setBillCategory(bill.category);
    setBillAmount(String(bill.amount));
    setBillDueDay(bill.dueDay > 0 ? String(bill.dueDay) : "");
    setAutopay(Boolean(bill.autopay));
    setBillModalOpen(true);
  }

  async function submitEmi(e: React.FormEvent) {
    e.preventDefault();
    if (!emiTitle.trim() || emiAmount === "") return;
    const payload: Partial<Emi> = {
      title: emiTitle.trim(),
      lender: lender.trim(),
      monthlyAmount: Number(emiAmount),
      totalMonths: Number(totalMonths) || 12,
      remainingMonths:
        remainingMonths !== ""
          ? Number(remainingMonths)
          : Number(totalMonths) || 12,
      dueDay: Number(emiDueDay) || 5,
      interestRateAnnual: Number(interestRateAnnual) || 0,
      principalAmount: Number(principalAmount) || 0,
    };
    if (editingEmi) {
      await onUpdateEmi(editingEmi._id, payload);
    } else {
      await onAddEmi(payload);
    }
    setEditingEmi(null);
    setEmiTitle("");
    setLender("");
    setEmiAmount("");
    setTotalMonths("");
    setRemainingMonths("");
    setEmiDueDay("");
    setInterestRateAnnual("");
    setPrincipalAmount("");
    setEmiModalOpen(false);
  }

  async function submitBill(e: React.FormEvent) {
    e.preventDefault();
    if (!billTitle.trim() || billAmount === "") return;
    const payload: Partial<Bill> = {
      title: billTitle.trim(),
      category: activeBillCategory,
      amount: Number(billAmount),
      dueDay: billDueDay.trim()
        ? Math.min(31, Math.max(0, Number(billDueDay) || 0))
        : 0,
      autopay,
    };
    if (editingBill) {
      await onUpdateBill(editingBill._id, payload);
    } else {
      await onAddBill(payload);
    }
    setEditingBill(null);
    setBillTitle("");
    setBillAmount("");
    setBillDueDay("");
    setAutopay(false);
    setBillModalOpen(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400">
          <span>
            Combined Monthly Fixed Commitments:{" "}
            <strong className="text-sm text-[#57A4F2] tabular-nums">
              {formatMoney(totalEmi + totalBills, currencySymbol)}
            </strong>
          </span>
          {debtManager && debtManager.totalLoanOutstanding > 0 && (
            <span>
              Total Loan Principal Left:{" "}
              <strong className="text-sm text-zinc-100 tabular-nums">
                {formatMoney(debtManager.totalLoanOutstanding, currencySymbol)}
              </strong>{" "}
              <span className="text-zinc-500">
                (DTI {debtManager.debtToIncomePercent}%)
              </span>
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("LIST")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${
                viewMode === "LIST"
                  ? "bg-[#0E33F3] text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode("CALENDAR")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${
                viewMode === "CALENDAR"
                  ? "bg-[#0E33F3] text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Calendar
            </button>
          </div>
          <label className="flex items-center gap-2 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={adjustBalance}
              onChange={(e) => setAdjustBalance(e.target.checked)}
              className="h-4 w-4 accent-[#0E33F3]"
            />
            Adjust Bank Balance when marking Paid
          </label>
        </div>
      </div>

      {viewMode === "CALENDAR" && (
        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                {calendarMeta.label} Cash-Flow Schedule
              </h2>
              <p className="text-xs text-zinc-400">
                Salary credit, EMI due dates, and fixed monthly bills mapped by day
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Salary / Paid
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#0E33F3] " />
                Due EMI / Bill
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: calendarMeta.firstWeekday }).map((_, i) => (
              <div
                key={`empty-${i}`}
                className="min-h-[84px] rounded-xl border border-white/5 bg-[#1F2933]/40"
              />
            ))}
            {Array.from({ length: calendarMeta.daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const dayEmis = emis.filter(
                (e) => e.active && Math.min(calendarMeta.daysInMonth, e.dueDay) === day,
              );
              const dayBills = bills.filter(
                (b) =>
                  b.dueDay > 0 &&
                  Math.min(calendarMeta.daysInMonth, b.dueDay) === day,
              );
              const isSalaryDay =
                currentSalary > 0 &&
                Math.min(calendarMeta.daysInMonth, Math.max(1, salaryDay)) === day;

              return (
                <div
                  key={day}
                  className={`min-h-[84px] rounded-xl border p-1.5 text-[10px] space-y-1 ${
                    isSalaryDay || dayEmis.length > 0 || dayBills.length > 0
                      ? "border-[#3E4C59] bg-[#1F2933]"
                      : "border-white/6 bg-[#1F2933]/60"
                  }`}
                >
                  <div className="flex items-center justify-between text-zinc-400 font-semibold">
                    <span>{day}</span>
                    {isSalaryDay && (
                      <span className="rounded bg-emerald-500/20 px-1 py-0.5 text-[9px] text-emerald-300">
                        {salaryIsFlexible ? "~Sal" : "Sal"}
                      </span>
                    )}
                  </div>
                  {isSalaryDay && (
                    <div
                      className={`truncate rounded px-1.5 py-0.5 font-medium tabular-nums ${
                        salaryCreditedThisMonth
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-[#0E33F3]/15 text-[#57A4F2]"
                      }`}
                      title={`Salary: ${formatMoney(currentSalary, currencySymbol)}`}
                    >
                      +{formatMoney(currentSalary, currencySymbol)}
                    </div>
                  )}
                  {dayEmis.map((e) => (
                    <button
                      key={e._id}
                      type="button"
                      onClick={() => void onToggleEmi(e._id, adjustBalance)}
                      title={`${e.title}: ${formatMoney(e.monthlyAmount, currencySymbol)} (${e.paidCurrentMonth ? "Paid" : "Click to mark paid"})`}
                      className={`block w-full truncate rounded px-1.5 py-0.5 text-left font-medium tabular-nums transition ${
                        e.paidCurrentMonth
                          ? "bg-emerald-500/15 text-emerald-300 line-through opacity-75"
                          : "bg-[#0E33F3]/15 text-[#57A4F2] hover:bg-[#0E33F3]/30"
                      }`}
                    >
                      EMI {e.title}
                    </button>
                  ))}
                  {dayBills.map((b) => (
                    <button
                      key={b._id}
                      type="button"
                      onClick={() => void onToggleBill(b._id, adjustBalance)}
                      title={`${b.title}: ${formatMoney(b.amount, currencySymbol)}${b.autopay ? " · Autopay" : ""}`}
                      className={`block w-full truncate rounded px-1.5 py-0.5 text-left font-medium tabular-nums transition ${
                        b.paidCurrentMonth
                          ? "bg-emerald-500/15 text-emerald-300 line-through opacity-75"
                          : "bg-white/10 text-zinc-200 hover:bg-white/20"
                      }`}
                    >
                      {b.autopay ? "⚡" : ""}
                      {b.title}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>

          {flexibleBills.length > 0 && (
            <div className="rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] p-3 text-xs">
              <p className="mb-2 font-semibold text-zinc-300">
                Flexible Bills (No Fixed Due Day)
              </p>
              <div className="flex flex-wrap gap-2">
                {flexibleBills.map((b) => (
                  <button
                    key={b._id}
                    type="button"
                    onClick={() => void onToggleBill(b._id, adjustBalance)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] tabular-nums transition ${
                      b.paidCurrentMonth
                        ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                        : "border-[#3E4C59]/65 bg-[#0F1B26] text-zinc-200 hover:border-[#37ABFF]/40"
                    }`}
                  >
                    <span>{b.title}</span>
                    <span className="font-semibold">
                      {formatMoney(b.amount, currencySymbol)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {viewMode === "LIST" && (
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Current EMIs */}
        <section className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#37ABFF]/30 bg-[#0E33F3]/10 text-[#57A4F2]">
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
              onClick={openAddEmiModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E33F3] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#2F51FF]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add EMI
            </button>
          </div>

          {emis.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#3E4C59]/65 bg-[#1F2933] p-6 text-center text-xs text-zinc-400">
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
                const loanMeta = loanById.get(emi._id);
                const history = emi.paymentHistory ?? [];
                const showHistory = historyEmiId === emi._id;
                return (
                  <div
                    key={emi._id}
                    className="rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-sm font-semibold text-zinc-100">
                            {emi.title}
                          </h3>
                          {emi.paidCurrentMonth && (
                            <span className="rounded-full border border-[#37ABFF]/40 bg-[#0E33F3]/15 px-2 py-0.5 text-[10px] font-semibold text-[#57A4F2]">
                              PAID
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          {emi.lender || "Lender"} · Due day {emi.dueDay} ·{" "}
                          {emi.remainingMonths} of {emi.totalMonths} months left
                          {loanMeta?.predictedCompletionMonth
                            ? ` · Ends ${loanMeta.predictedCompletionMonth}`
                            : ""}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold text-zinc-100 tabular-nums">
                          {formatMoney(emi.monthlyAmount, currencySymbol)}/mo
                        </p>
                        {loanMeta && (
                          <p className="text-[10px] text-zinc-500 tabular-nums">
                            Bal: {formatMoney(loanMeta.estimatedPrincipalLeft, currencySymbol)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-900">
                      <div
                        className="h-full rounded-full bg-[#0E33F3] transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>

                    {loanMeta && (
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400 tabular-nums">
                        <span>
                          Principal {loanMeta.principalSharePercent}% · Interest{" "}
                          {loanMeta.interestSharePercent}%
                          {loanMeta.interestRateAnnual > 0
                            ? ` (${loanMeta.interestRateAnnual}% p.a.)`
                            : ""}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSimulatorLoan(loanMeta);
                              setExtraMonthly(
                                String(loanMeta.earlyRepaymentScenarios[1]?.extraMonthly ?? 2000),
                              );
                            }}
                            className="inline-flex items-center gap-1 text-[#57A4F2] hover:underline"
                          >
                            <Calculator className="h-3 w-3" />
                            Foreclosure / Prepay
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setHistoryEmiId(showHistory ? null : emi._id)
                            }
                            className="inline-flex items-center gap-1 text-zinc-300 hover:text-white"
                          >
                            <History className="h-3 w-3" />
                            History ({history.length})
                          </button>
                        </div>
                      </div>
                    )}

                    {showHistory && (
                      <div className="mt-2.5 rounded-lg border border-[#3E4C59]/55 bg-[#0F1B26] p-2.5 text-[11px]">
                        {history.length === 0 ? (
                          <p className="text-zinc-500">
                            No recorded EMI payments yet — mark paid to log history.
                          </p>
                        ) : (
                          <div className="max-h-28 space-y-1 overflow-y-auto tabular-nums">
                            {[...history].reverse().map((h, idx) => (
                              <div
                                key={`${h.month}-${idx}`}
                                className="flex items-center justify-between text-zinc-300"
                              >
                                <span>
                                  {h.date} ({h.month})
                                </span>
                                <span>
                                  {formatMoney(h.amount, currencySymbol)} · P:{" "}
                                  {formatMoney(h.principalPaid, currencySymbol)} / I:{" "}
                                  {formatMoney(h.interestPaid, currencySymbol)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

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
                          className="rounded-lg border border-[#3E4C59]/65 bg-white/5 p-1.5 text-zinc-300 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
                          title="Download EMI Invoice"
                        >
                          <FileDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleEmi(emi._id, adjustBalance)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                            emi.paidCurrentMonth
                              ? "border border-[#3E4C59]/65 bg-white/5 text-zinc-300 hover:bg-white/10"
                              : "border border-[#37ABFF]/40 bg-[#0E33F3]/15 text-[#57A4F2] hover:bg-[#0E33F3] hover:text-white"
                          }`}
                        >
                          <Check className="h-3 w-3" />
                          {emi.paidCurrentMonth ? "Undo Paid" : "Mark Paid"}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditEmiModal(emi)}
                          className="rounded-lg border border-[#3E4C59]/65 bg-white/5 p-1.5 text-zinc-300 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
                          title="Edit EMI"
                          aria-label="Edit EMI"
                        >
                          <Pencil className="h-3.5 w-3.5" />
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
        <section className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#37ABFF]/30 bg-[#0E33F3]/10 text-[#57A4F2]">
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
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#3E4C59] bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-[#37ABFF]/50 hover:text-[#57A4F2]"
                title="Manage Bill Categories"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Categories</span>
              </button>
              <button
                type="button"
                onClick={openAddBillModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E33F3] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#2F51FF]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Bill
              </button>
            </div>
          </div>

          {bills.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#3E4C59]/65 bg-[#1F2933] p-6 text-center text-xs text-zinc-400">
              No monthly bills added yet.
            </div>
          ) : (
            <div className="space-y-3">
              {bills.map((bill) => (
                <div
                  key={bill._id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] p-4 sm:flex-row sm:items-center"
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
                        <span className="rounded bg-[#0E33F3]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#57A4F2]">
                          AUTOPAY
                        </span>
                      )}
                    </div>
                    <p className="mt-1 flex items-center gap-1 text-xs text-zinc-400">
                      <CalendarClock className="h-3 w-3 text-zinc-500" />
                      {bill.dueDay > 0 ? `Due day ${bill.dueDay}` : "Flexible schedule"}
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
                        className="rounded-lg border border-[#3E4C59]/65 bg-white/5 p-1.5 text-zinc-300 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
                        title="Download Bill Receipt"
                      >
                        <FileDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleBill(bill._id, adjustBalance)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                          bill.paidCurrentMonth
                            ? "border border-[#3E4C59]/65 bg-white/5 text-zinc-300 hover:bg-white/10"
                            : "border border-[#37ABFF]/40 bg-[#0E33F3]/15 text-[#57A4F2] hover:bg-[#0E33F3] hover:text-white"
                        }`}
                      >
                        <Check className="h-3 w-3" />
                        {bill.paidCurrentMonth ? "Paid" : "Pay"}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditBillModal(bill)}
                        className="rounded-lg border border-[#3E4C59]/65 bg-white/5 p-1.5 text-zinc-300 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
                        title="Edit bill"
                        aria-label="Edit bill"
                      >
                        <Pencil className="h-3.5 w-3.5" />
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
      )}

      {/* Add / Edit EMI Modal */}
      <Modal
        open={emiModalOpen}
        onClose={() => {
          setEmiModalOpen(false);
          setEditingEmi(null);
        }}
        title={editingEmi ? "Edit Monthly EMI" : "Add Monthly EMI"}
        subtitle={
          editingEmi
            ? "Update EMI amount, remaining tenure, due day, or loan details."
            : "Track bike, car, phone, or personal loan EMIs."
        }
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
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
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
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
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
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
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
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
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
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Due Day (1–31)
              </label>
              <input
                type="number"
                min="1"
                max="31"
                autoComplete="off"
                placeholder="5"
                value={emiDueDay}
                onChange={(e) => setEmiDueDay(e.target.value)}
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Interest Rate (% p.a.)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                autoComplete="off"
                placeholder="10.5"
                value={interestRateAnnual}
                onChange={(e) => setInterestRateAnnual(e.target.value)}
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Original Loan ({currencySymbol})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                autoComplete="off"
                placeholder="150000"
                value={principalAmount}
                onChange={(e) => setPrincipalAmount(e.target.value)}
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setEmiModalOpen(false);
                setEditingEmi(null);
              }}
              className="rounded-xl border border-[#3E4C59]/65 px-4 py-2.5 text-sm font-medium text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#0E33F3] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F51FF]"
            >
              {editingEmi ? "Update EMI" : "Save EMI"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Bill Modal */}
      <Modal
        open={billModalOpen}
        onClose={() => {
          setBillModalOpen(false);
          setEditingBill(null);
        }}
        title={editingBill ? "Edit Monthly Bill" : "Add Monthly Bill"}
        subtitle={
          editingBill
            ? "Update bill title, category, amount, or due schedule."
            : "Track electricity, Wi-Fi, rent, mobile recharge & subscriptions."
        }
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
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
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
                  className="text-[11px] font-medium text-[#57A4F2] hover:underline"
                >
                  + Manage
                </button>
              </div>
              <select
                value={activeBillCategory}
                onChange={(e) => setBillCategory(e.target.value)}
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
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
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Due Day (optional, 1–31)
              </label>
              <input
                type="number"
                min="0"
                max="31"
                autoComplete="off"
                placeholder="Flexible"
                value={billDueDay}
                onChange={(e) => setBillDueDay(e.target.value)}
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={autopay}
              onChange={(e) => setAutopay(e.target.checked)}
              className="h-4 w-4 accent-[#0E33F3]"
            />
            Autopay enabled
          </label>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setBillModalOpen(false);
                setEditingBill(null);
              }}
              className="rounded-xl border border-[#3E4C59]/65 px-4 py-2.5 text-sm font-medium text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#0E33F3] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F51FF]"
            >
              {editingBill ? "Update Bill" : "Save Bill"}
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

      {/* Foreclosure & Early Repayment Simulator Modal */}
      <Modal
        open={Boolean(simulatorLoan)}
        onClose={() => setSimulatorLoan(null)}
        title={`Foreclosure & Prepayment — ${simulatorLoan?.title ?? ""}`}
        subtitle="Compare early repayment scenarios and full foreclosure cost."
      >
        {simulatorLoan && (() => {
          const base = simulateCustomPayoff(
            simulatorLoan.estimatedPrincipalLeft,
            simulatorLoan.monthlyAmount,
            simulatorLoan.interestRateAnnual,
          );
          const customExtra = Math.max(0, Number(extraMonthly) || 0);
          const customSim = simulateCustomPayoff(
            simulatorLoan.estimatedPrincipalLeft,
            simulatorLoan.monthlyAmount + customExtra,
            simulatorLoan.interestRateAnnual,
          );
          const monthsSaved = Math.max(0, base.months - customSim.months);
          const interestSaved = Math.max(
            0,
            base.totalInterest - customSim.totalInterest,
          );

          return (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] p-3">
                  <p className="text-zinc-400">Foreclosure Principal</p>
                  <p className="mt-1 text-base font-bold text-[#57A4F2] tabular-nums">
                    {formatMoney(simulatorLoan.estimatedPrincipalLeft, currencySymbol)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] p-3">
                  <p className="text-zinc-400">Est. Remaining Interest</p>
                  <p className="mt-1 text-base font-bold text-white tabular-nums">
                    {formatMoney(simulatorLoan.estimatedInterestLeft, currencySymbol)}
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block font-medium text-zinc-400">
                  Extra Monthly Payment ({currencySymbol})
                </label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={extraMonthly}
                  onChange={(e) => setExtraMonthly(e.target.value)}
                  className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
                />
                <div className="mt-2 rounded-xl border border-[#37ABFF]/30 bg-[#0E33F3]/10 p-3 text-[#A0CCF8] tabular-nums">
                  Paying{" "}
                  <strong>
                    {formatMoney(
                      simulatorLoan.monthlyAmount + customExtra,
                      currencySymbol,
                    )}
                    /mo
                  </strong>{" "}
                  clears the loan in <strong>{customSim.months} months</strong>{" "}
                  (saves <strong>{monthsSaved} months</strong> &{" "}
                  <strong>{formatMoney(interestSaved, currencySymbol)}</strong>{" "}
                  interest).
                </div>
              </div>

              <div className="space-y-2">
                <p className="font-semibold text-zinc-300">Preset Scenarios</p>
                {simulatorLoan.earlyRepaymentScenarios.map((sc) => (
                  <div
                    key={sc.label}
                    className="flex items-center justify-between rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] px-3 py-2 tabular-nums"
                  >
                    <span className="text-zinc-200">{sc.label}</span>
                    <span className="text-zinc-400">
                      {sc.newMonthsToPayoff} mo · ends {sc.completionMonth}
                      {sc.monthsSaved > 0 ? ` (−${sc.monthsSaved} mo)` : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
