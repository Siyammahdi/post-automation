import { NextResponse, type NextRequest } from "next/server";
import {
  AUTH_COOKIE_NAME,
  getConfiguredPassword,
  verifySessionToken,
} from "@/lib/auth";

const PUBLIC_PATHS = new Set(["/login", "/api/auth/login", "/api/auth/logout"]);

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (PUBLIC_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  const configuredPassword = getConfiguredPassword();
  const isApi = pathname.startsWith("/api/");

  if (!configuredPassword) {
    if (isApi) {
      return NextResponse.json(
        { error: "SITE_PASSWORD is not configured on the server." },
        { status: 503 }
      );
    }
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const authenticated = await verifySessionToken(token);

  if (authenticated) {
    return NextResponse.next();
  }

  if (isApi) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const loginUrl = new URL("/login", request.url);
  const nextPath = `${pathname}${search}`;
  if (nextPath && nextPath !== "/") {
    loginUrl.searchParams.set("next", nextPath);
  }
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    /*
     * Protect all app pages and API routes, while allowing:
     * - Next.js internal static/image assets
     * - public/videos/* (fetched directly by the Chrome extension from dribbble.com)
     * - favicon/icon/avatar assets
     */
    "/((?!_next/static|_next/image|videos/|favicon\\.ico|icon\\.svg|avatar\\.svg).*)",
  ],
};
