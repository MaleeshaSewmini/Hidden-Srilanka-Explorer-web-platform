import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const ADMIN_GATE_COOKIE = "hidden_lanka_admin";
export const ADMIN_SESSION_SECONDS = 8 * 60 * 60;

export type AdminCredentials = {
  username: string;
  password: string;
  sessionSecret: string;
};

export function getAdminCredentials(): AdminCredentials | null {
  const username = process.env.ADMIN_USERNAME?.trim();
  const password = process.env.ADMIN_PASSWORD;
  const sessionSecret = process.env.ADMIN_SESSION_SECRET;
  if (!username || !password || !sessionSecret || sessionSecret.length < 32) {
    return null;
  }

  return { username, password, sessionSecret };
}

function secureEqual(left: string, right: string) {
  const leftDigest = createHmac("sha256", "admin-credential-check").update(left).digest();
  const rightDigest = createHmac("sha256", "admin-credential-check").update(right).digest();
  return timingSafeEqual(leftDigest, rightDigest);
}

function signExpiry(expiry: string, credentials: AdminCredentials) {
  return createHmac(
    "sha256",
    `${credentials.sessionSecret}\0${credentials.username}\0${credentials.password}`,
  )
    .update(`dashboard:${expiry}`)
    .digest("hex");
}

export function validateAdminCredentials(username: string, password: string) {
  const credentials = getAdminCredentials();
  if (!credentials) return null;

  const usernameMatches = secureEqual(username.trim(), credentials.username);
  const passwordMatches = secureEqual(password, credentials.password);
  return usernameMatches && passwordMatches ? credentials : null;
}

export function createAdminGateToken(credentials: AdminCredentials) {
  const expiry = String(Math.floor(Date.now() / 1000) + ADMIN_SESSION_SECONDS);
  return `${expiry}.${signExpiry(expiry, credentials)}`;
}

function isValidAdminGateToken(token: string | undefined, credentials: AdminCredentials) {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [expiry, signature] = parts;
  if (!expiry || !signature || !/^\d+$/.test(expiry) || !/^[a-f0-9]{64}$/.test(signature)) {
    return false;
  }
  if (Number(expiry) <= Math.floor(Date.now() / 1000)) return false;

  return secureEqual(signature, signExpiry(expiry, credentials));
}

export async function createAdminContext() {
  const credentials = getAdminCredentials();
  if (!credentials) {
    return {
      response: NextResponse.json(
        { error: "Admin credentials and a 32-character session secret must be configured on the server." },
        { status: 503 },
      ),
    };
  }

  const cookieStore = await cookies();
  if (!isValidAdminGateToken(cookieStore.get(ADMIN_GATE_COOKIE)?.value, credentials)) {
    return {
      response: NextResponse.json(
        { error: "Administrator session required." },
        { status: 401 },
      ),
    };
  }

  return { response: null };
}
