import { NextRequest, NextResponse } from "next/server";

const PROTECTED_PREFIXES = ["/dashboard", "/history", "/briefs", "/account", "/analyze"];

const AUTH_COOKIES = ["br_session", "br_access_token", "br_refresh_token"];

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (!isProtected) {
    return NextResponse.next();
  }

  const hasSessionCookie = AUTH_COOKIES.some((name) =>
    Boolean(req.cookies.get(name)?.value)
  );

  if (!hasSessionCookie) {
    const loginUrl = req.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  // Note: Cryptographic/JWT verification is performed strictly server-side in
  // API routes and AuthProvider (/api/auth/me) using Node.js runtime.
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/history/:path*", "/briefs/:path*", "/account/:path*", "/analyze/:path*"],
};
