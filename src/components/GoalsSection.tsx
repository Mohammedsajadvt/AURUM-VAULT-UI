"use client";

import { CheckCircle2, FileDown, PiggyBank, Plus, Sparkles, Target, Trash2 } from "lucide-react";
import { useState } from "react";
import { formatMoney } from "@/lib/api";
import { downloadGoalInvoice } from "@/lib/invoice";
import type { AuthUser, SavingsGoal } from "@/lib/types";
import { Modal } from "./Modal";

interface GoalsSectionProps {
  goals: SavingsGoal[];
  currencySymbol: string;
  user: AuthUser;
  vaultName?: string;
  onAddGoal: (payload: Partial<SavingsGoal>) => Promise<void>;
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
  onAddGoal,
  onContributeGoal,
  onDeleteGoal,
}: GoalsSectionProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [contributeTarget, setContributeTarget] =
    useState<SavingsGoal | null>(null);
  const [contributeAmount, setContributeAmount] = useState("");
  const [deductBalance, setDeductBalance] = useState(true);

  const [title, setTitle] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [savedAmount, setSavedAmount] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [priority, setPriority] = useState<"HIGH" | "MEDIUM" | "LOW">("HIGH");
  const [note, setNote] = useState("");

  const totalSaved = goals.reduce((s, g) => s + g.savedAmount, 0);
  const totalTarget = goals.reduce((s, g) => s + g.targetAmount, 0);

  async function submitGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !targetAmount) return;
    await onAddGoal({
      title: title.trim(),
      targetAmount: Number(targetAmount),
      savedAmount: Number(savedAmount) || 0,
      targetDate,
      priority,
      note: note.trim(),
    });
    setTitle("");
    setTargetAmount("");
    setSavedAmount("");
    setTargetDate("");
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
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#111114] p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#d4af37]/30 bg-[#d4af37]/10 text-[#d4af37]">
            <PiggyBank className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">
              Savings Goals Vault
            </h2>
            <p className="text-xs text-zinc-400 tabular-nums">
              Total saved:{" "}
              <span className="font-semibold text-[#d4af37]">
                {formatMoney(totalSaved, currencySymbol)}
              </span>{" "}
              of {formatMoney(totalTarget, currencySymbol)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#d4af37] px-4 py-2.5 text-xs font-semibold text-[#09090b] transition hover:bg-[#e5c158]"
        >
          <Plus className="h-4 w-4" />
          New Savings Goal
        </button>
      </div>

      {goals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-[#111114] p-10 text-center">
          <Target className="mx-auto h-8 w-8 text-[#d4af37]" />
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
            return (
              <div
                key={goal._id}
                className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#111114] p-5 transition hover:border-[#d4af37]/30"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#d4af37]/30 bg-[#d4af37]/10 px-2 py-0.5 text-[10px] font-semibold text-[#d4af37]">
                          <Sparkles className="h-2.5 w-2.5" />
                          {goal.priority} PRIORITY
                        </span>
                        {isCompleted && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#d4af37] bg-[#d4af37] px-2 py-0.5 text-[10px] font-bold text-[#09090b]">
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            COMPLETED
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 text-base font-semibold text-zinc-100">
                        {goal.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(goal._id)}
                      className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-zinc-200"
                      aria-label="Delete goal"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {goal.note && (
                    <p className="mt-1 text-xs text-zinc-400">{goal.note}</p>
                  )}

                  <div className="mt-4 flex items-baseline justify-between">
                    <span className="text-xl font-bold text-[#d4af37] tabular-nums">
                      {formatMoney(goal.savedAmount, currencySymbol)}
                    </span>
                    <span className="text-xs text-zinc-400 tabular-nums">
                      Target: {formatMoney(goal.targetAmount, currencySymbol)}
                    </span>
                  </div>

                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-zinc-900">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#d4af37]/70 to-[#e5c158] transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-3.5">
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
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-[#d4af37]/40 hover:text-[#d4af37]"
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
                      className="rounded-lg border border-[#d4af37]/40 bg-[#d4af37]/15 px-3 py-1.5 text-xs font-semibold text-[#d4af37] transition hover:bg-[#d4af37] hover:text-[#09090b]"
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

      {/* New Goal Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Savings Goal"
        subtitle="Set a target amount and track your progress."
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
              className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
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
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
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
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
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
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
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
                className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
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
              className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#d4af37]"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#d4af37] px-5 py-2.5 text-sm font-semibold text-[#09090b] hover:bg-[#e5c158]"
            >
              Create Goal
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
              className="w-full rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#d4af37]"
            />
          </div>
          <label className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={deductBalance}
              onChange={(e) => setDeductBalance(e.target.checked)}
              className="h-4 w-4 accent-[#d4af37]"
            />
            Transfer from Current Bank Balance
          </label>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setContributeTarget(null)}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#d4af37] px-5 py-2.5 text-sm font-semibold text-[#09090b] hover:bg-[#e5c158]"
            >
              Deposit to Goal
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
