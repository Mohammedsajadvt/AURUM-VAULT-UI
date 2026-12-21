"use client";

import { useState } from "react";
import type { FinanceProfile } from "@/lib/types";
import { Modal } from "./Modal";

const CURRENCIES = [
  { code: "INR", symbol: "₹", label: "INR (₹)" },
  { code: "USD", symbol: "$", label: "USD ($)" },
  { code: "AED", symbol: "AED ", label: "AED" },
  { code: "EUR", symbol: "€", label: "EUR (€)" },
  { code: "GBP", symbol: "£", label: "GBP (£)" },
];

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  profile: FinanceProfile;
  onSave: (payload: Partial<FinanceProfile>) => Promise<void>;
}

export function ProfileModal({
  open,
  onClose,
  profile,
  onSave,
}: ProfileModalProps) {
  const [ownerName, setOwnerName] = useState(profile.ownerName);
  const [currency, setCurrency] = useState(profile.currency);
  const [currencySymbol, setCurrencySymbol] = useState(profile.currencySymbol);
  const [currentSalary, setCurrentSalary] = useState(
    profile.currentSalary ? String(profile.currentSalary) : "",
  );
  const [salaryDay, setSalaryDay] = useState(String(profile.salaryDay || 5));
  const [salaryIsFlexible, setSalaryIsFlexible] = useState(
    profile.salaryIsFlexible ?? true,
  );
  const [currentBankBalance, setCurrentBankBalance] = useState(
    profile.currentBankBalance ? String(profile.currentBankBalance) : "",
  );
  const [monthlySavingsTarget, setMonthlySavingsTarget] = useState(
    profile.monthlySavingsTarget ? String(profile.monthlySavingsTarget) : "",
  );
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        ownerName: ownerName.trim() || "Personal Vault",
        currency,
        currencySymbol,
        currentSalary: Number(currentSalary) || 0,
        salaryDay: Math.min(31, Math.max(1, Number(salaryDay) || 5)),
        salaryIsFlexible,
        currentBankBalance: Number(currentBankBalance) || 0,
        monthlySavingsTarget: Number(monthlySavingsTarget) || 0,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Salary & Bank Balance Setup"
      subtitle="Configure your monthly income, liquid bank balance, and savings target."
    >
      <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Vault / Account Name
            </label>
            <input
              type="text"
              autoComplete="off"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
              placeholder="Personal Vault"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Currency
            </label>
            <select
              value={currency}
              onChange={(e) => {
                const picked = CURRENCIES.find((c) => c.code === e.target.value);
                setCurrency(e.target.value);
                if (picked) setCurrencySymbol(picked.symbol);
              }}
              className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Current Monthly Salary ({currencySymbol})
            </label>
            <input
              type="number"
              min="0"
              step="any"
              required
              autoComplete="off"
              placeholder="0"
              value={currentSalary}
              onChange={(e) => setCurrentSalary(e.target.value)}
              className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Current Bank Balance ({currencySymbol})
            </label>
            <input
              type="number"
              step="any"
              required
              autoComplete="off"
              placeholder="0"
              value={currentBankBalance}
              onChange={(e) => setCurrentBankBalance(e.target.value)}
              className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Monthly Savings Target ({currencySymbol})
            </label>
            <input
              type="number"
              min="0"
              step="any"
              autoComplete="off"
              placeholder="0"
              value={monthlySavingsTarget}
              onChange={(e) => setMonthlySavingsTarget(e.target.value)}
              className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              {salaryIsFlexible
                ? "Expected After Day (1–31)"
                : "Fixed Salary Day (1–31)"}
            </label>
            <input
              type="number"
              min="1"
              max="31"
              autoComplete="off"
              value={salaryDay}
              onChange={(e) => setSalaryDay(e.target.value)}
              className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
            />
          </div>
        </div>

        <label className="flex items-start gap-2.5 rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-3 text-xs text-zinc-300">
          <input
            type="checkbox"
            checked={salaryIsFlexible}
            onChange={(e) => setSalaryIsFlexible(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#0E33F3]"
          />
          <div>
            <span className="font-medium text-zinc-100">
              Flexible salary credit date (after day {salaryDay || 5})
            </span>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              EMIs due on or before day {salaryDay || 5} are checked against your current bank balance; remaining dues calculate against your post-salary balance until you press &ldquo;Mark Credited&rdquo;.
            </p>
          </div>
        </label>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#3E4C59]/65 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-white/5"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#0E33F3] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2F51FF] disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Snapshot"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
