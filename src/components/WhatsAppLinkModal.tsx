"use client";

import {
  CheckCircle2,
  Loader2,
  QrCode,
  RefreshCw,
  Smartphone,
  Unplug,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { WhatsAppSessionStatus } from "@/lib/types";
import { Modal } from "./Modal";

interface WhatsAppLinkModalProps {
  open: boolean;
  onClose: () => void;
  status: WhatsAppSessionStatus | null;
  onStatusChange: (next: WhatsAppSessionStatus) => void;
}

export function WhatsAppLinkModal({
  open,
  onClose,
  status,
  onStatusChange,
}: WhatsAppLinkModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshStatus = useCallback(async () => {
    try {
      const next = await api.getWhatsappStatus();
      onStatusChange(next);
    } catch {
      // ignore transient polling errors
    }
  }, [onStatusChange]);

  useEffect(() => {
    if (!open) return;
    void refreshStatus();
  }, [open, refreshStatus]);

  useEffect(() => {
    if (
      !open ||
      !status ||
      (status.status !== "QR_READY" && status.status !== "CONNECTING")
    ) {
      return;
    }
    const timer = setInterval(() => {
      void refreshStatus();
    }, 2500);
    return () => clearInterval(timer);
  }, [open, status, refreshStatus]);

  async function handleConnect() {
    setLoading(true);
    setError(null);
    try {
      const next = await api.connectWhatsapp();
      onStatusChange(next);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to start WhatsApp QR linking.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleDisconnect() {
    setLoading(true);
    setError(null);
    try {
      const next = await api.disconnectWhatsapp();
      onStatusChange(next);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to disconnect WhatsApp session.",
      );
    } finally {
      setLoading(false);
    }
  }

  const currentStatus = status?.status ?? "DISCONNECTED";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Link Your WhatsApp (QR)"
      subtitle="Scan once with your WhatsApp Linked Devices to auto-send debt payment receipts from your own number."
    >
      <div className="space-y-4">
        {error && (
          <div className="rounded-xl border border-[#37ABFF]/40 bg-[#0E33F3]/10 px-3.5 py-2.5 text-xs text-[#A0CCF8]">
            {error}
          </div>
        )}

        {status?.lastError && currentStatus !== "CONNECTED" && (
          <div className="rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] px-3.5 py-2.5 text-xs text-zinc-300">
            {status.lastError}
          </div>
        )}

        {currentStatus === "CONNECTED" ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-emerald-200">
                  WhatsApp Linked & Ready
                </p>
                <p className="mt-1 text-xs text-emerald-200/80">
                  {status?.phoneNumber
                    ? `Connected number: ${status.phoneNumber}`
                    : "Your WhatsApp account is connected."}
                  {status?.displayName ? ` (${status.displayName})` : ""}
                </p>
                <p className="mt-1.5 text-[11px] text-emerald-200/70">
                  Every debt payment logged for a contact with a WhatsApp number
                  will automatically send them a receipt from your linked
                  account.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#3E4C59] bg-white/5 px-4 py-2.5 text-xs font-semibold text-zinc-200 transition hover:border-red-400/50 hover:text-red-300 disabled:opacity-50"
              >
                <Unplug className="h-3.5 w-3.5" />
                {loading ? "Disconnecting..." : "Disconnect WhatsApp"}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#0E33F3] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#2F51FF]"
              >
                Done
              </button>
            </div>
          </div>
        ) : currentStatus === "QR_READY" && status?.qrDataUrl ? (
          <div className="space-y-4">
            <div className="flex flex-col items-center rounded-2xl border border-[#37ABFF]/30 bg-[#1F2933] p-5 text-center">
              <div className="rounded-2xl bg-white p-3 shadow-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={status.qrDataUrl}
                  alt="Scan this QR code in WhatsApp Linked Devices"
                  className="h-56 w-56"
                />
              </div>
              <div className="mt-4 space-y-1 text-xs text-zinc-300">
                <p className="font-semibold text-[#57A4F2]">
                  Scan with your WhatsApp mobile app
                </p>
                <p className="text-zinc-400">
                  Open WhatsApp → Settings / Menu → Linked Devices → Link a
                  Device
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#57A4F2]" />
                Waiting for scan...
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleConnect}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#3E4C59] bg-white/5 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-[#37ABFF]/40 hover:text-[#57A4F2] disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh QR
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-[#3E4C59]/65 px-4 py-2 text-xs font-medium text-zinc-300"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#3E4C59]/65 bg-[#1F2933] p-4 text-xs text-zinc-300 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-zinc-100">
                <Smartphone className="h-4 w-4 text-[#57A4F2]" />
                <span>How per-user WhatsApp linking works</span>
              </div>
              <ul className="list-disc space-y-1 pl-5 text-zinc-400">
                <li>
                  Your WhatsApp session is private to your Aurum Vault account.
                </li>
                <li>
                  Add a person&apos;s WhatsApp number on any Debt card (e.g.
                  Grandma).
                </li>
                <li>
                  Each time you log a debt payment, Aurum Vault automatically
                  sends them a receipt from your linked WhatsApp number.
                </li>
              </ul>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#3E4C59]/65 px-4 py-2.5 text-xs font-medium text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loading || currentStatus === "CONNECTING"}
                onClick={handleConnect}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0E33F3] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2F51FF] disabled:opacity-60"
              >
                {loading || currentStatus === "CONNECTING" ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Generating QR...
                  </>
                ) : (
                  <>
                    <QrCode className="h-3.5 w-3.5" />
                    Generate QR Code
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
