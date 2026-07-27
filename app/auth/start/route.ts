import { NextResponse } from "next/server";

import { authIntentCookieName } from "@/lib/auth-constants";

type AuthIntent = "login" | "register";
type AuthProvider = "github" | "google";

const intents = new Set<AuthIntent>(["login", "register"]);
const providers = new Set<AuthProvider>(["github", "google"]);

export async function POST(request: Request) {
  const formData = await request.formData();
  const intent = formData.get("intent");
  const provider = formData.get("provider");

  if (
    typeof intent !== "string" ||
    !intents.has(intent as AuthIntent) ||
    typeof provider !== "string" ||
    !providers.has(provider as AuthProvider)
  ) {
    return NextResponse.redirect(
      new URL("/login?message=Choose GitHub or Google to continue.", request.url),
      { status: 303 },
    );
  }

  const url = new URL("/auth/continue", request.url);
  url.searchParams.set("provider", provider);

  const response = NextResponse.redirect(url, { status: 303 });
  response.cookies.set(authIntentCookieName, intent, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 10 * 60,
  });

  return response;
}
