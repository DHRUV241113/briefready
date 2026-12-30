import {
  createHmac,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { AuthUser } from "./auth-types";

/**
 * Server-Only Cryptographic Auth Store (Fallback When Supabase Is Unconfigured)
 * ---------------------------------------------------------------------------
 * - Password hashing: scrypt with random 16-byte salt (timingSafeEqual verify)
 * - Session signing: HMAC-SHA256 using AUTH_SESSION_SECRET (or CSPRNG secret)
 * - Email verification & password reset tokens: 256-bit random tokens, stored
 *   strictly as SHA-256 hashes with expiry and single-use consumption.
 * - Persists to .data/auth-store.json when filesystem is writable, with safe
 *   in-memory fallback on read-only serverless filesystems.
 */

interface StoredLocalUser {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string; // scrypt$N$r$p$<saltHex>$<hashHex>
  emailVerified: boolean;
  verifyTokenHash: string | null;
  verifyTokenExpiresAt: string | null;
  resetTokenHash: string | null;
  resetTokenExpiresAt: string | null;
  sessionVersion: number;
  createdAt: string;
  updatedAt: string;
}

interface AuthStoreData {
  users: StoredLocalUser[];
  revokedJtis: Array<{ jti: string; expiresAt: number }>;
}

const DATA_DIR = path.join(process.cwd(), ".data");
const STORE_PATH = path.join(DATA_DIR, "auth-store.json");
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes

const globalForAuth = globalThis as unknown as {
  __brAuthStore?: AuthStoreData;
  __brSessionSecret?: string;
};

function getSessionSecret(): string {
  const configured = process.env.AUTH_SESSION_SECRET?.trim();
  if (configured && configured.length >= 24) return configured;

  if (!globalForAuth.__brSessionSecret) {
    globalForAuth.__brSessionSecret = randomBytes(32).toString("hex");
    if (process.env.NODE_ENV === "production") {
      console.warn(
        "[BriefReady:auth] AUTH_SESSION_SECRET is not set. Using ephemeral CSPRNG secret — sessions will reset on restart. Set AUTH_SESSION_SECRET or configure Supabase Auth."
      );
    }
  }
  return globalForAuth.__brSessionSecret;
}

function loadStore(): AuthStoreData {
  if (globalForAuth.__brAuthStore) {
    return globalForAuth.__brAuthStore;
  }

  try {
    if (existsSync(STORE_PATH)) {
      const raw = readFileSync(STORE_PATH, "utf8");
      const parsed = JSON.parse(raw) as Partial<AuthStoreData>;
      if (parsed && Array.isArray(parsed.users)) {
        globalForAuth.__brAuthStore = {
          users: parsed.users,
          revokedJtis: Array.isArray(parsed.revokedJtis) ? parsed.revokedJtis : [],
        };
        return globalForAuth.__brAuthStore;
      }
    }
  } catch {
    // Fall back to empty in-memory store
  }

  globalForAuth.__brAuthStore = { users: [], revokedJtis: [] };
  return globalForAuth.__brAuthStore;
}

function saveStore(store: AuthStoreData): void {
  const now = Date.now();
  store.revokedJtis = store.revokedJtis.filter((entry) => entry.expiresAt > now).slice(-500);
  globalForAuth.__brAuthStore = store;

  try {
    if (!existsSync(DATA_DIR)) {
      mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${STORE_PATH}.tmp`;
    writeFileSync(tmp, JSON.stringify(store, null, 2), { encoding: "utf8", mode: 0o600 });
    renameSync(tmp, STORE_PATH);
  } catch {
    // Read-only filesystem — state remains active in memory
  }
}

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
  return `scrypt$16384$8$1$${salt}$${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const n = Number.parseInt(parts[1], 10);
  const r = Number.parseInt(parts[2], 10);
  const p = Number.parseInt(parts[3], 10);
  const salt = parts[4];
  const expectedHex = parts[5];
  if (!Number.isFinite(n) || !Number.isFinite(r) || !Number.isFinite(p) || !salt || !expectedHex) {
    return false;
  }

  try {
    const derived = scryptSync(password, salt, expectedHex.length / 2, { N: n, r, p });
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

function toPublicUser(user: StoredLocalUser): AuthUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    emailVerified: user.emailVerified,
    provider: "local",
    createdAt: user.createdAt,
  };
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

interface SessionPayload {
  sub: string;
  ver: number;
  jti: string;
  exp: number;
}

export function createLocalSessionToken(user: { id: string; sessionVersion: number }): {
  token: string;
  maxAgeSeconds: number;
} {
  const payload: SessionPayload = {
    sub: user.id,
    ver: user.sessionVersion,
    jti: randomBytes(16).toString("hex"),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
  return {
    token: `${encoded}.${sig}`,
    maxAgeSeconds: Math.floor(SESSION_TTL_MS / 1000),
  };
}

function decodeAndVerifySessionToken(token: string): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encoded)) as SessionPayload;
    if (
      !payload ||
      typeof payload.sub !== "string" ||
      typeof payload.ver !== "number" ||
      typeof payload.jti !== "string" ||
      typeof payload.exp !== "number"
    ) {
      return null;
    }
    if (payload.exp <= Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function getLocalUserFromToken(token: string | undefined): AuthUser | null {
  if (!token) return null;
  const payload = decodeAndVerifySessionToken(token);
  if (!payload) return null;

  const store = loadStore();
  if (store.revokedJtis.some((entry) => entry.jti === payload.jti)) {
    return null;
  }

  const user = store.users.find((u) => u.id === payload.sub);
  if (!user || user.sessionVersion !== payload.ver) return null;
  return toPublicUser(user);
}

export function revokeLocalSessionToken(token: string | undefined): void {
  if (!token) return;
  const payload = decodeAndVerifySessionToken(token);
  if (!payload) return;
  const store = loadStore();
  store.revokedJtis.push({ jti: payload.jti, expiresAt: payload.exp });
  saveStore(store);
}

export function registerLocalUser(input: {
  fullName: string;
  email: string;
  password: string;
  requireEmailVerification: boolean;
}):
  | { ok: true; user: AuthUser; verificationToken: string | null; sessionToken: string | null; maxAgeSeconds: number }
  | { ok: false; status: number; error: string } {
  const email = input.email.trim().toLowerCase();
  const store = loadStore();

  if (store.users.some((u) => u.email === email)) {
    return {
      ok: false,
      status: 409,
      error: "An account with this email address already exists. Please sign in instead.",
    };
  }

  const now = new Date();
  const rawVerifyToken = input.requireEmailVerification ? randomBytes(32).toString("hex") : null;
  const newUser: StoredLocalUser = {
    id: `usr_${randomUUID().replace(/-/g, "").slice(0, 16)}`,
    fullName: input.fullName.trim(),
    email,
    passwordHash: hashPassword(input.password),
    emailVerified: !input.requireEmailVerification,
    verifyTokenHash: rawVerifyToken ? sha256(rawVerifyToken) : null,
    verifyTokenExpiresAt: rawVerifyToken
      ? new Date(now.getTime() + VERIFY_TOKEN_TTL_MS).toISOString()
      : null,
    resetTokenHash: null,
    resetTokenExpiresAt: null,
    sessionVersion: 1,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  store.users.push(newUser);
  saveStore(store);

  const session = !input.requireEmailVerification
    ? createLocalSessionToken(newUser)
    : { token: null, maxAgeSeconds: 0 };

  return {
    ok: true,
    user: toPublicUser(newUser),
    verificationToken: rawVerifyToken,
    sessionToken: session.token,
    maxAgeSeconds: session.maxAgeSeconds,
  };
}

export function authenticateLocalUser(
  emailInput: string,
  password: string
):
  | { ok: true; user: AuthUser; sessionToken: string; maxAgeSeconds: number }
  | { ok: false; status: number; error: string } {
  const email = emailInput.trim().toLowerCase();
  const store = loadStore();
  const user = store.users.find((u) => u.email === email);

  // Run scrypt even for unknown emails to mitigate timing-based enumeration
  if (!user) {
    hashPassword(password);
    return { ok: false, status: 401, error: "Invalid email address or password." };
  }

  if (!verifyPassword(password, user.passwordHash)) {
    return { ok: false, status: 401, error: "Invalid email address or password." };
  }

  if (!user.emailVerified) {
    return {
      ok: false,
      status: 403,
      error: "Please verify your email address before signing in.",
    };
  }

  const session = createLocalSessionToken(user);
  return {
    ok: true,
    user: toPublicUser(user),
    sessionToken: session.token,
    maxAgeSeconds: session.maxAgeSeconds,
  };
}

export function verifyLocalEmailToken(rawToken: string):
  | { ok: true; user: AuthUser }
  | { ok: false; error: string } {
  const tokenHash = sha256(rawToken.trim());
  const store = loadStore();
  const user = store.users.find((u) => u.verifyTokenHash === tokenHash);

  if (!user) {
    return { ok: false, error: "This verification link is invalid or has already been used." };
  }

  if (user.verifyTokenExpiresAt && new Date(user.verifyTokenExpiresAt).getTime() <= Date.now()) {
    return { ok: false, error: "This verification link has expired. Please register again or request a new link." };
  }

  user.emailVerified = true;
  user.verifyTokenHash = null;
  user.verifyTokenExpiresAt = null;
  user.updatedAt = new Date().toISOString();
  saveStore(store);

  return { ok: true, user: toPublicUser(user) };
}

export function createLocalPasswordResetToken(emailInput: string): {
  resetToken: string | null;
} {
  const email = emailInput.trim().toLowerCase();
  const store = loadStore();
  const user = store.users.find((u) => u.email === email);
  if (!user) return { resetToken: null };

  const rawToken = randomBytes(32).toString("hex");
  user.resetTokenHash = sha256(rawToken);
  user.resetTokenExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS).toISOString();
  user.updatedAt = new Date().toISOString();
  saveStore(store);
  return { resetToken: rawToken };
}

export function resetLocalPasswordWithToken(
  rawToken: string,
  newPassword: string
): { ok: true } | { ok: false; error: string } {
  const tokenHash = sha256(rawToken.trim());
  const store = loadStore();
  const user = store.users.find((u) => u.resetTokenHash === tokenHash);

  if (!user) {
    return { ok: false, error: "This password reset link is invalid or has already been used." };
  }

  if (user.resetTokenExpiresAt && new Date(user.resetTokenExpiresAt).getTime() <= Date.now()) {
    user.resetTokenHash = null;
    user.resetTokenExpiresAt = null;
    saveStore(store);
    return { ok: false, error: "This password reset link has expired. Please request a new one." };
  }

  user.passwordHash = hashPassword(newPassword);
  user.resetTokenHash = null;
  user.resetTokenExpiresAt = null;
  user.sessionVersion += 1; // Invalidate all existing sessions
  user.updatedAt = new Date().toISOString();
  saveStore(store);

  return { ok: true };
}

export function updateLocalUserProfile(
  userId: string,
  fullName: string
): { ok: true; user: AuthUser } | { ok: false; error: string } {
  const store = loadStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) return { ok: false, error: "Account not found." };

  user.fullName = fullName.trim();
  user.updatedAt = new Date().toISOString();
  saveStore(store);
  return { ok: true, user: toPublicUser(user) };
}

export function changeLocalUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
):
  | { ok: true; sessionToken: string; maxAgeSeconds: number }
  | { ok: false; status: number; error: string } {
  const store = loadStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) return { ok: false, status: 404, error: "Account not found." };

  if (!verifyPassword(currentPassword, user.passwordHash)) {
    return { ok: false, status: 400, error: "Current password is incorrect." };
  }

  user.passwordHash = hashPassword(newPassword);
  user.sessionVersion += 1;
  user.updatedAt = new Date().toISOString();
  saveStore(store);

  const session = createLocalSessionToken(user);
  return {
    ok: true,
    sessionToken: session.token,
    maxAgeSeconds: session.maxAgeSeconds,
  };
}
