"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, LogOut, Save, ShieldCheck, User } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";
import { evaluatePasswordStrength } from "@/lib/auth-types";
import { formatFullDate } from "@/lib/utils";

export default function AccountPage() {
  const { user, loading, provider, refreshUser, logout } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.fullName) setFullName(user.fullName);
  }, [user?.fullName]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      showToast("Name is too short", { type: "error" });
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: fullName.trim() }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        showToast("Update failed", { description: data.error, type: "error" });
        return;
      }
      await refreshUser();
      showToast("Profile updated", { description: data.message });
    } catch {
      showToast("Network error", { type: "error" });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);

    if (!currentPassword) {
      setPwError("Please enter your current password.");
      return;
    }
    const strength = evaluatePasswordStrength(newPassword);
    if (!strength.valid) {
      setPwError(
        "New password must be at least 8 characters and include uppercase, lowercase, and a number."
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("New passwords do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "password",
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setPwError(data.error || "Unable to update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast("Password changed", { description: data.message });
    } catch {
      setPwError("Network error while updating password.");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <AppShell
      title="Account Settings"
      subtitle="Manage your profile, authentication security, and active session."
      actions={
        <button type="button" onClick={logout} className="btn-secondary py-2 text-xs">
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </button>
      }
    >
      {loading || !user ? (
        <div className="surface-card p-8 text-sm text-slate-400">
          Loading account details...
        </div>
      ) : (
        <div className="mx-auto max-w-3xl space-y-6">
          {/* Profile Summary & Edit */}
          <section className="surface-card space-y-5 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-teal-400/35 bg-teal-500/10 text-teal-400">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white">{user.fullName}</h2>
                  <p className="text-xs text-slate-400">{user.email}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 rounded-full border border-teal-400/35 bg-teal-500/10 px-2.5 py-0.5 font-semibold text-teal-300">
                  <ShieldCheck className="h-3 w-3" />
                  {provider === "supabase" ? "Supabase Auth" : "Scrypt Session Auth"}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-navy-950 px-2.5 py-0.5 font-semibold text-slate-300">
                  <CheckCircle2 className="h-3 w-3 text-teal-400" />
                  {user.emailVerified ? "Email Verified" : "Verification Pending"}
                </span>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="acc-name" className="mb-1.5 block text-xs font-medium text-slate-300">
                    Full Name
                  </label>
                  <input
                    id="acc-name"
                    type="text"
                    required
                    disabled={savingProfile}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label htmlFor="acc-email" className="mb-1.5 block text-xs font-medium text-slate-300">
                    Email Address
                  </label>
                  <input
                    id="acc-email"
                    type="email"
                    disabled
                    value={user.email}
                    className="input-field opacity-70"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
                <span>Account created {formatFullDate(user.createdAt)}</span>
                <button type="submit" disabled={savingProfile} className="btn-primary py-2 text-xs">
                  <Save className="h-3.5 w-3.5" />
                  {savingProfile ? "Saving..." : "Save Profile"}
                </button>
              </div>
            </form>
          </section>

          {/* Change Password */}
          <section className="surface-card space-y-4 p-6">
            <div>
              <h3 className="text-base font-bold text-white">Change Password</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Updating your password invalidates older active sessions.
              </p>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4">
              {pwError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{pwError}</span>
                </div>
              )}

              <div>
                <label htmlFor="cur-pw" className="mb-1.5 block text-xs font-medium text-slate-300">
                  Current Password
                </label>
                <input
                  id="cur-pw"
                  type="password"
                  autoComplete="current-password"
                  required
                  disabled={savingPassword}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="input-field"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="new-pw" className="mb-1.5 block text-xs font-medium text-slate-300">
                    New Password
                  </label>
                  <input
                    id="new-pw"
                    type="password"
                    autoComplete="new-password"
                    required
                    disabled={savingPassword}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="8+ chars, A-z, 0-9"
                    className="input-field"
                  />
                </div>
                <div>
                  <label htmlFor="conf-pw" className="mb-1.5 block text-xs font-medium text-slate-300">
                    Confirm New Password
                  </label>
                  <input
                    id="conf-pw"
                    type="password"
                    autoComplete="new-password"
                    required
                    disabled={savingPassword}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button type="submit" disabled={savingPassword} className="btn-secondary py-2 text-xs">
                  {savingPassword ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </AppShell>
  );
}
