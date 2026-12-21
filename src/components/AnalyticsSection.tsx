"use client";

import {
  AlertTriangle,
  BarChart3,
  Flame,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";
import { formatMoney } from "@/lib/api";
import type { IntelligenceData } from "@/lib/types";
import {
  BarComparisonChart,
  DonutBreakdownChart,
  TrendAreaChart,
} from "./Charts";

interface AnalyticsSectionProps {
  intelligence: IntelligenceData;
  currencySymbol: string;
}

export function AnalyticsSection({
  intelligence,
  currencySymbol,
}: AnalyticsSectionProps) {
  const { analytics } = intelligence;
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("weekly");

  const momUp = analytics.momChangePercent > 0;

  return (
    <div className="space-y-6">
      {/* KPI Header */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>This Month Expenses</span>
            <BarChart3 className="h-4 w-4 text-[#57A4F2]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">
            {formatMoney(analytics.totalThisMonth, currencySymbol)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            6-mo avg: {formatMoney(analytics.monthlyAverageTotal, currencySymbol)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>vs Previous Month</span>
            {momUp ? (
              <TrendingUp className="h-4 w-4 text-rose-400" />
            ) : (
              <TrendingDown className="h-4 w-4 text-emerald-400" />
            )}
          </div>
          <p
            className={`mt-2 text-2xl font-bold tabular-nums ${
              momUp ? "text-rose-200" : "text-emerald-300"
            }`}
          >
            {analytics.momChangePercent >= 0 ? "+" : ""}
            {analytics.momChangePercent}%
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            Prev month: {formatMoney(analytics.totalPrevMonth, currencySymbol)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Average Daily Spend</span>
            <Flame className="h-4 w-4 text-[#57A4F2]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">
            {formatMoney(analytics.avgDailySpend, currencySymbol)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            Across {analytics.dailyReport.length} active spend day(s)
          </p>
        </div>

        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Spending Anomalies</span>
            <AlertTriangle className="h-4 w-4 text-[#57A4F2]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white tabular-nums">
            {analytics.anomalies.length}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            {analytics.anomalies.length > 0
              ? "Unusual spikes flagged below"
              : "No abnormal spikes detected"}
          </p>
        </div>
      </div>

      {/* Daily / Weekly / Monthly Report Switcher */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Spending Reports & Trends
              </h3>
              <p className="text-xs text-zinc-400">
                Switch between daily, weekly, and 6-month trend views
              </p>
            </div>
            <div className="flex rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] p-1">
              {(["daily", "weekly", "monthly"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setPeriod(tab)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    period === tab
                      ? "bg-[#0E33F3] text-white"
                      : "text-zinc-400 hover:text-zinc-100"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {period === "daily" && (
            <BarComparisonChart
              bars={analytics.dailyReport.map((d) => ({
                label: String(d.day),
                value: d.amount,
                note: `${d.count} tx on ${d.date}`,
              }))}
              currencySymbol={currencySymbol}
              emptyText="No daily expenses recorded in this month"
            />
          )}

          {period === "weekly" && (
            <BarComparisonChart
              bars={analytics.weeklyReport.map((w) => ({
                label: w.label.split(" ")[0] + " " + w.label.split(" ")[1],
                value: w.amount,
                note: `${w.count} tx`,
              }))}
              currencySymbol={currencySymbol}
            />
          )}

          {period === "monthly" && (
            <TrendAreaChart
              points={analytics.monthlyReport.map((m) => ({
                label: m.month,
                value: m.total,
                sublabel: `${m.count} transactions`,
              }))}
              currencySymbol={currencySymbol}
            />
          )}
        </div>

        {/* Category-wise Spending Chart + Top Categories */}
        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5 lg:col-span-5 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Category Distribution
            </h3>
            <p className="text-xs text-zinc-400">
              Share of personal expenses in {intelligence.month}
            </p>
          </div>

          <DonutBreakdownChart
            slices={analytics.categoryComparison.map((c) => ({
              label: c.category,
              value: c.currentAmount,
            }))}
            currencySymbol={currencySymbol}
            centerLabel="Total Spend"
            centerValue={formatMoney(analytics.totalThisMonth, currencySymbol)}
          />

          {analytics.topCategories.length > 0 && (
            <div className="border-t border-[#3E4C59]/55 pt-4 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57A4F2]">
                Highest Spending Categories
              </p>
              {analytics.topCategories.map((cat, idx) => (
                <div
                  key={cat.category}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="text-zinc-200">
                    #{idx + 1} {cat.category}
                  </span>
                  <span className="font-semibold text-white tabular-nums">
                    {formatMoney(cat.currentAmount, currencySymbol)} (
                    {cat.sharePercent}%)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Category MoM Comparison + Anomalies */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5 lg:col-span-7">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-white">
              Month-over-Month Category Comparison
            </h3>
            <p className="text-xs text-zinc-400">
              Comparing {intelligence.month} against the previous month
            </p>
          </div>
          {analytics.categoryComparison.length === 0 ? (
            <p className="text-xs text-zinc-500">
              No category spend recorded across this or the prior month.
            </p>
          ) : (
            <div className="space-y-3">
              {analytics.categoryComparison.map((cat) => (
                <div
                  key={cat.category}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] px-4 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-zinc-100">{cat.category}</p>
                    <p className="text-[11px] text-zinc-500 tabular-nums">
                      Prev: {formatMoney(cat.previousAmount, currencySymbol)}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-bold text-white">
                      {formatMoney(cat.currentAmount, currencySymbol)}
                    </p>
                    <p
                      className={`text-[11px] font-semibold ${
                        cat.changePercent > 0
                          ? "text-rose-300"
                          : cat.changePercent < 0
                            ? "text-emerald-300"
                            : "text-zinc-500"
                      }`}
                    >
                      {cat.changePercent >= 0 ? "+" : ""}
                      {cat.changePercent}% MoM
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-5 lg:col-span-5">
          <div className="mb-4 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[#57A4F2]" />
            <div>
              <h3 className="text-sm font-semibold text-white">
                Expense Anomaly Detection
              </h3>
              <p className="text-xs text-zinc-400">
                Flags spikes vs your multi-month spending baseline
              </p>
            </div>
          </div>

          {analytics.anomalies.length === 0 ? (
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs text-emerald-200">
              All spending categories and single transactions are within your normal historical pattern.
            </div>
          ) : (
            <div className="space-y-3">
              {analytics.anomalies.map((anom) => (
                <div
                  key={anom.id}
                  className={`rounded-xl border p-3.5 text-xs ${
                    anom.severity === "HIGH"
                      ? "border-rose-500/35 bg-rose-500/10"
                      : "border-[#37ABFF]/35 bg-[#0E33F3]/10"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      {anom.title}
                    </span>
                    <span className="font-bold text-[#A0CCF8] tabular-nums">
                      {formatMoney(anom.amount, currencySymbol)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-zinc-300">{anom.reason}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
