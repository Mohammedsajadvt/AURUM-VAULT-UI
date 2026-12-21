"use client";

import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { CATEGORY_ICON_OPTIONS, getCategoryIcon } from "@/lib/icons";
import type { CategoryItem } from "@/lib/types";
import { Modal } from "./Modal";

interface ManageCategoriesModalProps {
  open: boolean;
  onClose: () => void;
  type: "EXPENSE" | "BILL";
  categories: CategoryItem[];
  currencySymbol: string;
  onCreate: (payload: {
    name: string;
    type: "EXPENSE" | "BILL";
    icon?: string;
    quickAmount?: number;
  }) => Promise<void>;
  onUpdate: (
    id: string,
    payload: { name?: string; icon?: string; quickAmount?: number },
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function ManageCategoriesModal({
  open,
  onClose,
  type,
  categories,
  currencySymbol,
  onCreate,
  onUpdate,
  onDelete,
}: ManageCategoriesModalProps) {
  const [name, setName] = useState("");
  const [icon, setIcon] = useState(type === "BILL" ? "receipt" : "tag");
  const [quickAmount, setQuickAmount] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editIcon, setEditIcon] = useState("tag");
  const [editQuick, setEditQuick] = useState("");
  const [saving, setSaving] = useState(false);

  const filtered = categories.filter((c) => c.type === type);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onCreate({
        name: name.trim(),
        type,
        icon,
        quickAmount: type === "EXPENSE" ? Number(quickAmount) || 0 : 0,
      });
      setName("");
      setQuickAmount("");
      setIcon(type === "BILL" ? "receipt" : "tag");
    } finally {
      setSaving(false);
    }
  }

  function startEdit(cat: CategoryItem) {
    setEditingId(cat._id);
    setEditName(cat.name);
    setEditIcon(cat.icon || "tag");
    setEditQuick(cat.quickAmount ? String(cat.quickAmount) : "");
  }

  async function saveEdit(id: string) {
    if (!editName.trim()) return;
    setSaving(true);
    try {
      await onUpdate(id, {
        name: editName.trim(),
        icon: editIcon,
        quickAmount: type === "EXPENSE" ? Number(editQuick) || 0 : 0,
      });
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        type === "EXPENSE"
          ? "Manage Expense Categories"
          : "Manage Bill Categories"
      }
      subtitle="Create, rename, or remove categories and customize 1-tap quick log amounts."
    >
      <div className="space-y-5">
        <form
          onSubmit={handleCreate}
          autoComplete="off"
          className="space-y-3 rounded-2xl border border-[#3E4C59]/65 bg-[#1F2933] p-4"
        >
          <p className="text-xs font-semibold text-[#57A4F2]">
            Add New Category
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              autoComplete="off"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                type === "EXPENSE" ? "e.g. Gym, Snacks, Parking" : "e.g. Gas, Water"
              }
              className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#0F1B26] px-3 py-2 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
            />
            {type === "EXPENSE" && (
              <input
                type="number"
                min="0"
                step="any"
                autoComplete="off"
                value={quickAmount}
                onChange={(e) => setQuickAmount(e.target.value)}
                placeholder={`Quick log ${currencySymbol} (optional)`}
                className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#0F1B26] px-3 py-2 text-sm text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
              />
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_ICON_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = icon === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setIcon(opt.key)}
                  title={opt.label}
                  className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] transition ${
                    active
                      ? "border-[#37ABFF] bg-[#0E33F3]/15 text-[#57A4F2]"
                      : "border-[#3E4C59]/65 bg-[#0F1B26] text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0E33F3] py-2 text-xs font-semibold text-white transition hover:bg-[#2F51FF] disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Category
          </button>
        </form>

        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {filtered.map((cat) => {
            const Icon = getCategoryIcon(cat.icon, cat.name);
            const isEditing = editingId === cat._id;

            if (isEditing) {
              return (
                <div
                  key={cat._id}
                  className="space-y-2.5 rounded-xl border border-[#37ABFF]/40 bg-[#1F2933] p-3"
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      autoComplete="off"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="rounded-lg border border-[#3E4C59]/65 bg-[#0F1B26] px-3 py-1.5 text-xs text-zinc-100 outline-none focus:border-[#37ABFF]"
                    />
                    {type === "EXPENSE" && (
                      <input
                        type="number"
                        min="0"
                        step="any"
                        autoComplete="off"
                        placeholder="Quick log amount"
                        value={editQuick}
                        onChange={(e) => setEditQuick(e.target.value)}
                        className="rounded-lg border border-[#3E4C59]/65 bg-[#0F1B26] px-3 py-1.5 text-xs text-zinc-100 tabular-nums outline-none focus:border-[#37ABFF]"
                      />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1">
                      {CATEGORY_ICON_OPTIONS.map((opt) => {
                        const OptIcon = opt.icon;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setEditIcon(opt.key)}
                            title={opt.label}
                            className={`rounded-md border p-1 ${
                              editIcon === opt.key
                                ? "border-[#37ABFF] bg-[#0E33F3]/15 text-[#57A4F2]"
                                : "border-[#3E4C59]/65 text-zinc-400"
                            }`}
                          >
                            <OptIcon className="h-3 w-3" />
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-[#3E4C59]/65 px-2.5 py-1 text-[11px] text-zinc-300"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => void saveEdit(cat._id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0E33F3] px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        <Check className="h-3 w-3" />
                        Save
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={cat._id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#3E4C59]/55 bg-[#1F2933] px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#37ABFF]/25 bg-[#0E33F3]/10 text-[#57A4F2]">
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-100">
                      {cat.name}
                    </p>
                    {type === "EXPENSE" && cat.quickAmount > 0 && (
                      <p className="text-[11px] text-[#57A4F2] tabular-nums">
                        1-Tap Quick Log: {currencySymbol}
                        {cat.quickAmount}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEdit(cat)}
                    className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/5 hover:text-[#57A4F2]"
                    aria-label={`Edit ${cat.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDelete(cat._id)}
                    className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-zinc-200"
                    aria-label={`Delete ${cat.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
