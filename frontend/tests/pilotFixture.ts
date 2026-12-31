import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

async function isolated(page: Page) {
  page.setDefaultTimeout(7500);
  await page.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const response = await route.fetch({
      url: "http://127.0.0.1:8110" + url.pathname + url.search,
    });
    await route.fulfill({ response });
  });
}

export async function registerPilot(p: Page, phone = "+12025550171") {
  test.skip(process.env.MV_ISOLATED !== "1", "Disposable fixture required");
  if (!/^mv_test_[a-f0-9]{32}$/.test(process.env.POSTGRES_DB || ""))
    throw Error("Test database required");
  await isolated(p);
  const email = randomUUID() + "@example.test",
    password = "Az7!" + randomUUID().slice(0, 8);
  await p.goto("/register");
  await p.getByLabel("Full name").fill("Driver");
  await p.getByLabel("Email address").fill(email);
  await p.getByLabel("Mobile phone").fill(phone);
  await p.locator("#password").fill(password);
  await p.locator("#confirm").fill(password);
  await p.getByRole("button", { name: /Create account/ }).click();
  await expect(p).toHaveURL(/\/account$/);
}
