"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  UserPlus,
  X,
} from "lucide-react";
import { evaluatePasswordStrength, sanitizeNextPath } from "@/lib/auth-types";
import { cn } from "@/lib/utils";

interface AuthGateModalProps {
  open: boolean;
  targetPath: string;
  targetLabel?: string;
  initialMode?: "login" | "register";
  forced?: boolean;
  onClose: () => void;
  onAuthenticated: () => Promise<void>;
}

export function AuthGateModal({
  open,
  targetPath,
  targetLabel,
  initialMode = "login",
  forced = false,
  onClose,
  onAuthenticated,
}: AuthGateModalProps) {
  const router = useRouter();
  const safeTarget = sanitizeNextPath(targetPath, "/dashboard");

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setErrorMsg(null);
      setVerifyMsg(null);
      setLoading(false);
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open || forced) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, forced, onClose]);

  if (!open) return null;

  const strength = evaluatePasswordStrength(password);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim().includes("@")) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setErrorMsg("Please enter your password.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || "Invalid email address or password.");
        setLoading(false);
        return;
      }

      await onAuthenticated();
      setLoading(false);
      setPassword("");
      onClose();
      router.push(safeTarget);
      router.refresh();
    } catch {
      setErrorMsg("Network error while signing in. Please try again.");
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (fullName.trim().length < 2) {
      setErrorMsg("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!email.trim().includes("@")) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (!strength.valid) {
      setErrorMsg(
        "Password must be at least 8 characters and include uppercase, lowercase, and a number."
      );
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }
    if (!acceptTerms) {
      setErrorMsg("Please accept the Terms and Conditions to create an account.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          confirmPassword,
          acceptTerms,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        message?: string;
        requiresEmailVerification?: boolean;
      };
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to create account.");
        setLoading(false);
        return;
      }

      if (data.requiresEmailVerification) {
        setVerifyMsg(
          data.message ||
            "Account created! Please check your email and click the verification link before signing in."
        );
        setLoading(false);
        return;
      }

      await onAuthenticated();
      setLoading(false);
      setPassword("");
      setConfirmPassword("");
      onClose();
      router.push(safeTarget);
      router.refresh();
    } catch {
      setErrorMsg("Network error during registration. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-gate-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4 py-6"
      onClick={(e) => {
        if (!forced && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="surface-card toast-card max-h-[92vh] w-full max-w-md overflow-y-auto p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-teal-400">
              Login Required
            </p>
            <h2
              id="auth-gate-title"
              className="mt-1 text-xl font-bold tracking-tight text-white"
            >
              {mode === "login" ? "Sign in to continue" : "Create your account"}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {targetLabel
                ? `Please sign in first to open "${targetLabel}".`
                : "Please sign in first to access BriefReady tools and saved briefs."}
            </p>
          </div>
          {!forced && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Close sign-in modal"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Mode Switcher */}
        <div className="mb-5 grid grid-cols-2 gap-1 rounded-[4px] border border-slate-800 bg-navy-950 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setErrorMsg(null);
              setVerifyMsg(null);
            }}
            className={cn(
              "rounded-[3px] px-3 py-1.5 text-xs font-semibold",
              mode === "login"
                ? "bg-teal-500/20 text-teal-300"
                : "text-slate-400 hover:text-white"
            )}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setErrorMsg(null);
              setVerifyMsg(null);
            }}
            className={cn(
              "rounded-[3px] px-3 py-1.5 text-xs font-semibold",
              mode === "register"
                ? "bg-teal-500/20 text-teal-300"
                : "text-slate-400 hover:text-white"
            )}
          >
            Create Account
          </button>
        </div>

        {verifyMsg ? (
          <div className="space-y-4">
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-lg border border-teal-400/40 bg-teal-500/10 p-4 text-xs text-teal-300"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{verifyMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setVerifyMsg(null);
              }}
              className="btn-primary w-full py-2.5 text-sm"
            >
              Go to Sign In
            </button>
          </div>
        ) : mode === "login" ? (
          <form onSubmit={handleLogin} className="space-y-4" noValidate>
            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label htmlFor="modal-login-email" className="mb-1.5 block text-xs font-medium text-slate-300">
                Email address
              </label>
              <input
                id="modal-login-email"
                type="email"
                autoComplete="email"
                autoFocus
                required
                disabled={loading}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@studio.com"
                className="input-field"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="modal-login-password" className="text-xs font-medium text-slate-300">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  onClick={onClose}
                  className="text-xs font-medium text-teal-400 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="modal-login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  disabled={loading}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input-field pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-white"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full py-2.5 text-sm">
              <Lock className="h-4 w-4" />
              {loading ? "Signing in..." : "Sign In & Continue"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3.5" noValidate>
            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label htmlFor="modal-reg-name" className="mb-1 block text-xs font-medium text-slate-300">
                Full name
              </label>
              <input
                id="modal-reg-name"
                type="text"
                autoComplete="name"
                required
                disabled={loading}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Dhruv Prajapati"
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="modal-reg-email" className="mb-1 block text-xs font-medium text-slate-300">
                Email address
              </label>
              <input
                id="modal-reg-email"
                type="email"
                autoComplete="email"
                required
                disabled={loading}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@studio.com"
                className="input-field"
              />
            </div>

            <div>
              <label htmlFor="modal-reg-password" className="mb-1 block text-xs font-medium text-slate-300">
                Password
              </label>
              <div className="relative">
                <input
                  id="modal-reg-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  disabled={loading}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="8+ chars, A-z, 0-9"
                  className="input-field pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-white"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {password.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-400">
                  {[
                    { ok: strength.checks.length, label: "8+ chars" },
                    { ok: strength.checks.uppercase, label: "Uppercase" },
                    { ok: strength.checks.lowercase, label: "Lowercase" },
                    { ok: strength.checks.number, label: "Number" },
                  ].map((c) => (
                    <span
                      key={c.label}
                      className={cn("inline-flex items-center gap-0.5", c.ok && "text-teal-300")}
                    >
                      <Check className={cn("h-3 w-3", !c.ok && "opacity-30")} />
                      {c.label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="modal-reg-confirm" className="mb-1 block text-xs font-medium text-slate-300">
                Confirm password
              </label>
              <input
                id="modal-reg-confirm"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                disabled={loading}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="input-field"
              />
            </div>

            <label className="flex items-start gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                disabled={loading}
                className="mt-0.5 h-4 w-4 rounded border-slate-700 bg-navy-950 accent-teal-500"
              />
              <span className="leading-snug">
                I agree to the Terms and Conditions.
              </span>
            </label>

            <button type="submit" disabled={loading} className="btn-primary w-full py-2.5 text-sm">
              <UserPlus className="h-4 w-4" />
              {loading ? "Creating account..." : "Create Account & Continue"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
