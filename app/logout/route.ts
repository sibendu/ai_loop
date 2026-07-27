import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { authIntentCookieName } from "@/lib/auth-constants";

const sessionCookieNames = [
  "next-auth.session-token",
  "__Secure-next-auth.session-token",
  "next-auth.callback-url",
  "__Secure-next-auth.callback-url",
  "next-auth.csrf-token",
  "__Host-next-auth.csrf-token",
  authIntentCookieName,
];

export async function GET(request: Request) {
  const cookieStore = await cookies();

  for (const name of sessionCookieNames) {
    cookieStore.delete(name);
  }

  return NextResponse.redirect(new URL("/login", request.url));
}
