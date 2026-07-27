import Link from "next/link";

import { AuthProviderForm } from "@/app/auth-provider-form";
import { missingCustomerMessage } from "@/lib/auth-constants";

type RegisterPageProps = {
  searchParams: Promise<{ message?: string }>;
};

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const message = (await searchParams).message;

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-6 py-12">
      <section className="w-full max-w-sm">
        <h1 className="text-3xl font-semibold text-zinc-950">Register</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Create your customer profile with GitHub or Google.
        </p>
        {message ? (
          <p
            className="mt-5 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
            role="status"
          >
            {message || missingCustomerMessage}
          </p>
        ) : null}
        <div className="mt-6">
          <AuthProviderForm intent="register" />
        </div>
        <p className="mt-6 text-sm text-zinc-600">
          Already registered?{" "}
          <Link className="font-medium text-zinc-950 underline" href="/login">
            Log in
          </Link>
        </p>
      </section>
    </main>
  );
}
