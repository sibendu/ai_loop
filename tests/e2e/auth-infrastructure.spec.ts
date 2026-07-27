import { expect, test } from "@playwright/test";

test("auth providers are exposed for GitHub and Google", async ({ request }) => {
  const response = await request.get("/api/auth/providers");

  expect(response.ok()).toBe(true);

  const providers = await response.json();

  expect(Object.keys(providers).sort()).toEqual(["github", "google"]);
  expect(providers.github.name).toBe("GitHub");
  expect(providers.google.name).toBe("Google");
});

test("/register renders provider choices and missing-record messages", async ({
  page,
}) => {
  const message =
    "No registration was found for that account. Please register first.";

  await page.goto(`/register?message=${encodeURIComponent(message)}`);

  await expect(page.getByRole("heading", { name: "Register" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with GitHub" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await expect(page.getByRole("status")).toContainText(message);
  await expect(page.getByRole("link", { name: "Log in" })).toHaveAttribute(
    "href",
    "/login",
  );
});

test("/login renders provider choices", async ({ page }) => {
  await page.goto("/login");

  await expect(page.getByRole("heading", { name: "Login" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with GitHub" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Register first" })).toHaveAttribute(
    "href",
    "/register",
  );
});

test("auth provider actions start OAuth authorization without popups", async ({
  context,
  page,
}) => {
  let popupOpened = false;
  page.on("popup", () => {
    popupOpened = true;
  });

  await page.route(/https:\/\/github\.com\/login\/oauth\/authorize.*/, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<h1>GitHub OAuth</h1>",
    }),
  );
  await page.route(/https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth.*/, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<h1>Google OAuth</h1>",
    }),
  );

  await page.goto("/login");

  const githubPost = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      request.url().includes("/api/auth/signin/github"),
  );
  await Promise.all([
    page.waitForURL(/https:\/\/github\.com\/login\/oauth\/authorize/),
    page.getByRole("button", { name: "Continue with GitHub" }).click(),
  ]);
  await githubPost;

  let localCookies = await context.cookies("http://localhost:3000");
  expect(localCookies.find((cookie) => cookie.name === "auth_intent")?.value).toBe(
    "login",
  );

  await page.goto("/register");

  const googlePost = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      request.url().includes("/api/auth/signin/google"),
  );
  await Promise.all([
    page.waitForURL(/https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth/),
    page.getByRole("button", { name: "Continue with Google" }).click(),
  ]);
  await googlePost;

  localCookies = await context.cookies("http://localhost:3000");
  expect(localCookies.find((cookie) => cookie.name === "auth_intent")?.value).toBe(
    "register",
  );
  expect(popupOpened).toBe(false);
});

test("logout clears auth cookies and returns to login", async ({ page, context }) => {
  await context.addCookies([
    {
      name: "next-auth.session-token",
      value: "test-session",
      domain: "localhost",
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
    {
      name: "auth_intent",
      value: "login",
      domain: "localhost",
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);

  await page.goto("/logout");

  await expect(page).toHaveURL(/\/login$/);
  const cookies = await context.cookies();

  expect(cookies.some((cookie) => cookie.name === "next-auth.session-token")).toBe(
    false,
  );
  expect(cookies.some((cookie) => cookie.name === "auth_intent")).toBe(false);
});
