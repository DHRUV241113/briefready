"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Mail } from "lucide-react";
import { AuthCardShell } from "@/components/AuthCardShell";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [devResetLink, setDevResetLink] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmittedMsg(null);
    setDevResetLink(null);

    if (!email.trim().includes("@")) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = (await res.json()) as {
        error?: string;
        message?: string;
        devResetLink?: string;
      };

      if (!res.ok) {
        setErrorMsg(data.error || "Unable to process password reset request.");
        setLoading(false);
        return;
      }

      setSubmittedMsg(
        data.message ||
          "If an account exists for that email address, a secure password reset link has been prepared."
      );
      if (data.devResetLink) setDevResetLink(data.devResetLink);
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCardShell
      title="Forgot password"
      subtitle="Enter your registered email address to request a secure reset link."
      footer={
        <Link href="/login" className="font-semibold text-teal-400 hover:underline">
          Back to sign in
        </Link>
      }
    >
      {submittedMsg ? (
        <div className="space-y-4">
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-teal-400/40 bg-teal-500/10 p-4 text-xs text-teal-300"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="leading-relaxed">{submittedMsg}</span>
          </div>

          {devResetLink && (
            <div className="rounded-lg border border-slate-700 bg-navy-950 p-3 text-xs text-slate-300">
              <p className="font-semibold text-slate-200">Local development reset link:</p>
              <Link
                href={devResetLink}
                className="mt-1 block break-all font-mono text-[11px] text-teal-400 hover:underline"
              >
                {devResetLink}
              </Link>
            </div>
          )}

          <Link href="/login" className="btn-secondary w-full py-2.5 text-sm">
            Return to Sign In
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
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label htmlFor="forgot-email" className="mb-1.5 block text-xs font-medium text-slate-300">
              Email address
            </label>
            <input
              id="forgot-email"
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

          <button type="submit" disabled={loading} className="btn-primary w-full py-2.5 text-sm">
            <Mail className="h-4 w-4" />
            {loading ? "Sending reset link..." : "Send Reset Link"}
          </button>
        </form>
      )}
    </AuthCardShell>
  );
}
