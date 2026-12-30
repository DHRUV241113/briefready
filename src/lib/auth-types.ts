import { z } from "zod";

export type AuthProviderKind = "supabase" | "local";

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  emailVerified: boolean;
  provider: AuthProviderKind;
  createdAt: string;
}

export interface PasswordStrengthResult {
  score: number; // 0..4
  label: "Too short" | "Weak" | "Fair" | "Good" | "Strong";
  valid: boolean;
  checks: {
    length: boolean;
    uppercase: boolean;
    lowercase: boolean;
    number: boolean;
    special: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const checks = {
    length: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };

  let score = 0;
  if (checks.length) score += 1;
  if (checks.uppercase && checks.lowercase) score += 1;
  if (checks.number) score += 1;
  if (checks.special) score += 1;

  const valid =
    checks.length && checks.uppercase && checks.lowercase && checks.number;

  const label: PasswordStrengthResult["label"] = !checks.length
    ? "Too short"
    : score <= 1
      ? "Weak"
      : score === 2
        ? "Fair"
        : score === 3
          ? "Good"
          : "Strong";

  return { score, label, valid, checks };
}

export const EmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please enter a valid email address.")
  .max(160, "Email address is too long.");

export const StrongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password must be 128 characters or fewer.")
  .refine((val) => /[A-Z]/.test(val), {
    message: "Password must include at least one uppercase letter.",
  })
  .refine((val) => /[a-z]/.test(val), {
    message: "Password must include at least one lowercase letter.",
  })
  .refine((val) => /[0-9]/.test(val), {
    message: "Password must include at least one number.",
  });

export const LoginSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1, "Please enter your password.").max(128),
});

export const RegisterSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Please enter your full name.")
      .max(100, "Full name is too long."),
    email: EmailSchema,
    password: StrongPasswordSchema,
    confirmPassword: z.string().min(1, "Please confirm your password."),
    acceptTerms: z.literal(true, {
      errorMap: () => ({
        message: "Please accept the Terms and Conditions to register.",
      }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const ForgotPasswordSchema = z.object({
  email: EmailSchema,
});

export const ResetPasswordSchema = z
  .object({
    token: z.string().trim().min(10, "Reset token is missing or invalid.").max(2048).optional(),
    password: StrongPasswordSchema,
    confirmPassword: z.string().min(1, "Please confirm your new password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const VerifyEmailSchema = z.object({
  token: z.string().trim().min(10, "Verification token is invalid.").max(2048),
});

export const UpdateProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(100, "Full name is too long."),
});

export const ChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Please enter your current password.").max(128),
    newPassword: StrongPasswordSchema,
    confirmPassword: z.string().min(1, "Please confirm your new password."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New passwords do not match.",
    path: ["confirmPassword"],
  });

/**
 * Prevents open-redirect attacks on ?next= parameters after login.
 */
export function sanitizeNextPath(raw: string | null | undefined, fallback = "/dashboard"): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  if (trimmed.startsWith("/login") || trimmed.startsWith("/register")) {
    return fallback;
  }
  return trimmed;
}
