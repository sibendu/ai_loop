"use client";

import { signIn } from "next-auth/react";
import { useEffect } from "react";

type OAuthRedirectProps = {
  provider: "github" | "google";
};

export function OAuthRedirect({ provider }: OAuthRedirectProps) {
  useEffect(() => {
    void signIn(provider, { callbackUrl: "/" });
  }, [provider]);

  return (
    <p className="mt-4 text-sm text-zinc-600" role="status">
      Redirecting to {provider === "github" ? "GitHub" : "Google"}...
    </p>
  );
}
