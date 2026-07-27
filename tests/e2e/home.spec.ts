import "dotenv/config";

import { expect, test } from "@playwright/test";
import { encode } from "next-auth/jwt";

test("unauthenticated home links to login and registration", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Welcome home" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Login" })).toHaveAttribute(
    "href",
    "/login",
  );
  await expect(page.getByRole("link", { name: "Register" })).toHaveAttribute(
    "href",
    "/register",
  );
  await expect(page.getByText("To get started, edit the page.tsx file.")).toHaveCount(
    0,
  );
  await expect(page.getByRole("link", { name: "Deploy Now" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Documentation" })).toHaveCount(0);
});

test("authenticated home shows user name and logout", async ({ page, context }) => {
  const secret = process.env.NEXTAUTH_SECRET;

  if (!secret) {
    throw new Error("NEXTAUTH_SECRET is required for authenticated home test");
  }

  const token = await encode({
    secret,
    token: {
      name: "Test Customer",
      email: "customer@example.com",
      customerId: "test-customer-id",
    },
  });

  await context.addCookies([
    {
      name: "next-auth.session-token",
      value: token,
      domain: "localhost",
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);

  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  await expect(page.getByText("Test Customer")).toBeVisible();
  await expect(page.getByRole("link", { name: "Logout" })).toHaveAttribute(
    "href",
    "/logout",
  );
  await expect(page.getByRole("link", { name: "Login" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Register" })).toHaveCount(0);
});
