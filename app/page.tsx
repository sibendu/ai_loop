import Link from "next/link";
import { getServerSession } from "next-auth";

import { buildAuthOptions } from "@/lib/auth";

export default async function Home() {
  const session = await getServerSession(buildAuthOptions());
  const displayName = session?.user?.name ?? session?.user?.email ?? "Customer";

  if (!session?.user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-6 py-12">
        <section className="w-full max-w-md">
          <p className="text-sm font-medium uppercase tracking-wide text-zinc-500">
            Customer access
          </p>
          <h1 className="mt-3 text-4xl font-semibold text-zinc-950">
            Welcome home
          </h1>
          <p className="mt-4 text-base leading-7 text-zinc-600">
            Register a customer profile or log in with the GitHub or Google
            account already connected to your profile.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              className="inline-flex h-12 items-center justify-center rounded-md bg-zinc-950 px-5 text-sm font-medium text-white transition hover:bg-zinc-800"
              href="/login"
            >
              Login
            </Link>
            <Link
              className="inline-flex h-12 items-center justify-center rounded-md border border-zinc-300 bg-white px-5 text-sm font-medium text-zinc-950 transition hover:bg-zinc-100"
              href="/register"
            >
              Register
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link className="text-lg font-semibold text-zinc-950" href="/">
            Customer Home
          </Link>
          <nav className="flex items-center gap-4">
            <span className="text-sm font-medium text-zinc-700">
              {displayName}
            </span>
            <Link
              className="text-sm font-medium text-zinc-950 underline"
              href="/logout"
            >
              Logout
            </Link>
          </nav>
        </div>
      </header>
      <section className="mx-auto max-w-5xl px-6 py-16">
        <h1 className="text-4xl font-semibold text-zinc-950">Home</h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-zinc-600">
          You are signed in and your customer profile is ready to use.
        </p>
      </section>
    </main>
  );
}
