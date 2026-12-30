import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PORTAL_SESSION_COOKIE = "kudicart_portal_session";
const PORTAL_ROLE_COOKIE = "kudicart_portal_role";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.get(PORTAL_SESSION_COOKIE)?.value === "1";
  const portalRole = request.cookies.get(PORTAL_ROLE_COOKIE)?.value?.toUpperCase();

  if (pathname.startsWith("/admin")) {
    if (!hasSession) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (portalRole === "VENDOR") {
      return NextResponse.redirect(new URL("/vendor/dashboard", request.url));
    }
  }

  if (pathname.startsWith("/vendor")) {
    if (!hasSession) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (portalRole === "ADMIN") {
      return NextResponse.redirect(new URL("/admin/dashboard", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/vendor/:path*"],
};
