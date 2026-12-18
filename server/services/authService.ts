import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import {
  createSession,
  createUser,
  deleteSessionByTokenHash,
  getSessionWithUser,
  getUserByEmail,
  pruneExpiredSessions,
  type UserRow,
} from "../database/db.ts";

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  role: string;
  createdAt: string;
}

const SCRYPT_KEYLEN = 64;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 } as const;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

// Used to keep login timing uniform when an email is not registered
const DUMMY_SALT = randomBytes(16).toString("hex");
const DUMMY_HASH = scryptSync(randomBytes(24).toString("hex"), DUMMY_SALT, SCRYPT_KEYLEN, SCRYPT_PARAMS).toString("hex");

// Lightweight in-memory rate limit for auth endpoints
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 25;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkAuthRateLimit(key: string): boolean {
  const now = Date.now();
  if (rateBuckets.size > 2000) {
    for (const [bucketKey, bucket] of rateBuckets.entries()) {
      if (bucket.resetAt <= now) rateBuckets.delete(bucketKey);
    }
  }
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (existing.count >= RATE_MAX_ATTEMPTS) {
    return false;
  }
  existing.count += 1;
  return true;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, SCRYPT_KEYLEN, SCRYPT_PARAMS).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const expected = Buffer.from(expectedHex, "hex");
  if (expected.length !== SCRYPT_KEYLEN) return false;
  const actual = scryptSync(password, salt, SCRYPT_KEYLEN, SCRYPT_PARAMS);
  return timingSafeEqual(actual, expected);
}

function hashToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

function extractBearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const trimmed = header.trim();
  if (!trimmed.toLowerCase().startsWith("bearer ")) return null;
  const token = trimmed.slice(7).trim();
  if (token.length < 16 || token.length > 256) return null;
  return token;
}

export function toPublicUser(user: UserRow): PublicUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function issueSession(userId: string): { token: string; expiresAt: string } {
  const now = Date.now();
  pruneExpiredSessions(new Date(now).toISOString());
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now + SESSION_TTL_MS).toISOString();
  createSession({
    tokenHash: hashToken(token),
    userId,
    expiresAt,
  });
  return { token, expiresAt };
}

export class AuthError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "AuthError";
    this.statusCode = statusCode;
  }
}

export function registerUser(input: {
  fullName: string;
  email: string;
  password: string;
  role?: string;
}): { user: PublicUser; token: string; expiresAt: string } {
  const email = normalizeEmail(input.email);
  const existing = getUserByEmail(email);
  if (existing) {
    throw new AuthError("An account with this email already exists. Try logging in instead.", 409);
  }

  try {
    const user = createUser({
      id: randomUUID(),
      fullName: input.fullName.trim(),
      email,
      role: (input.role ?? "").trim(),
      passwordHash: hashPassword(input.password),
    });
    const session = issueSession(user.id);
    return { user: toPublicUser(user), ...session };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.toLowerCase().includes("unique")) {
      throw new AuthError("An account with this email already exists. Try logging in instead.", 409);
    }
    throw err;
  }
}

export function loginWithPassword(input: {
  email: string;
  password: string;
}): { user: PublicUser; token: string; expiresAt: string } {
  const email = normalizeEmail(input.email);
  const user = getUserByEmail(email);

  if (!user) {
    // Constant-time dummy comparison when user is absent
    verifyPassword(input.password, `scrypt:${DUMMY_SALT}:${DUMMY_HASH}`);
    throw new AuthError("Invalid email or password.", 401);
  }

  if (!verifyPassword(input.password, user.passwordHash)) {
    throw new AuthError("Invalid email or password.", 401);
  }

  const session = issueSession(user.id);
  return { user: toPublicUser(user), ...session };
}

export function authenticateBearerHeader(header: string | undefined): PublicUser | null {
  const rawToken = extractBearerToken(header);
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const session = getSessionWithUser(tokenHash);
  if (!session) return null;

  if (Date.parse(session.expiresAt) <= Date.now()) {
    deleteSessionByTokenHash(tokenHash);
    return null;
  }

  return toPublicUser(session.user);
}

export function revokeBearerHeader(header: string | undefined): void {
  const rawToken = extractBearerToken(header);
  if (!rawToken) return;
  deleteSessionByTokenHash(hashToken(rawToken));
}
