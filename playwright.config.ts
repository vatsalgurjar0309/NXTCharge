import fs from "node:fs";
import { chromium, defineConfig } from "@playwright/test";

const bundled = chromium.executablePath();
const chromeExe = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const executablePath = fs.existsSync(bundled)
  ? undefined
  : fs.existsSync(chromeExe)
    ? chromeExe
    : undefined;

export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  use: {
    headless: true,
    viewport: { width: 1440, height: 1080 },
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  reporter: "list",
});
