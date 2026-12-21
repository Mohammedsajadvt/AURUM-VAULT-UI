"use client";

import { Bot, Send, Sparkles, User } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import type { IntelligenceData } from "@/lib/types";

interface AssistantSectionProps {
  intelligence: IntelligenceData;
  activeMonth: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  highlights?: string[];
}

const QUICK_PROMPTS = [
  "Give me my complete monthly financial summary",
  "Identify unnecessary expenses and spending anomalies",
  "Suggest ways to improve my monthly savings",
  "Explain my spending trends and top categories",
  "Which EMI or debt should I prioritize?",
  "Predict my next month balance and low-balance risks",
];

function FormattedResponse({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1.5 text-xs leading-relaxed text-zinc-200">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={i}>
            {parts.map((part, j) =>
              part.startsWith("**") && part.endsWith("**") ? (
                <strong key={j} className="font-semibold text-[#A0CCF8]">
                  {part.slice(2, -2)}
                </strong>
              ) : (
                <span key={j}>{part}</span>
              ),
            )}
          </p>
        );
      })}
    </div>
  );
}

export function AssistantSection({
  intelligence,
  activeMonth,
}: AssistantSectionProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: `Hello! I am your **Aurum Vault AI Financial Assistant**. I analyze your real salary, expenses, EMIs, bills, debts, net worth, and savings goals for **${activeMonth}**.\n\nAsk me anything below or pick a quick audit prompt.`,
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  async function askQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await api.askAssistant(trimmed, activeMonth);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.answer,
          highlights: res.highlights,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          content:
            err instanceof Error
              ? `Could not analyze right now: ${err.message}`
              : "Could not analyze right now.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Intelligence Pulse */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#37ABFF]/30 bg-gradient-to-br from-[#1F2933] via-[#0F1B26] to-[#0F1B26] p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#37ABFF]/40 bg-[#0E33F3]/15 text-[#57A4F2]">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">
              Aurum AI Financial Assistant
            </h2>
            <p className="text-xs text-zinc-400">
              Grounded directly in your {activeMonth} vault, anomalies ({intelligence.analytics.anomalies.length}), and 12-month forecast
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full border border-[#3E4C59]/65 bg-[#1F2933] px-3 py-1 text-[11px] text-zinc-300">
            Emergency Runway:{" "}
            <strong className="text-[#57A4F2]">
              {intelligence.savingsPlanner.liquidCoverageMonths} mo
            </strong>
          </span>
          <span className="rounded-full border border-[#3E4C59]/65 bg-[#1F2933] px-3 py-1 text-[11px] text-zinc-300">
            MoM Spend:{" "}
            <strong className="text-[#57A4F2]">
              {intelligence.analytics.momChangePercent >= 0 ? "+" : ""}
              {intelligence.analytics.momChangePercent}%
            </strong>
          </span>
        </div>
      </div>

      {/* Quick Prompt Chips */}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={loading}
            onClick={() => void askQuestion(prompt)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#3E4C59]/65 bg-[#0F1B26] px-3 py-2 text-xs text-zinc-300 transition hover:border-[#37ABFF]/50 hover:text-[#A0CCF8] disabled:opacity-50"
          >
            <Sparkles className="h-3 w-3 text-[#57A4F2]" />
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#0F1B26] p-4 sm:p-5 space-y-4">
        <div className="max-h-[420px] space-y-4 overflow-y-auto pr-1">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {msg.role === "assistant" && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#37ABFF]/35 bg-[#0E33F3]/15 text-[#57A4F2]">
                  <Bot className="h-4 w-4" />
                </div>
              )}

              <div
                className={`max-w-2xl rounded-2xl px-4 py-3 ${
                  msg.role === "user"
                    ? "bg-[#0E33F3] text-white text-xs font-medium"
                    : "border border-[#3E4C59]/55 bg-[#1F2933] text-zinc-200"
                }`}
              >
                {msg.role === "user" ? (
                  <p>{msg.content}</p>
                ) : (
                  <>
                    <FormattedResponse text={msg.content} />
                    {msg.highlights && msg.highlights.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#3E4C59]/55 pt-2.5">
                        {msg.highlights.map((h) => (
                          <span
                            key={h}
                            className="rounded-md bg-[#0E33F3]/10 px-2 py-0.5 text-[10px] font-medium text-[#57A4F2]"
                          >
                            {h}
                          </span>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              {msg.role === "user" && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#3E4C59] bg-white/5 text-zinc-200">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#37ABFF]/35 bg-[#0E33F3]/15 text-[#57A4F2]">
                <Bot className="h-4 w-4" />
              </div>
              <div className="rounded-2xl border border-[#3E4C59]/55 bg-[#1F2933] px-4 py-3 text-xs text-zinc-400">
                Analyzing your financial data...
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askQuestion(input);
          }}
          className="flex gap-2 border-t border-[#3E4C59]/55 pt-4"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about spending, savings improvements, EMIs, or next month's forecast..."
            className="flex-1 rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-4 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0E33F3] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2F51FF] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            Ask
          </button>
        </form>
      </div>
    </div>
  );
}
