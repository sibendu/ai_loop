import { defineConfig, devices } from "@playwright/test";

const artifactDirectory = process.env.AI_LOOP_ARTIFACT_DIR ?? ".ai-loop/playwright";
const chromiumExecutablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const videoMode = process.env.PLAYWRIGHT_DISABLE_VIDEO
  ? "off"
  : "retain-on-failure";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  outputDir: `${artifactDirectory}/test-results`,
  reporter: [["list"], ["html", { outputFolder: `${artifactDirectory}/report`, open: "never" }]],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: videoMode,
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        ...(chromiumExecutablePath
          ? { launchOptions: { executablePath: chromiumExecutablePath } }
          : {}),
      },
    },
  ],
});
