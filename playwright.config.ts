import { defineConfig, devices } from "@playwright/test"
import { createHash } from "node:crypto"

// Each checkout serves on its own port, so other apps and worktrees never answer in its place.
const port =
  Number(process.env.PW_PORT) ||
  30_000 + (createHash("sha1").update(process.cwd()).digest().readUInt16BE(0) % 10_000)
const baseURL = `http://127.0.0.1:${port}`

export default defineConfig({
  testDir: "./e2e",
  testIgnore: "**/pwa/**",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"] },
    },
    {
      name: "mobile-webkit",
      use: { ...devices["iPhone 13"] },
    },
  ],
  webServer: {
    command: `pnpm dev:app --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
  },
})
