import { NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  AUTH_TTL_SECONDS,
  createSessionToken,
  getConfiguredPassword,
  verifyPassword,
} from "@/lib/auth";

export async function POST(request: Request) {
  const configuredPassword = getConfiguredPassword();
  if (!configuredPassword) {
    return NextResponse.json(
      { error: "SITE_PASSWORD is not configured in environment variables." },
      { status: 503 }
    );
  }

  let body: { password?: unknown };
  try {
    body = (await request.json()) as { password?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }

  const submitted = typeof body.password === "string" ? body.password : "";
  if (!submitted) {
    return NextResponse.json(
      { error: "Please enter the password." },
      { status: 400 }
    );
  }

  const valid = await verifyPassword(submitted, configuredPassword);
  if (!valid) {
    return NextResponse.json(
      { error: "Incorrect password." },
      { status: 401 }
    );
  }

  const token = await createSessionToken();
  const response = NextResponse.json({ ok: true });
  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: AUTH_TTL_SECONDS,
  });

  return response;
}
