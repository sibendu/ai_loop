import { expect, test } from "@playwright/test";

test("auth providers are exposed for GitHub and Google", async ({ request }) => {
  const response = await request.get("/api/auth/providers");

  expect(response.ok()).toBe(true);

  const providers = await response.json();

  expect(Object.keys(providers).sort()).toEqual(["github", "google"]);
  expect(providers.github.name).toBe("GitHub");
  expect(providers.google.name).toBe("Google");
});
