import { cookies } from "next/headers";
import { z } from "zod";
import { failure } from "@/lib/engine/http";
import { isHosted } from "@/lib/hosting";
import { isPassword, session, SESSION_COOKIE, SESSION_SECONDS } from "@/lib/password";

export const runtime = "nodejs";

const LoginSchema = z.object({ password: z.string().max(1000) });

export async function POST(request: Request) {
  const login = LoginSchema.safeParse(await request.json().catch(() => null));
  const value = session();
  if (!value || !login.success || !isPassword(login.data.password)) return failure(401, "That's not the password.");
  // Not "secure" at home, where a phone opens the app over plain http.
  (await cookies()).set(SESSION_COOKIE, value, { httpOnly: true, secure: isHosted(), sameSite: "lax", path: "/", maxAge: SESSION_SECONDS });
  return new Response(null, { status: 204 });
}
