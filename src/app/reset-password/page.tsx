"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Eye, EyeOff, KeyRound } from "lucide-react";
import { AuthCardShell } from "@/components/AuthCardShell";
import { evaluatePasswordStrength } from "@/lib/auth-types";

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const queryToken = searchParams.get("token") || "";
  const isExpiredQuery = searchParams.get("expired") === "1";

  const [hashToken, setHashToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    isExpiredQuery
      ? "This password reset link has expired or is invalid. Please request a new reset link."
      : null
  );
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    // Support Supabase recovery tokens delivered in the URL fragment (#access_token=...)
    if (typeof window === "undefined") return;
    const hash = window.location.hash;
    if (!hash) return;
    const params = new URLSearchParams(hash.replace(/^#/, ""));
    const accessToken = params.get("access_token");
    if (accessToken) {
      setHashToken(accessToken);
    } else if (params.get("error_code") === "otp_expired") {
      setErrorMsg("This password reset link has expired. Please request a new reset link.");
    }
  }, []);

  const token = queryToken || hashToken;
  const strength = evaluatePasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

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

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: token || undefined,
          password,
          confirmPassword,
        }),
      });
      const data = (await res.json()) as { error?: string; message?: string };

      if (!res.ok) {
        setErrorMsg(
          data.error || "This password reset link is invalid or has expired. Please request a new one."
        );
        setLoading(false);
        return;
      }

      setSuccessMsg(
        data.message || "Your password has been updated. You can now sign in with your new password."
      );
    } catch {
      setErrorMsg("Network error while resetting password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCardShell
      title="Reset password"
      subtitle="Choose a strong new password for your BriefReady account."
      footer={
        <Link href="/login" className="font-semibold text-teal-400 hover:underline">
          Back to sign in
        </Link>
      }
    >
      {successMsg ? (
        <div className="space-y-4">
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-teal-400/40 bg-teal-500/10 p-4 text-xs text-teal-300"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="leading-relaxed">{successMsg}</span>
          </div>
          <Link href="/login" className="btn-primary w-full py-2.5 text-sm">
            Sign In With New Password
          </Link>
        </div>
      ) : isExpiredQuery ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-rose-400/40 bg-rose-500/10 p-4 text-xs text-rose-300"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <Link href="/forgot-password" className="btn-primary w-full py-2.5 text-sm">
            Request New Reset Link
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p>{errorMsg}</p>
                <Link
                  href="/forgot-password"
                  className="mt-1 inline-block font-semibold underline"
                >
                  Request a new reset link
                </Link>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="reset-password" className="mb-1.5 block text-xs font-medium text-slate-300">
              New password
            </label>
            <div className="relative">
              <input
                id="reset-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                disabled={loading}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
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

          <div>
            <label htmlFor="reset-confirm" className="mb-1.5 block text-xs font-medium text-slate-300">
              Confirm new password
            </label>
            <input
              id="reset-confirm"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              disabled={loading}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your new password"
              className="input-field"
            />
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-2.5 text-sm">
            <KeyRound className="h-4 w-4" />
            {loading ? "Updating password..." : "Update Password"}
          </button>
        </form>
      )}
    </AuthCardShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-navy-950 text-sm text-slate-400">
          Loading password reset...
        </div>
      }
    >
      <ResetPasswordInner />
    </Suspense>
  );
}
