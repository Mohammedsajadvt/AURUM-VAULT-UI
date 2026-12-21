"use client";

import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Compass,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import { formatMoney } from "@/lib/api";
import type { IntelligenceData } from "@/lib/types";
import { TrendAreaChart } from "./Charts";

interface ForecastSectionProps {
  intelligence: IntelligenceData;
  currencySymbol: string;
}

export function ForecastSection({
  intelligence,
  currencySymbol,
}: ForecastSectionProps) {
  const { forecasting } = intelligence;
  const [horizon, setHorizon] = useState<3 | 6 | 12>(6);

  const visibleProjections = forecasting.projections.slice(0, horizon);
  const horizonTarget = visibleProjections[visibleProjections.length - 1];

  return (
    <div className="space-y-6">
      {/* Low Balance Warnings */}
      {forecasting.lowBalanceWarnings.length > 0 ? (
        <div className="space-y-3">
          {forecasting.lowBalanceWarnings.map((warn, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-xs ${
                warn.severity === "CRITICAL"
                  ? "border-rose-500/40 bg-rose-500/10 text-rose-100"
                  : "border-[#37ABFF]/40 bg-[#0E33F3]/10 text-[#A0CCF8]"
              }`}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">{warn.title}</p>
                <p className="mt-0.5 text-zinc-300">{warn.detail}</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            Healthy liquidity forecast: your current balance covers upcoming EMI, bill, and allowance deductions with positive monthly surplus.
          </span>
        </div>
      )}

      {/* Forecast KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>End-of-Month Balance</span>
            <Wallet className="h-4 w-4 text-[#57A4F2]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">
            {formatMoney(forecasting.endOfCurrentMonthBalance, currencySymbol)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500 tabular-nums">
            {forecasting.salaryCreditedThisMonth
              ? `After ${formatMoney(forecasting.totalUpcomingDeductions, currencySymbol)} remaining dues`
              : `Includes +${formatMoney(forecasting.expectedSalaryIncoming ?? 0, currencySymbol)} pending salary`}
          </p>
        </div>

        <div className="rounded-2xl border border-[#37ABFF]/30 bg-[#0F1B26] p-4">
          <div className="flex items-center justify-between text-xs text-[#57A4F2]">
            <span>Next Month Balance</span>
            <Compass className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">
            {formatMoney(forecasting.nextMonthBalance, currencySymbol)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-400">
            Predicted after next salary cycle
          </p>
        </div>

        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Expected Monthly Savings</span>
            <TrendingUp className="h-4 w-4 text-[#57A4F2]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">
            {formatMoney(forecasting.expectedMonthlySavings, currencySymbol)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            Baseline expense est.: {formatMoney(forecasting.avgMonthlyExpense, currencySymbol)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>{horizon}-Month Projected Balance</span>
            <CalendarClock className="h-4 w-4 text-[#57A4F2]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">
            {formatMoney(horizonTarget?.projectedBalance ?? 0, currencySymbol)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            Est. Net Worth: {formatMoney(horizonTarget?.projectedNetWorth ?? 0, currencySymbol)}
          </p>
        </div>
      </div>

      {/* 3 / 6 / 12-Month Projections Chart + Upcoming Deductions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5 lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white">
                {horizon}-Month Cash Balance Projection
              </h3>
              <p className="text-xs text-zinc-400">
                Automatically reflects EMIs completing during the forecast window
              </p>
            </div>
            <div className="flex rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] p-1">
              {([3, 6, 12] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHorizon(h)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    horizon === h
                      ? "bg-[#0E33F3] text-white"
                      : "text-zinc-400 hover:text-zinc-100"
                  }`}
                >
                  {h}M
                </button>
              ))}
            </div>
          </div>

          <TrendAreaChart
            points={visibleProjections.map((p) => ({
              label: p.month,
              value: p.projectedBalance,
              sublabel: `Savings ${formatMoney(p.projectedSavings, currencySymbol)}`,
            }))}
            currencySymbol={currencySymbol}
          />

          <div className="max-h-56 overflow-y-auto rounded-xl border border-[#3E4C59]/55 bg-[#1F2933]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#0F1B26] text-[10px] uppercase text-zinc-400">
                <tr>
                  <th className="px-3 py-2">Month</th>
                  <th className="px-3 py-2 text-right">EMI Outflow</th>
                  <th className="px-3 py-2 text-right">Est. Savings</th>
                  <th className="px-3 py-2 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 tabular-nums">
                {visibleProjections.map((p) => (
                  <tr key={p.month}>
                    <td className="px-3 py-2 text-zinc-200">
                      {p.month}
                      {p.notes && (
                        <span className="ml-2 rounded-full bg-[#0E33F3]/15 px-2 py-0.5 text-[10px] text-[#57A4F2]">
                          {p.notes}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right text-zinc-400">
                      {formatMoney(p.activeEmiOutflow, currencySymbol)}
                    </td>
                    <td className="px-3 py-2 text-right text-zinc-300">
                      {formatMoney(p.projectedSavings, currencySymbol)}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-[#57A4F2]">
                      {formatMoney(p.projectedBalance, currencySymbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Upcoming EMI & Bill Deductions
              </h3>
              <p className="text-xs text-zinc-400">
                {!forecasting.salaryCreditedThisMonth &&
                (forecasting.preSalaryDuesTotal ?? 0) > 0
                  ? `Pre-salary (≤ day ${forecasting.salaryCutoffDay ?? 5}): ${formatMoney(forecasting.preSalaryDuesTotal ?? 0, currencySymbol)} · Post-salary: ${formatMoney(forecasting.postSalaryDuesTotal ?? 0, currencySymbol)}`
                  : "EMIs fixed-date; Bills & Home flexible"}
              </p>
            </div>
            <span className="text-xs font-semibold text-[#57A4F2] tabular-nums">
              {formatMoney(forecasting.totalUpcomingDeductions, currencySymbol)}
            </span>
          </div>

          {forecasting.upcomingDeductions.length === 0 ? (
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs text-emerald-200">
              All scheduled EMIs, bills, and home allowances for {intelligence.month} are cleared.
            </div>
          ) : (
            <div className="space-y-2.5">
              {forecasting.upcomingDeductions.map((item) => (
                <div
                  key={`${item.type}-${item.id}`}
                  className="flex items-center justify-between rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] px-3.5 py-3 text-xs"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#0E33F3]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#57A4F2]">
                        {item.type}
                      </span>
                      <span className="font-medium text-zinc-100">
                        {item.title}
                      </span>
                      {item.phase === "PRE_SALARY" && (
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-zinc-200">
                          Before Salary
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      {item.dueDay ? `Fixed Day ${item.dueDay}` : "Flexible (no fixed date)"}
                    </p>
                  </div>
                  <span className="font-semibold text-white tabular-nums">
                    {formatMoney(item.amount, currencySymbol)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
