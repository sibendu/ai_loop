import NextAuth from "next-auth";
import { cookies } from "next/headers";

import { authIntentCookieName } from "@/lib/auth-constants";
import { buildAuthOptions } from "@/lib/auth";

async function handler(
  req: Request,
  context: RouteContext<"/api/auth/[...nextauth]">,
) {
  const cookieStore = await cookies();
  const intent = cookieStore.get(authIntentCookieName)?.value;
  const nextAuthHandler = NextAuth(buildAuthOptions(intent));

  return nextAuthHandler(req, context);
}

export { handler as GET, handler as POST };
