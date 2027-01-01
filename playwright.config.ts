import { defineConfig, devices } from "@playwright/test";

const origin = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: origin,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "react",
      use: {
        ...devices["Desktop Chrome"],
      },
    },
    {
      name: "hotwire",
      use: {
        ...devices["Desktop Chrome"],
      },
    },
    {
      name: "hotwire-actions",
      testMatch: "properties/**/*.spec.ts",
      use: {
        ...devices["Desktop Chrome"],
      },
    },
  ],
});
