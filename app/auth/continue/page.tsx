import Link from "next/link";

import { OAuthRedirect } from "@/app/auth/continue/oauth-redirect";

type OAuthContinuePageProps = {
  searchParams: Promise<{ provider?: string }>;
};

export default async function OAuthContinuePage({
  searchParams,
}: OAuthContinuePageProps) {
  const provider = (await searchParams).provider;

  if (provider !== "github" && provider !== "google") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-6 py-12">
        <section className="w-full max-w-sm">
          <h1 className="text-3xl font-semibold text-zinc-950">
            Choose a provider
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            Start again with GitHub or Google.
          </p>
          <Link className="mt-6 inline-block text-sm underline" href="/login">
            Back to login
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-6 py-12">
      <section className="w-full max-w-sm">
        <h1 className="text-3xl font-semibold text-zinc-950">
          Continue authentication
        </h1>
        <OAuthRedirect provider={provider} />
      </section>
    </main>
  );
}
