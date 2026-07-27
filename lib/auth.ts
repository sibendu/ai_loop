import "server-only";

import type { Account, NextAuthOptions, Profile } from "next-auth";
import GitHubProvider from "next-auth/providers/github";
import GoogleProvider from "next-auth/providers/google";

import { prisma } from "@/lib/prisma";

export const authIntentCookieName = "auth_intent";
export const missingCustomerMessage =
  "No registration was found for that account. Please register first.";

type AuthIntent = "login" | "register";

function requireEnv(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing required auth environment variable: ${name}`);
  }

  return value;
}

function resolveIntent(rawIntent?: string): AuthIntent {
  return rawIntent === "register" ? "register" : "login";
}

function customerData(account: Account, profile?: Profile) {
  return {
    provider: account.provider,
    providerAccountId: account.providerAccountId,
    email: profile?.email ?? null,
    name: profile?.name ?? null,
    image: profile?.image ?? null,
  };
}

export async function findCustomerForAccount(account: Account) {
  return prisma.customer.findUnique({
    where: {
      provider_providerAccountId: {
        provider: account.provider,
        providerAccountId: account.providerAccountId,
      },
    },
  });
}

export async function ensureCustomerForAccount(
  account: Account,
  profile?: Profile,
) {
  const data = customerData(account, profile);

  return prisma.customer.upsert({
    where: {
      provider_providerAccountId: {
        provider: data.provider,
        providerAccountId: data.providerAccountId,
      },
    },
    create: data,
    update: {
      email: data.email,
      name: data.name,
      image: data.image,
    },
  });
}

export function buildAuthOptions(intent?: string): NextAuthOptions {
  return {
    providers: [
      GoogleProvider({
        clientId: requireEnv("GOOGLE_CLIENT_ID"),
        clientSecret: requireEnv("GOOGLE_CLIENT_SECRET"),
      }),
      GitHubProvider({
        clientId: requireEnv("GITHUB_ID"),
        clientSecret: requireEnv("GITHUB_SECRET"),
      }),
    ],
    secret: requireEnv("NEXTAUTH_SECRET"),
    session: {
      strategy: "jwt",
    },
    callbacks: {
      async signIn({ account, profile }) {
        if (!account?.providerAccountId) {
          return false;
        }

        if (resolveIntent(intent) === "register") {
          await ensureCustomerForAccount(account, profile);
          return true;
        }

        const customer = await findCustomerForAccount(account);

        if (!customer) {
          return `/register?message=${encodeURIComponent(
            missingCustomerMessage,
          )}`;
        }

        return true;
      },
      async jwt({ token, account, profile }) {
        if (account?.providerAccountId) {
          const customer =
            resolveIntent(intent) === "register"
              ? await ensureCustomerForAccount(account, profile)
              : await findCustomerForAccount(account);

          token.customerId = customer?.id;
        }

        return token;
      },
      async session({ session, token }) {
        session.customerId =
          typeof token.customerId === "string" ? token.customerId : undefined;

        return session;
      },
    },
  };
}
