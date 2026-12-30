import { NextResponse } from "next/server";
import {
  ADMIN_GATE_COOKIE,
  ADMIN_SESSION_SECONDS,
  createAdminContext,
  createAdminGateToken,
  getAdminCredentials,
  validateAdminCredentials,
} from "@/lib/auth/admin-gate";

export const runtime = "nodejs";

const ATTEMPT_WINDOW_MS = 60_000;
const MAX_ATTEMPTS_PER_WINDOW = 8;
const attempts = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string) {
  const now = Date.now();
  const current = attempts.get(ip);
  if (!current || current.resetAt <= now) {
    attempts.set(ip, { count: 1, resetAt: now + ATTEMPT_WINDOW_MS });
    return false;
  }
  if (current.count >= MAX_ATTEMPTS_PER_WINDOW) return true;
  current.count += 1;
  return false;
}

export async function GET() {
  const { response } = await createAdminContext();
  if (response) return response;

  return NextResponse.json(
    { isAdmin: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a minute and try again." },
      { status: 429 },
    );
  }

  let body: { username?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid login request." }, { status: 400 });
  }

  if (
    !body ||
    typeof body !== "object" ||
    typeof body.username !== "string" ||
    typeof body.password !== "string" ||
    body.username.length > 200 ||
    body.password.length > 1024
  ) {
    return NextResponse.json(
      { error: "Enter the administrator email and password." },
      { status: 400 },
    );
  }

  const credentials = validateAdminCredentials(body.username, body.password);
  if (!credentials) {
    const configured = getAdminCredentials() !== null;
    return NextResponse.json(
      {
        error: configured
          ? "Invalid administrator username or password."
          : "Admin credentials and a 32-character session secret must be configured on the server.",
      },
      { status: configured ? 401 : 503 },
    );
  }

  const response = NextResponse.json({ accepted: true });
  response.cookies.set(ADMIN_GATE_COOKIE, createAdminGateToken(credentials), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: ADMIN_SESSION_SECONDS,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ signedOut: true });
  response.cookies.set(ADMIN_GATE_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return response;
}
