"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { authIntentCookieName } from "@/lib/auth";

type AuthProvider = "github" | "google";

const providers = new Set<AuthProvider>(["github", "google"]);

export async function startOAuthFlow(formData: FormData) {
  const provider = formData.get("provider");
  const intent = formData.get("intent");

  if (
    typeof provider !== "string" ||
    !providers.has(provider as AuthProvider) ||
    (intent !== "login" && intent !== "register")
  ) {
    redirect("/login?message=Choose GitHub or Google to continue.");
  }

  const cookieStore = await cookies();
  cookieStore.set(authIntentCookieName, intent, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 10 * 60,
  });

  redirect(`/api/auth/signin/${provider}?callbackUrl=/`);
}
