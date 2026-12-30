import { NextResponse } from "next/server";
import {
  attachRefreshedSessionCookies,
  clearAuthCookies,
  getAuthProviderKind,
  getServerSession,
} from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const provider = getAuthProviderKind();
  const session = await getServerSession();

  if (!session) {
    const res = NextResponse.json(
      { authenticated: false, user: null, provider },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
    clearAuthCookies(res);
    return res;
  }

  const res = NextResponse.json(
    { authenticated: true, user: session.user, provider },
    { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
  );
  return attachRefreshedSessionCookies(res, session);
}
