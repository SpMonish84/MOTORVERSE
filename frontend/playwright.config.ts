import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: process.env.TEST_URL || "http://127.0.0.1:3100",
    channel: "chrome",
    reducedMotion: "reduce",
    launchOptions: { args: ["--disable-webgl"] },
  },
});
