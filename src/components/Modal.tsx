"use client";

import { ChevronLeft, X } from "lucide-react";
import { useEffect, type ReactNode } from "react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  variant?: "default" | "expense";
  children: ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  variant = "default",
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isExpense = variant === "expense";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className={
          isExpense
            ? "w-full max-w-lg rounded-t-[24px] border border-[#3E4C59]/60 bg-[#242D35] p-5 shadow-2xl shadow-black/80 sm:rounded-[24px] sm:p-6 max-h-[92vh] overflow-y-auto"
            : "w-full max-w-lg rounded-t-[24px] border border-[#3E4C59]/60 bg-[#0F1B26] p-5 shadow-2xl shadow-black/80 sm:rounded-[24px] sm:p-6 max-h-[90vh] overflow-y-auto"
        }
        onClick={(e) => e.stopPropagation()}
      >
        {isExpense ? (
          <div className="mb-5 relative flex items-center justify-center min-h-[36px]">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="absolute left-0 flex h-8 w-8 items-center justify-center rounded-full border border-[#9BA1A8]/50 bg-[#0F1B26]/70 text-[#F5F6F7] transition hover:border-[#37ABFF] hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="px-10 text-center">
              <h3 className="text-[18px] font-semibold tracking-[0.02em] text-[#F5F6F7]">
                {title}
              </h3>
              {subtitle && (
                <p className="mt-0.5 text-[11px] text-[#B0B8BF]">{subtitle}</p>
              )}
            </div>
          </div>
        ) : (
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold tracking-tight text-[#F5F6F7]">
                {title}
              </h3>
              {subtitle && (
                <p className="mt-0.5 text-xs text-[#B0B8BF]">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="rounded-lg border border-[#3E4C59] bg-[#1F2933] p-1.5 text-[#B0B8BF] transition hover:border-[#37ABFF] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
