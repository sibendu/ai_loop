import { expect, test } from "@playwright/test";

test("the application responds", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).not.toBeEmpty();
});
