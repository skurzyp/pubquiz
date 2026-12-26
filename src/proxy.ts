import { NextResponse, type NextRequest } from "next/server";
import { loggedOut } from "@/lib/engine/http";
import { mayEnter, SESSION_COOKIE } from "@/lib/password";

// The only check there is, on purpose: whoever knows the one password may do everything, and it covers every page and
// API route by default. A server function would need a check of its own.
const PUBLIC = ["/login", "/api/login"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC.includes(pathname) || mayEnter(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
  if (pathname.startsWith("/api/")) return loggedOut();
  const login = new URL("/login", request.url);
  login.searchParams.set("to", pathname + search);
  return NextResponse.redirect(login);
}

// Everything but the app's own scripts, styles and artwork, which the login page needs.
export const config = { matcher: "/((?!_next/|dither/).*)" };
