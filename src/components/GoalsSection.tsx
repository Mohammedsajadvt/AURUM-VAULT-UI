"use client";

import {
  CalendarClock,
  CheckCircle2,
  FileDown,
  Lightbulb,
  Pencil,
  PiggyBank,
  Plus,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { formatMoney } from "@/lib/api";
import { downloadGoalInvoice } from "@/lib/invoice";
import type { AuthUser, IntelligenceData, SavingsGoal } from "@/lib/types";
import { Modal } from "./Modal";

interface GoalsSectionProps {
  goals: SavingsGoal[];
  currencySymbol: string;
  user: AuthUser;
  vaultName?: string;
  savingsPlanner?: IntelligenceData["savingsPlanner"];
  onAddGoal: (payload: Partial<SavingsGoal>) => Promise<void>;
  onUpdateGoal: (id: string, payload: Partial<SavingsGoal>) => Promise<void>;
  onContributeGoal: (
    id: string,
    amount: number,
    deductFromBalance: boolean,
  ) => Promise<void>;
  onDeleteGoal: (id: string) => Promise<void>;
}

export function GoalsSection({
  goals,
  currencySymbol,
  user,
  vaultName,
  savingsPlanner,
  onAddGoal,
  onUpdateGoal,
  onContributeGoal,
  onDeleteGoal,
}: GoalsSectionProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [contributeTarget, setContributeTarget] =
    useState<SavingsGoal | null>(null);
  const [contributeAmount, setContributeAmount] = useState("");
  const [deductBalance, setDeductBalance] = useState(true);

  const [title, setTitle] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [savedAmount, setSavedAmount] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [priority, setPriority] = useState<"HIGH" | "MEDIUM" | "LOW">("HIGH");
  const [isEmergencyFund, setIsEmergencyFund] = useState(false);
  const [note, setNote] = useState("");

  const totalSaved = goals.reduce((s, g) => s + g.savedAmount, 0);
  const totalTarget = goals.reduce((s, g) => s + g.targetAmount, 0);

  const plannerByGoalId = new Map(
    (savingsPlanner?.goals ?? []).map((g) => [g.id, g]),
  );

  function openCreateModal() {
    setEditingGoal(null);
    setTitle("");
    setTargetAmount("");
    setSavedAmount("");
    setTargetDate("");
    setPriority("HIGH");
    setIsEmergencyFund(false);
    setNote("");
    setCreateOpen(true);
  }

  function openEditModal(goal: SavingsGoal) {
    setEditingGoal(goal);
    setTitle(goal.title);
    setTargetAmount(String(goal.targetAmount));
    setSavedAmount(String(goal.savedAmount));
    setTargetDate(goal.targetDate || "");
    setPriority(goal.priority);
    setIsEmergencyFund(Boolean(goal.isEmergencyFund));
    setNote(goal.note || "");
    setCreateOpen(true);
  }

  async function submitGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !targetAmount) return;
    const payload: Partial<SavingsGoal> = {
      title: title.trim(),
      targetAmount: Number(targetAmount),
      savedAmount: Number(savedAmount) || 0,
      targetDate,
      priority,
      isEmergencyFund,
      note: note.trim(),
    };
    if (editingGoal) {
      await onUpdateGoal(editingGoal._id, payload);
    } else {
      await onAddGoal(payload);
    }
    setEditingGoal(null);
    setTitle("");
    setTargetAmount("");
    setSavedAmount("");
    setTargetDate("");
    setIsEmergencyFund(false);
    setNote("");
    setCreateOpen(false);
  }

  async function submitContribution(e: React.FormEvent) {
    e.preventDefault();
    if (!contributeTarget || !contributeAmount) return;
    await onContributeGoal(
      contributeTarget._id,
      Number(contributeAmount),
      deductBalance,
    );
    setContributeTarget(null);
    setContributeAmount("");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#37ABFF]/30 bg-[#0E33F3]/10 text-[#57A4F2]">
            <PiggyBank className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">
              Savings Goals Vault
            </h2>
            <p className="text-xs text-zinc-400 tabular-nums">
              Total saved:{" "}
              <span className="font-semibold text-[#57A4F2]">
                {formatMoney(totalSaved, currencySymbol)}
              </span>{" "}
              of {formatMoney(totalTarget, currencySymbol)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0E33F3] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2F51FF]"
        >
          <Plus className="h-4 w-4" />
          New Savings Goal
        </button>
      </div>

      {/* Emergency Fund Tracker & Smart Recommendations */}
      {savingsPlanner && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#37ABFF]/30 bg-[#0F1B26] p-5 lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#57A4F2]" />
                <h3 className="text-sm font-semibold text-white">
                  Emergency Fund Tracker
                </h3>
              </div>
              <span className="rounded-full bg-[#0E33F3]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#57A4F2] tabular-nums">
                {savingsPlanner.liquidCoverageMonths} /{" "}
                {savingsPlanner.recommendedEmergencyMonths} months
              </span>
            </div>
            <p className="text-xs text-zinc-400 tabular-nums">
              Safety net:{" "}
              <strong className="text-zinc-100">
                {formatMoney(savingsPlanner.totalLiquidSafetyNet, currencySymbol)}
              </strong>{" "}
              vs recommended 6-mo target{" "}
              <strong className="text-zinc-100">
                {formatMoney(savingsPlanner.emergencyTargetAmount, currencySymbol)}
              </strong>
            </p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-900">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2F51FF]/70 to-[#57A4F2] transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round(
                      (savingsPlanner.totalLiquidSafetyNet /
                        Math.max(1, savingsPlanner.emergencyTargetAmount)) *
                        100,
                    ),
                  )}%`,
                }}
              />
            </div>
            <p className="text-[11px] text-zinc-500 tabular-nums">
              Monthly essential baseline:{" "}
              {formatMoney(savingsPlanner.essentialMonthlyNeed, currencySymbol)}
              /mo
            </p>
          </div>

          <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5 lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-[#57A4F2]" />
                <h3 className="text-sm font-semibold text-white">
                  Smart Savings Recommendations
                </h3>
              </div>
              <span className="text-xs text-zinc-400 tabular-nums">
                Monthly surplus:{" "}
                <strong className="text-[#57A4F2]">
                  {formatMoney(savingsPlanner.monthlySurplus, currencySymbol)}
                </strong>
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {savingsPlanner.recommendations.slice(0, 4).map((rec, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] p-3 text-xs"
                >
                  <p className="font-semibold text-zinc-100">{rec.title}</p>
                  <p className="mt-1 text-[11px] text-zinc-400">{rec.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {goals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#3E4C59]/65 bg-[#0F1B26] p-10 text-center">
          <Target className="mx-auto h-8 w-8 text-[#57A4F2]" />
          <p className="mt-3 text-sm font-medium text-zinc-200">
            No savings goals yet
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Create targets for your Emergency Fund, Vehicle, Travel, or Home.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {goals.map((goal) => {
            const pct = Math.min(
              100,
              Math.round(
                (goal.savedAmount / Math.max(1, goal.targetAmount)) * 100,
              ),
            );
            const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
            const isCompleted = goal.savedAmount >= goal.targetAmount;
            const plan = plannerByGoalId.get(goal._id);
            return (
              <div
                key={goal._id}
                className="flex flex-col justify-between rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5 transition hover:border-[#37ABFF]/30"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#37ABFF]/30 bg-[#0E33F3]/10 px-2 py-0.5 text-[10px] font-semibold text-[#57A4F2]">
                          <Sparkles className="h-2.5 w-2.5" />
                          {goal.priority} PRIORITY
                        </span>
                        {isCompleted && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#37ABFF] bg-[#0E33F3] px-2 py-0.5 text-[10px] font-bold text-white">
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            COMPLETED
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 text-base font-semibold text-zinc-100">
                        {goal.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(goal)}
                        className="rounded-lg border border-[#3E4C59]/65 bg-white/5 p-1.5 text-zinc-300 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
                        title="Edit goal"
                        aria-label="Edit goal"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteGoal(goal._id)}
                        className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-zinc-200"
                        aria-label="Delete goal"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {goal.note && (
                    <p className="mt-1 text-xs text-zinc-400">{goal.note}</p>
                  )}

                  <div className="mt-4 flex items-baseline justify-between">
                    <span className="text-xl font-bold text-[#57A4F2] tabular-nums">
                      {formatMoney(goal.savedAmount, currencySymbol)}
                    </span>
                    <span className="text-xs text-zinc-400 tabular-nums">
                      Target: {formatMoney(goal.targetAmount, currencySymbol)}
                    </span>
                  </div>

                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-zinc-900">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#2F51FF]/70 to-[#57A4F2] transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {plan && !isCompleted && (
                    <div className="mt-3 rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] p-2.5 text-[11px] text-zinc-300 space-y-1 tabular-nums">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 text-zinc-400">
                          <CalendarClock className="h-3 w-3 text-[#57A4F2]" />
                          Est. Completion
                        </span>
                        <span className="font-semibold text-[#A0CCF8]">
                          {plan.predictedCompletionMonth
                            ? `${plan.predictedCompletionMonth} (${plan.predictedMonthsAtCurrentPace} mo)`
                            : "Needs positive surplus"}
                        </span>
                      </div>
                      {plan.requiredMonthlyContribution !== null && (
                        <div className="flex items-center justify-between">
                          <span className="text-zinc-400">Needed / month</span>
                          <span className="font-medium text-zinc-200">
                            {formatMoney(plan.requiredMonthlyContribution, currencySymbol)}
                            /mo
                          </span>
                        </div>
                      )}
                      {plan.recommendedMonthlyAllocation > 0 && (
                        <div className="flex items-center justify-between">
                          <span className="text-zinc-400">Suggested pace</span>
                          <span className="font-medium text-[#57A4F2]">
                            {formatMoney(plan.recommendedMonthlyAllocation, currencySymbol)}
                            /mo
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#3E4C59]/55 pt-3.5">
                  <div className="text-[11px] text-zinc-400 tabular-nums">
                    {pct}% ·{" "}
                    {isCompleted
                      ? "Goal achieved"
                      : `${formatMoney(remaining, currencySymbol)} to go`}
                    {goal.targetDate ? ` · ${goal.targetDate}` : ""}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        downloadGoalInvoice(
                          goal,
                          currencySymbol,
                          user,
                          vaultName,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#3E4C59]/65 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
                      title="Download Target Invoice"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      Invoice
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setContributeTarget(goal);
                        setContributeAmount("");
                      }}
                      className="rounded-lg border border-[#37ABFF]/40 bg-[#0E33F3]/15 px-3 py-1.5 text-xs font-semibold text-[#57A4F2] transition hover:bg-[#0E33F3] hover:text-white"
                    >
                      + Add Money
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New / Edit Goal Modal */}
      <Modal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setEditingGoal(null);
        }}
        title={editingGoal ? "Edit Savings Goal" : "Create Savings Goal"}
        subtitle={
          editingGoal
            ? "Update goal target, saved balance, priority, or target date."
            : "Set a target amount and track your progress."
        }
      >
        <form onSubmit={submitGoal} autoComplete="off" className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Goal Name
            </label>
            <input
              type="text"
              required
              autoComplete="off"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Emergency Fund / Bike / Family Trip"
              className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Target Amount ({currencySymbol})
              </label>
              <input
                type="number"
                min="1"
                step="any"
                required
                autoComplete="off"
                placeholder="100000"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Initial Saved ({currencySymbol})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                autoComplete="off"
                placeholder="0"
                value={savedAmount}
                onChange={(e) => setSavedAmount(e.target.value)}
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Target Date
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as "HIGH" | "MEDIUM" | "LOW")
                }
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
              >
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Note
            </label>
            <input
              type="text"
              autoComplete="off"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional target notes"
              className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
            />
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={isEmergencyFund}
              onChange={(e) => setIsEmergencyFund(e.target.checked)}
              className="h-4 w-4 accent-[#0E33F3]"
            />
            Count this goal toward my Emergency Fund Runway
          </label>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setCreateOpen(false);
                setEditingGoal(null);
              }}
              className="rounded-xl border border-[#3E4C59]/65 px-4 py-2.5 text-sm font-medium text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#0E33F3] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F51FF]"
            >
              {editingGoal ? "Update Goal" : "Create Goal"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Contribute Modal */}
      <Modal
        open={Boolean(contributeTarget)}
        onClose={() => setContributeTarget(null)}
        title={`Add Savings — ${contributeTarget?.title ?? ""}`}
        subtitle="Allocate funds toward this savings goal."
      >
        <form onSubmit={submitContribution} autoComplete="off" className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Contribution Amount ({currencySymbol})
            </label>
            <input
              type="number"
              min="1"
              step="any"
              required
              autoComplete="off"
              placeholder="5000"
              value={contributeAmount}
              onChange={(e) => setContributeAmount(e.target.value)}
              className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
            />
          </div>
          <label className="flex items-center gap-2.5 rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={deductBalance}
              onChange={(e) => setDeductBalance(e.target.checked)}
              className="h-4 w-4 accent-[#0E33F3]"
            />
            Transfer from Current Bank Balance
          </label>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setContributeTarget(null)}
              className="rounded-xl border border-[#3E4C59]/65 px-4 py-2.5 text-sm font-medium text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#0E33F3] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2F51FF]"
            >
              Deposit to Goal
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
