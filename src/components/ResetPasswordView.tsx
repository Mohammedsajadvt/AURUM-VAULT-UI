"use client";

import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  PiggyBank,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export function ResetPasswordView() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() || "";
  const emailParam = searchParams.get("email")?.trim() || "";

  const [checking, setChecking] = useState(Boolean(token));
  const [tokenValid, setTokenValid] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    token ? null : "Missing password reset token.",
  );
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    api
      .verifyResetToken(token, emailParam || undefined)
      .then(() => {
        if (!cancelled) {
          setTokenValid(true);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setTokenValid(false);
          setError(
            err instanceof Error
              ? err.message
              : "Invalid or expired password reset link.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, emailParam]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.resetPassword({
        token,
        password,
        ...(emailParam ? { email: emailParam } : {}),
      });
      setSuccessMessage(res.message);
      setTokenValid(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to reset password.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#242D35] text-zinc-100 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-[#3E4C59]/65 bg-[#0F1B26] p-7 sm:p-8 shadow-2xl shadow-black/80 space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#37ABFF]/40 bg-gradient-to-br from-[#2F51FF]/25 to-[#0E33F3]/5 text-[#57A4F2]">
            <PiggyBank className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white">
              AURUM VAULT
            </h1>
            <p className="text-xs text-zinc-400">Account Recovery</p>
          </div>
        </div>

        {checking ? (
          <div className="flex items-center gap-3 rounded-2xl border border-[#3E4C59]/55 bg-[#1F2933] p-4 text-xs text-zinc-300">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#37ABFF] border-t-transparent" />
            Verifying your reset link...
          </div>
        ) : successMessage ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-xs text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <p className="font-semibold">Password Updated</p>
                <p className="mt-1 text-emerald-200/80">{successMessage}</p>
              </div>
            </div>
            <Link
              href="/"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0E33F3] py-3 text-sm font-semibold text-white transition hover:bg-[#2F51FF]"
            >
              <ArrowLeft className="h-4 w-4" />
              Return to Sign In
            </Link>
          </div>
        ) : !tokenValid ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-2xl border border-[#37ABFF]/40 bg-[#0E33F3]/10 p-4 text-xs text-[#A0CCF8]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#57A4F2]" />
              <div>
                <p className="font-semibold">Reset Link Unavailable</p>
                <p className="mt-1 text-zinc-300">
                  {error || "This link has expired or already been used."}
                </p>
              </div>
            </div>
            <Link
              href="/"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#3E4C59]/65 py-3 text-xs font-semibold text-zinc-200 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Aurum Vault
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Set a new password
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Choose a strong password (at least 6 characters).
              </p>
            </div>

            {error && (
              <div className="rounded-xl border border-[#37ABFF]/40 bg-[#0E33F3]/10 px-3.5 py-2.5 text-xs text-[#A0CCF8]">
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="reset-password"
                className="mb-1.5 block text-xs font-medium text-zinc-400"
              >
                New Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  id="reset-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] py-2.5 pl-10 pr-10 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirm-reset-password"
                className="mb-1.5 block text-xs font-medium text-zinc-400"
              >
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  id="confirm-reset-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] py-2.5 pl-10 pr-3.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#0E33F3] py-3 text-sm font-semibold text-white transition hover:bg-[#2F51FF] disabled:opacity-60"
            >
              {submitting ? "Updating Password..." : "Update Password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
