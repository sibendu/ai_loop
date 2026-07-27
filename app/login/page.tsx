import Link from "next/link";

import { AuthProviderForm } from "@/app/auth-provider-form";

type LoginPageProps = {
  searchParams: Promise<{ message?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const message = (await searchParams).message;

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-6 py-12">
      <section className="w-full max-w-sm">
        <h1 className="text-3xl font-semibold text-zinc-950">Login</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Sign in with the GitHub or Google account you registered.
        </p>
        {message ? (
          <p
            className="mt-5 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900"
            role="status"
          >
            {message}
          </p>
        ) : null}
        <div className="mt-6">
          <AuthProviderForm intent="login" />
        </div>
        <p className="mt-6 text-sm text-zinc-600">
          New here?{" "}
          <Link
            className="font-medium text-zinc-950 underline"
            href="/register"
          >
            Register first
          </Link>
        </p>
      </section>
    </main>
  );
}
