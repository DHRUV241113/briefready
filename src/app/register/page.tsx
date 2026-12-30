"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, CheckCircle2, Eye, EyeOff, UserPlus } from "lucide-react";
import { AuthCardShell } from "@/components/AuthCardShell";
import { useAuth } from "@/components/AuthProvider";
import { evaluatePasswordStrength } from "@/lib/auth-types";
import { cn } from "@/lib/utils";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<{
    message: string;
    requiresEmailVerification: boolean;
    devVerificationLink?: string;
  } | null>(null);

  const strength = evaluatePasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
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
        devVerificationLink?: string;
      };

      if (!res.ok) {
        setErrorMsg(data.error || "Unable to create account.");
        setLoading(false);
        return;
      }

      if (data.requiresEmailVerification) {
        setSuccessData({
          message:
            data.message ||
            "Account created! Please check your email and click the verification link before signing in.",
          requiresEmailVerification: true,
          devVerificationLink: data.devVerificationLink,
        });
        setLoading(false);
        return;
      }

      await refreshUser();
      setSuccessData({
        message: data.message || "Account created successfully. Redirecting to dashboard...",
        requiresEmailVerification: false,
      });
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setErrorMsg("Network error during registration. Please try again.");
      setLoading(false);
    }
  };

  return (
    <AuthCardShell
      title="Create your account"
      subtitle="Register to save and protect your private project briefs."
      footer={
        <span>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-teal-400 hover:underline">
            Sign in
          </Link>
        </span>
      }
    >
      {successData ? (
        <div className="space-y-4">
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-teal-400/40 bg-teal-500/10 p-4 text-xs text-teal-300"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-white">
                {successData.requiresEmailVerification
                  ? "Verify your email address"
                  : "Registration complete"}
              </p>
              <p className="leading-relaxed">{successData.message}</p>
            </div>
          </div>

          {successData.devVerificationLink && (
            <div className="rounded-lg border border-slate-700 bg-navy-950 p-3 text-xs text-slate-300">
              <p className="font-semibold text-slate-200">Local development verification link:</p>
              <Link
                href={successData.devVerificationLink}
                className="mt-1 block break-all font-mono text-[11px] text-teal-400 hover:underline"
              >
                {successData.devVerificationLink}
              </Link>
            </div>
          )}

          <Link href="/login" className="btn-primary w-full py-2.5 text-sm">
            Go to Sign In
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
            <label htmlFor="reg-name" className="mb-1.5 block text-xs font-medium text-slate-300">
              Full name
            </label>
            <input
              id="reg-name"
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
            <label htmlFor="reg-email" className="mb-1.5 block text-xs font-medium text-slate-300">
              Email address
            </label>
            <input
              id="reg-email"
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
            <label htmlFor="reg-password" className="mb-1.5 block text-xs font-medium text-slate-300">
              Password
            </label>
            <div className="relative">
              <input
                id="reg-password"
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

            {password.length > 0 && (
              <div className="mt-2 space-y-2 rounded-lg border border-slate-800 bg-navy-950/70 p-2.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Password strength</span>
                  <span
                    className={cn(
                      "font-semibold",
                      strength.score >= 3
                        ? "text-teal-300"
                        : strength.score === 2
                          ? "text-amber-300"
                          : "text-rose-300"
                    )}
                  >
                    {strength.label}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {[1, 2, 3, 4].map((step) => (
                    <span
                      key={step}
                      className={cn(
                        "h-1 rounded-sm",
                        strength.score >= step
                          ? strength.score >= 3
                            ? "bg-teal-400"
                            : strength.score === 2
                              ? "bg-amber-400"
                              : "bg-rose-400"
                          : "bg-slate-800"
                      )}
                    />
                  ))}
                </div>
                <ul className="grid grid-cols-2 gap-x-2 gap-y-1 text-slate-400">
                  {[
                    { ok: strength.checks.length, label: "8+ characters" },
                    { ok: strength.checks.uppercase, label: "Uppercase letter" },
                    { ok: strength.checks.lowercase, label: "Lowercase letter" },
                    { ok: strength.checks.number, label: "Number (0-9)" },
                  ].map((item) => (
                    <li
                      key={item.label}
                      className={cn(
                        "flex items-center gap-1",
                        item.ok && "text-teal-300"
                      )}
                    >
                      <Check className={cn("h-3 w-3", !item.ok && "opacity-30")} />
                      <span>{item.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="reg-confirm" className="mb-1.5 block text-xs font-medium text-slate-300">
              Confirm password
            </label>
            <input
              id="reg-confirm"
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

          <label className="flex items-start gap-2.5 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              disabled={loading}
              className="mt-0.5 h-4 w-4 rounded border-slate-700 bg-navy-950 accent-teal-500"
            />
            <span className="leading-relaxed">
              I agree to the Terms and Conditions and understand that I should remove
              sensitive personal client data before running brief analysis.
            </span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full py-2.5 text-sm"
          >
            <UserPlus className="h-4 w-4" />
            {loading ? "Creating account..." : "Create Account"}
          </button>
        </form>
      )}
    </AuthCardShell>
  );
}
