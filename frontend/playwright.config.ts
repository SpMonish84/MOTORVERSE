import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: process.env.TEST_URL || "http://127.0.0.1:3100",
    browserName:
      process.env.MV_BROWSER === "webkit"
        ? "webkit"
        : process.env.MV_BROWSER === "firefox"
          ? "firefox"
          : "chromium",
    channel: process.env.MV_BROWSER ? undefined : "chrome",
    reducedMotion: "reduce",
    launchOptions: { args: process.env.MV_BROWSER ? [] : ["--disable-webgl"] },
  },
});
