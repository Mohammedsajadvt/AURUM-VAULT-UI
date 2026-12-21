"use client";

import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  PiggyBank,
  RefreshCw,
  ShieldCheck,
  User,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, setAuthSession } from "@/lib/api";
import type { AuthResponse } from "@/lib/types";

interface AuthViewProps {
  onSuccess: (auth: AuthResponse) => void;
}

const HIGHLIGHTS = [
  "Track your monthly salary and live bank balance in one place",
  "Stay on top of EMIs, bills, and personal debt repayments",
  "Manage family home allowance and daily petrol, tea, food & travel",
  "Set savings goals and monitor your monthly savings rate",
];

export function AuthView({ onSuccess }: AuthViewProps) {
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [forgotStep, setForgotStep] = useState<"request" | "verify">("request");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpSlots, setOtpSlots] = useState<string[]>([
    "",
    "",
    "",
    "",
    "",
    "",
  ]);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const resetCode = otpSlots.join("");
  const clearOtp = () => setOtpSlots(["", "", "", "", "", ""]);

  function fillOtpFrom(index: number, raw: string) {
    const digits = raw.replace(/\D/g, "");
    if (!digits) return;
    const start = digits.length >= 6 ? 0 : index;
    const next = [...otpSlots];
    for (let i = 0; i < digits.length && start + i < 6; i++) {
      next[start + i] = digits[i];
    }
    setOtpSlots(next);
    otpRefs.current[Math.min(5, start + digits.length)]?.focus();
  }
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [signupUnlocked, setSignupUnlocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendingCode, setResendingCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    api.health().catch(() => undefined);
  }, []);

  function switchMode(nextMode: "signin" | "signup" | "forgot") {
    setMode(nextMode);
    setForgotStep("request");
    setError(null);
    setNotice(null);
    setName("");
    if (nextMode !== "forgot") {
      setEmail("");
    }
    setPassword("");
    clearOtp();
    setConfirmPassword("");
    setShowPassword(false);
    setSignupUnlocked(false);
  }

  async function handleResendCode() {
    if (!email.trim()) return;
    setError(null);
    setNotice(null);
    setResendingCode(true);
    try {
      const res = await api.forgotPassword(email.trim());
      clearOtp();
      setNotice(res.message);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to resend verification code.",
      );
    } finally {
      setResendingCode(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (mode === "forgot") {
        if (forgotStep === "request") {
          const res = await api.forgotPassword(email.trim());
          if (res.email) setEmail(res.email);
          clearOtp();
          setPassword("");
          setConfirmPassword("");
          setForgotStep("verify");
          setNotice(res.message);
          return;
        }

        const cleanCode = resetCode.replace(/\D/g, "");
        if (cleanCode.length !== 6 || otpSlots.some((d) => !d)) {
          setError("Enter the 6-digit verification code sent to your email.");
          return;
        }
        if (password.length < 6) {
          setError("New password must be at least 6 characters.");
          return;
        }
        if (password !== confirmPassword) {
          setError("Passwords do not match.");
          return;
        }

        const res = await api.resetPassword({
          email: email.trim(),
          token: cleanCode,
          password,
        });
        const preservedEmail = email.trim();
        setMode("signin");
        setForgotStep("request");
        setEmail(preservedEmail);
        setPassword("");
        clearOtp();
        setConfirmPassword("");
        setShowPassword(false);
        setNotice(res.message);
        return;
      }
      const auth =
        mode === "signup"
          ? await api.signUp({
              name: name.trim(),
              email: email.trim(),
              password,
            })
          : await api.signIn({
              email: email.trim(),
              password,
            });
      setAuthSession(auth);
      onSuccess(auth);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Authentication failed",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#242D35] text-zinc-100 flex items-center justify-center px-4 py-10">
      <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl border border-[#3E4C59]/65 bg-[#0F1B26] shadow-2xl shadow-black/80 lg:grid-cols-12">
        {/* Brand & Value Panel */}
        <div className="flex flex-col justify-between border-b border-[#3E4C59]/55 bg-gradient-to-br from-[#1F2933] via-[#0F1B26] to-[#0F1B26] p-7 sm:p-9 lg:col-span-5 lg:border-b-0 lg:border-r">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#37ABFF]/40 bg-gradient-to-br from-[#2F51FF]/25 to-[#0E33F3]/5 text-[#57A4F2]">
                <PiggyBank className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-base font-bold tracking-tight text-white">
                  AURUM VAULT
                </h1>
                <p className="text-xs text-zinc-400">Personal Savings OS</p>
              </div>
            </div>

            <div>
              <h2 className="text-2xl font-bold tracking-tight text-white">
                Your finances, strictly yours.
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Sign in or create your personal account to manage your salary, bank balance, EMIs, bills, debts, family support, and daily expenses.
              </p>
            </div>

            <ul className="space-y-3 pt-2">
              {HIGHLIGHTS.map((text) => (
                <li
                  key={text}
                  className="flex items-start gap-2.5 text-xs text-zinc-300"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#57A4F2]" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 flex items-center gap-2 rounded-xl border border-[#37ABFF]/25 bg-[#0E33F3]/10 px-3.5 py-2.5 text-[11px] text-[#57A4F2]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Private & encrypted personal finance workspace</span>
          </div>
        </div>

        {/* Auth Form Panel */}
        <div className="p-7 sm:p-9 lg:col-span-7">
          <div className="mb-6 flex rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] p-1">
            <button
              type="button"
              onClick={() => switchMode("signin")}
              className={`flex-1 rounded-lg py-2.5 text-xs font-semibold transition ${
                mode === "signin" || mode === "forgot"
                  ? "bg-[#0E33F3] text-white"
                  : "text-zinc-400 hover:text-zinc-100"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className={`flex-1 rounded-lg py-2.5 text-xs font-semibold transition ${
                mode === "signup"
                  ? "bg-[#0E33F3] text-white"
                  : "text-zinc-400 hover:text-zinc-100"
              }`}
            >
              Create Account
            </button>
          </div>

          <div className="mb-5">
            <h3 className="text-xl font-semibold text-white">
              {mode === "signin"
                ? "Welcome back"
                : mode === "forgot"
                  ? forgotStep === "verify"
                    ? "Enter verification code"
                    : "Reset your password"
                  : "Create your savings vault"}
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              {mode === "signin"
                ? "Enter your email and password to access your vault."
                : mode === "forgot"
                  ? forgotStep === "verify"
                    ? "Enter the 6-digit code sent to your registered email and choose a new password."
                    : "Enter your registered email to verify your account and receive a 6-digit reset code."
                  : "Set up your private space for salary, bills, expenses, and goals."}
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-[#37ABFF]/40 bg-[#0E33F3]/10 px-3.5 py-2.5 text-xs text-[#A0CCF8]">
              {error}
            </div>
          )}

          {notice && (
            <div className="mb-4 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
              {notice}
            </div>
          )}

          <form
            key={`${mode}-${forgotStep}`}
            onSubmit={handleSubmit}
            autoComplete={mode === "signin" ? "on" : "off"}
            className="space-y-4"
          >
            {mode === "signup" && (
              <div>
                <label
                  htmlFor="signup-name"
                  className="mb-1.5 block text-xs font-medium text-zinc-400"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    id="signup-name"
                    name="vault_display_label"
                    type="text"
                    required
                    minLength={2}
                    autoComplete="one-time-code"
                    data-lpignore="true"
                    data-form-type="other"
                    readOnly={!signupUnlocked}
                    onFocus={() => setSignupUnlocked(true)}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] py-2.5 pl-10 pr-3.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
                  />
                </div>
              </div>
            )}

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor={mode === "signin" ? "signin-email" : "signup-email"}
                  className="block text-xs font-medium text-zinc-400"
                >
                  Email Address
                </label>
                {mode === "forgot" && forgotStep === "verify" && (
                  <button
                    type="button"
                    onClick={() => {
                      setForgotStep("request");
                      setError(null);
                      setNotice(null);
                    }}
                    className="text-xs font-medium text-[#57A4F2] hover:underline"
                  >
                    Change email
                  </button>
                )}
              </div>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  id={mode === "signin" ? "signin-email" : "signup-email"}
                  name={mode === "signin" ? "email" : "vault_contact_handle"}
                  type="email"
                  required
                  autoComplete={mode === "signin" ? "username" : "one-time-code"}
                  data-lpignore={mode === "signup" ? "true" : undefined}
                  data-form-type={mode === "signup" ? "other" : undefined}
                  readOnly={mode === "signup" && !signupUnlocked}
                  onFocus={() => {
                    if (mode === "signup") setSignupUnlocked(true);
                  }}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] py-2.5 pl-10 pr-3.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF] read-only:opacity-75"
                />
              </div>
            </div>

            {mode === "forgot" && forgotStep === "verify" && (
              <>
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="reset-code-0"
                      className="block text-xs font-medium text-zinc-400"
                    >
                      Verification Code (6 Digits)
                    </label>
                    <button
                      type="button"
                      disabled={resendingCode}
                      onClick={() => void handleResendCode()}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#57A4F2] hover:underline disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3 w-3 ${resendingCode ? "animate-spin" : ""}`}
                      />
                      {resendingCode ? "Sending..." : "Send New Code"}
                    </button>
                  </div>
                  <div className="grid grid-cols-6 gap-2">
                    {otpSlots.map((digit, index) => (
                      <input
                        key={index}
                        ref={(el) => {
                          otpRefs.current[index] = el;
                        }}
                        id={`reset-code-${index}`}
                        name={`reset_code_${index}`}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={index === 0 ? 6 : 1}
                        autoComplete={index === 0 ? "one-time-code" : "off"}
                        aria-label={`Verification digit ${index + 1}`}
                        value={digit}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, "");
                          if (digits.length > 1) {
                            fillOtpFrom(index, digits);
                            return;
                          }
                          const next = [...otpSlots];
                          next[index] = digits;
                          setOtpSlots(next);
                          if (digits && index < 5) {
                            otpRefs.current[index + 1]?.focus();
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Backspace" && !digit && index > 0) {
                            const next = [...otpSlots];
                            next[index - 1] = "";
                            setOtpSlots(next);
                            otpRefs.current[index - 1]?.focus();
                          } else if (e.key === "ArrowLeft" && index > 0) {
                            e.preventDefault();
                            otpRefs.current[index - 1]?.focus();
                          } else if (e.key === "ArrowRight" && index < 5) {
                            e.preventDefault();
                            otpRefs.current[index + 1]?.focus();
                          }
                        }}
                        onPaste={(e) => {
                          const pasted = e.clipboardData
                            .getData("text")
                            .replace(/\D/g, "")
                            .slice(0, 6);
                          if (!pasted) return;
                          e.preventDefault();
                          fillOtpFrom(index, pasted);
                        }}
                        className="h-11 w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] text-center font-mono text-base font-semibold text-zinc-100 outline-none transition focus:border-[#37ABFF]"
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="forgot-new-password"
                    className="mb-1.5 block text-xs font-medium text-zinc-400"
                  >
                    New Password (min 6 characters)
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <input
                      id="forgot-new-password"
                      name="forgot_new_password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] py-2.5 pl-10 pr-10 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label="Toggle password visibility"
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
                    htmlFor="forgot-confirm-password"
                    className="mb-1.5 block text-xs font-medium text-zinc-400"
                  >
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <input
                      id="forgot-confirm-password"
                      name="forgot_confirm_password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] py-2.5 pl-10 pr-3.5 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
                    />
                  </div>
                </div>
              </>
            )}

            {mode !== "forgot" && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor={
                      mode === "signin" ? "signin-password" : "signup-password"
                    }
                    className="block text-xs font-medium text-zinc-400"
                  >
                    Password {mode === "signup" ? "(min 6 characters)" : ""}
                  </label>
                  {mode === "signin" && (
                    <button
                      type="button"
                      onClick={() => switchMode("forgot")}
                      className="text-xs font-medium text-[#57A4F2] hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    id={mode === "signin" ? "signin-password" : "signup-password"}
                    name={mode === "signin" ? "password" : "vault_new_secret"}
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={mode === "signup" ? 6 : 1}
                    autoComplete={
                      mode === "signin" ? "current-password" : "new-password"
                    }
                    data-lpignore={mode === "signup" ? "true" : undefined}
                    data-form-type={mode === "signup" ? "other" : undefined}
                    readOnly={mode === "signup" && !signupUnlocked}
                    onFocus={() => {
                      if (mode === "signup") setSignupUnlocked(true);
                    }}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-[#3E4C59]/65 bg-[#1F2933] py-2.5 pl-10 pr-10 text-sm text-zinc-100 outline-none focus:border-[#37ABFF]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label="Toggle password visibility"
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
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full rounded-xl bg-[#0E33F3] py-3 text-sm font-semibold text-white transition hover:bg-[#2F51FF] disabled:opacity-60"
            >
              {loading
                ? mode === "signup"
                  ? "Creating Vault..."
                  : mode === "forgot"
                    ? forgotStep === "verify"
                      ? "Resetting Password..."
                      : "Verifying & Sending Code..."
                    : "Signing In..."
                : mode === "signup"
                  ? "Create Account & Enter Vault"
                  : mode === "forgot"
                    ? forgotStep === "verify"
                      ? "Verify Code & Reset Password"
                      : "Verify Email & Send Code"
                    : "Sign In to Vault"}
            </button>

            {mode === "forgot" && forgotStep === "request" && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setNotice(null);
                  setForgotStep("verify");
                }}
                className="w-full rounded-xl border border-[#3E4C59]/65 py-2.5 text-xs font-medium text-zinc-300 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
              >
                Already have a code? Enter it
              </button>
            )}

            {mode === "forgot" && (
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className="w-full rounded-xl border border-[#3E4C59]/65 py-2.5 text-xs font-medium text-zinc-300 transition hover:border-[#37ABFF]/40 hover:text-[#57A4F2]"
              >
                Back to Sign In
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
