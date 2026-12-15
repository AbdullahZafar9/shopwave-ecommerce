import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { SESSION_COOKIE, verifySessionToken } from "@/lib/jwt";

/**
 * Public storefront routes. Browsing the catalogue never requires an account;
 * anything that touches a customer's data or the admin console does.
 */
const PUBLIC_PAGE_PREFIXES = ["/products", "/cart", "/login", "/register"];

const PUBLIC_API_PREFIXES = [
  "/api/auth",
  "/api/products",
  "/api/categories",
];

const ADMIN_PAGE_PREFIX = "/admin";
const ADMIN_API_PREFIX = "/api/admin";

function matchesPrefix(pathname: string, prefixes: string[]) {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;

  const isHome = pathname === "/";
  const isPublicPage = isHome || matchesPrefix(pathname, PUBLIC_PAGE_PREFIXES);
  const isPublicApi = matchesPrefix(pathname, PUBLIC_API_PREFIXES);

  // Signed-in users should not see the auth screens again.
  if (session && (pathname === "/login" || pathname === "/register")) {
    return NextResponse.redirect(
      new URL(session.role === "ADMIN" ? "/admin" : "/", request.url),
    );
  }

  if (isPublicPage || isPublicApi) {
    return NextResponse.next();
  }

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  const isAdminArea =
    pathname === ADMIN_PAGE_PREFIX ||
    pathname.startsWith(`${ADMIN_PAGE_PREFIX}/`) ||
    pathname === ADMIN_API_PREFIX ||
    pathname.startsWith(`${ADMIN_API_PREFIX}/`);

  if (isAdminArea && session.role !== "ADMIN") {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
