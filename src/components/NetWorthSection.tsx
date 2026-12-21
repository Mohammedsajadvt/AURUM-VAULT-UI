"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  Coins,
  Landmark,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import { formatMoney } from "@/lib/api";
import type { AssetCategory, AssetItem, IntelligenceData } from "@/lib/types";
import { DonutBreakdownChart, TrendAreaChart } from "./Charts";
import { Modal } from "./Modal";

interface NetWorthSectionProps {
  intelligence: IntelligenceData;
  currencySymbol: string;
  onAddAsset: (payload: Partial<AssetItem>) => Promise<void>;
  onUpdateAsset: (id: string, payload: Partial<AssetItem>) => Promise<void>;
  onDeleteAsset: (id: string) => Promise<void>;
}

const ASSET_CATEGORY_LABELS: Record<AssetCategory, string> = {
  BANK: "Bank / FD",
  CASH: "Physical Cash",
  INVESTMENT: "Investments / MF / Stocks",
  GOLD: "Gold & Bullion",
  PROPERTY: "Property / Real Estate",
  OTHER: "Other Asset",
};

export function NetWorthSection({
  intelligence,
  currencySymbol,
  onAddAsset,
  onUpdateAsset,
  onDeleteAsset,
}: NetWorthSectionProps) {
  const { netWorth, assets } = intelligence;
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<AssetItem | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<AssetCategory>("INVESTMENT");
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  function openAddModal() {
    setEditingAsset(null);
    setName("");
    setCategory("INVESTMENT");
    setValue("");
    setNote("");
    setModalOpen(true);
  }

  function openEditModal(asset: AssetItem) {
    setEditingAsset(asset);
    setName(asset.name);
    setCategory(asset.category);
    setValue(String(asset.value));
    setNote(asset.note || "");
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || value === "") return;
    setSaving(true);
    try {
      const payload: Partial<AssetItem> = {
        name: name.trim(),
        category,
        value: Number(value),
        note: note.trim(),
      };
      if (editingAsset) {
        await onUpdateAsset(editingAsset._id, payload);
      } else {
        await onAddAsset(payload);
      }
      setEditingAsset(null);
      setName("");
      setValue("");
      setNote("");
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  const assetDistribution = [
    { label: "Liquid Bank Balance", value: Math.max(0, netWorth.bankBalance) },
    { label: "Investments", value: netWorth.assetsByCategory.INVESTMENT ?? 0 },
    { label: "Gold & Bullion", value: netWorth.assetsByCategory.GOLD ?? 0 },
    { label: "Other Bank / FD", value: netWorth.assetsByCategory.BANK ?? 0 },
    { label: "Cash Wallet", value: netWorth.assetsByCategory.CASH ?? 0 },
    { label: "Property & Other", value: (netWorth.assetsByCategory.PROPERTY ?? 0) + (netWorth.assetsByCategory.OTHER ?? 0) },
    { label: "Receivables (Lent)", value: netWorth.receivables },
  ];

  const growthPositive = netWorth.monthlyGrowthAmount >= 0;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#37ABFF]/30 bg-gradient-to-br from-[#1F2933] via-[#0F1B26] to-[#0F1B26] p-6 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#57A4F2]">
            <Landmark className="h-3.5 w-3.5" />
            Net Worth Intelligence
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-3">
            <h2 className="text-3xl font-bold tracking-tight text-white tabular-nums">
              {formatMoney(netWorth.netWorth, currencySymbol)}
            </h2>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                growthPositive
                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                  : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
              }`}
            >
              {growthPositive ? (
                <ArrowUpRight className="h-3.5 w-3.5" />
              ) : (
                <ArrowDownRight className="h-3.5 w-3.5" />
              )}
              {growthPositive ? "+" : ""}
              {formatMoney(netWorth.monthlyGrowthAmount, currencySymbol)} (
              {netWorth.monthlyGrowthPercent}%) vs prev month
            </span>
          </div>
          <p className="mt-1.5 text-xs text-zinc-400">
            Total Assets ({formatMoney(netWorth.totalAssets, currencySymbol)}) minus
            Total Liabilities ({formatMoney(netWorth.totalLiabilities, currencySymbol)}).
            Goal reserves tracked: {formatMoney(netWorth.goalReserves, currencySymbol)}.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0E33F3] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2F51FF]"
        >
          <Plus className="h-4 w-4" />
          Add Asset / Holding
        </button>
      </div>

      {/* 4 Breakdown Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Total Assets</span>
            <TrendingUp className="h-4 w-4 text-[#57A4F2]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">
            {formatMoney(netWorth.totalAssets, currencySymbol)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            Bank + Holdings + Receivables
          </p>
        </div>

        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Bank & Cash</span>
            <Wallet className="h-4 w-4 text-[#57A4F2]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">
            {formatMoney(
              netWorth.bankBalance + (netWorth.assetsByCategory.CASH ?? 0),
              currencySymbol,
            )}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            Primary bank: {formatMoney(netWorth.bankBalance, currencySymbol)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Outstanding Loans (EMIs)</span>
            <Building2 className="h-4 w-4 text-zinc-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">
            {formatMoney(netWorth.loanOutstanding, currencySymbol)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            Estimated remaining principal
          </p>
        </div>

        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Total Liabilities</span>
            <ShieldAlert className="h-4 w-4 text-rose-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-200 tabular-nums">
            {formatMoney(netWorth.totalLiabilities, currencySymbol)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            Loans + Personal Debts ({formatMoney(netWorth.debtOwed, currencySymbol)})
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5 lg:col-span-7">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-white">
              Net Worth History
            </h3>
            <p className="text-xs text-zinc-400">
              Monthly net worth trajectory across recorded snapshots
            </p>
          </div>
          <TrendAreaChart
            points={netWorth.history.map((h) => ({
              label: h.month,
              value: h.netWorth,
              sublabel: `Assets ${formatMoney(h.totalAssets, currencySymbol)}`,
            }))}
            currencySymbol={currencySymbol}
          />
        </div>

        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5 lg:col-span-5">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-white">
              Asset Composition
            </h3>
            <p className="text-xs text-zinc-400">
              How your gross wealth is distributed
            </p>
          </div>
          <DonutBreakdownChart
            slices={assetDistribution}
            currencySymbol={currencySymbol}
            centerLabel="Gross Assets"
            centerValue={formatMoney(netWorth.totalAssets, currencySymbol)}
          />
        </div>
      </div>

      {/* Tracked Assets Ledger */}
      <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Coins className="h-4 w-4 text-[#57A4F2]" />
            <div>
              <h3 className="text-sm font-semibold text-white">
                Tracked Assets & Holdings
              </h3>
              <p className="text-xs text-zinc-400">
                Add mutual funds, gold, FDs, cash wallets, or property for accurate net worth
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#57A4F2] tabular-nums">
            {formatMoney(netWorth.assetsTotal, currencySymbol)}
          </span>
        </div>

        {assets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#3E4C59]/65 p-6 text-center text-xs text-zinc-400">
            No extra assets added yet. Your bank balance and receivables are already counted above — add investments, gold, or cash holdings here.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {assets.map((asset) => (
              <div
                key={asset._id}
                className="flex items-start justify-between gap-3 rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] p-4"
              >
                <div className="min-w-0">
                  <span className="inline-block rounded-full border border-[#37ABFF]/30 bg-[#0E33F3]/10 px-2 py-0.5 text-[10px] font-semibold text-[#57A4F2]">
                    {ASSET_CATEGORY_LABELS[asset.category] ?? asset.category}
                  </span>
                  <h4 className="mt-2 truncate text-sm font-semibold text-white">
                    {asset.name}
                  </h4>
                  {asset.note && (
                    <p className="mt-0.5 truncate text-[11px] text-zinc-500">
                      {asset.note}
                    </p>
                  )}
                  <p className="mt-2 text-base font-bold text-zinc-100 tabular-nums">
                    {formatMoney(asset.value, currencySymbol)}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(asset)}
                    className="rounded-lg border border-[#3E4C59]/65 bg-white/5 p-1.5 text-zinc-300 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
                    title="Edit asset"
                    aria-label="Edit asset"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteAsset(asset._id)}
                    className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-rose-400"
                    title="Delete asset"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingAsset(null);
        }}
        title={editingAsset ? "Edit Asset / Holding" : "Add Asset / Holding"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Asset Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Nifty 50 Index Fund, Sovereign Gold, Emergency Cash"
              className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AssetCategory)}
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
              >
                {Object.entries(ASSET_CATEGORY_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Current Value ({currencySymbol})
              </label>
              <input
                type="number"
                required
                min={0}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="50000"
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Note (optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Account, broker, or locker detail"
              className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#0E33F3] py-2.5 text-sm font-semibold text-white transition hover:bg-[#2F51FF] disabled:opacity-60"
          >
            {saving
              ? "Saving Asset..."
              : editingAsset
                ? "Update Asset"
                : "Save Asset"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
