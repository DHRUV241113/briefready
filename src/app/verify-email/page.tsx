"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { AuthCardShell } from "@/components/AuthCardShell";

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || searchParams.get("token_hash") || "";
  const expiredFlag = searchParams.get("expired") === "1";

  const [status, setStatus] = useState<"loading" | "success" | "error">(
    expiredFlag || !token ? "error" : "loading"
  );
  const [message, setMessage] = useState<string>(
    expiredFlag
      ? "This verification link has expired or is invalid. Please register again or contact support."
      : !token
        ? "No verification token was provided."
        : "Verifying your email address..."
  );

  useEffect(() => {
    if (!token || expiredFlag) return;
    let active = true;

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = (await res.json()) as { error?: string; message?: string };
        if (!active) return;
        if (res.ok) {
          setStatus("success");
          setMessage(data.message || "Email verified successfully. You can now sign in.");
        } else {
          setStatus("error");
          setMessage(data.error || "This verification link is invalid or has expired.");
        }
      })
      .catch(() => {
        if (!active) return;
        setStatus("error");
        setMessage("Network error while verifying email. Please try again.");
      });

    return () => {
      active = false;
    };
  }, [token, expiredFlag]);

  return (
    <AuthCardShell
      title="Email verification"
      subtitle="Confirming ownership of your BriefReady email address."
    >
      <div className="space-y-4">
        {status === "loading" && (
          <div className="rounded-lg border border-slate-700 bg-navy-950 p-4 text-xs text-slate-300">
            {message}
          </div>
        )}

        {status === "success" && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-teal-400/40 bg-teal-500/10 p-4 text-xs text-teal-300"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {status === "error" && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-rose-400/40 bg-rose-500/10 p-4 text-xs text-rose-300"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        <Link href={status === "success" ? "/login?verified=1" : "/register"} className="btn-primary w-full py-2.5 text-sm">
          {status === "success" ? "Continue to Sign In" : "Back to Registration"}
        </Link>
      </div>
    </AuthCardShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-navy-950 text-sm text-slate-400">
          Verifying email...
        </div>
      }
    >
      <VerifyEmailInner />
    </Suspense>
  );
}
