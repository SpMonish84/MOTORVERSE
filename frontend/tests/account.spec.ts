import AxeBuilder from "@axe-core/playwright";
import { test, expect, type BrowserContext } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("driver account, guest import, restore and logout isolation", async ({
  page: p,
  browser,
  baseURL,
}) => {
  async function isolate(context: BrowserContext) {
    if (process.env.MV_ISOLATED === "1") {
      await context.route("**/api/v1/**", async (route) => {
        const url = new URL(route.request().url());
        await route.fulfill({
          response: await route.fetch({
            url: "http://127.0.0.1:8110" + url.pathname + url.search,
          }),
        });
      });
    }
  }
  await isolate(p.context());
  const email = "mv-e2e-" + randomUUID() + "@example.test",
    password = "Az7!" + randomUUID().slice(0, 8);
  const shot = async (name: string) => {
    if (!process.env.MV_BROWSER) {
      const violations = (
        await new AxeBuilder({ page: p })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations;
      expect(
        violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      ).toEqual([]);
    }
    if (process.env.MV_REVIEW)
      await p.screenshot({
        path: "../.cache/review/prompt-09/" + name + ".png",
        fullPage: true,
      });
  };
  const button = (name: string) => p.getByRole("button", { name, exact: true });
  await p.goto("/account");
  await expect(p).toHaveURL(/\/login$/);
  await expect(button("Log in →")).toBeEnabled();
  await shot("login");
  await p.goto("/cars");
  await p.locator(".machine").first().getByLabel("Save to garage").click();
  await p.evaluate(() =>
    localStorage.setItem(
      "mv-builds-1",
      JSON.stringify([
        { name: "Track day", slug: "gt", code: "1.00100000001" },
      ]),
    ),
  );
  await p.goto("/register");
  await p.getByLabel("Full name").fill("Alex");
  await p.getByLabel("Email").fill(email);
  await p.getByLabel("Mobile phone").fill("+12025550165");
  await p.locator("#confirm").fill(password);
  await p.locator("#password").fill(password);
  await button("Create account →").click();
  await button("Import guest garage").click();
  await expect(p.getByText("Track day")).toBeVisible();
  await shot("dashboard");
  await p.goto("/");
  for (let i = 0; i < 2; i++) {
    await p.reload();
    await expect(
      p.getByLabel("Account", { exact: true }).first(),
    ).toBeVisible();
    expect(await p.evaluate(() => scrollY)).toBe(0);
    await expect(p).toHaveURL(/\/$/);
  }
  await p.goto("/account");
  await p.getByRole("navigation").getByText("garage", { exact: true }).click();
  await expect(p.getByText(/911 GT3/)).toBeVisible();
  await button("Add to comparison").click();
  await shot("garage");
  const desktop = p.viewportSize()!;
  for (const width of [390, desktop.width]) {
    await p.setViewportSize({ ...desktop, width });
    const photo = p.locator(".vehiclePhoto-garage img").first();
    await expect(photo).toBeVisible();
    await expect
      .poll(() => photo.evaluate((e) => (e as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
  }
  await expect(
    p.getByRole("navigation").getByText("builds", { exact: true }),
  ).toHaveCount(0);
  await p.goto("/account/builds");
  await expect(p).toHaveURL(/account\/garage$/);
  await button("Duplicate").click();
  await expect(
    p.locator("article").filter({ hasText: "Restore in Studio" }),
  ).toHaveCount(2);
  await p.getByLabel("Build name").first().fill("Night run");
  await button("Rename").first().click();
  await expect(p.getByRole("heading", { name: "Night run" })).toBeVisible();
  await shot("builds");
  await p.getByText("Restore in Studio", { exact: false }).first().click();
  await expect(p).toHaveURL(/gt\?build=1\.00100000001/);
  await p.getByLabel("Build name").fill("Private");
  await button("Save build").click();
  await expect(p.getByText("Saved to your account.")).toBeVisible();
  await p.goto("/account/settings");
  await button("Edit profile").click();
  await p.getByLabel("Full name").fill("Sam");
  await p.getByLabel("City").fill("Bengaluru");
  await p.getByLabel("Preferred vehicle category").selectOption("Cars");
  const file = p.locator(".driver9 input[type=file]");
  await file.setInputFiles({
    name: "bad.png",
    mimeType: "image/png",
    buffer: Buffer.from("invalid"),
  });
  await expect(p.locator(".driver9 [role=alert]")).toBeVisible();
  const png = await p.evaluate(
    () => document.createElement("canvas").toDataURL().split(",")[1],
  );
  await file.setInputFiles({
    name: "driver.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });
  await expect(button("Remove picture")).toBeVisible();
  await button("Save profile").click();
  await expect(p.getByText("Changes saved.")).toBeVisible();
  await p.reload();
  await expect(p.getByRole("img", { name: "Profile picture" })).toBeVisible();
  await expect(p.getByText("Bengaluru", { exact: true })).toBeVisible();
  await shot("profile");
  await p.setViewportSize({ width: 320, height: 740 });
  await button("Edit profile").click();
  await button("Remove picture").click();
  await shot("profile-mobile");
  await button("Cancel").click();
  await expect(p.getByRole("img", { name: "Profile picture" })).toBeVisible();
  await button("Edit profile").click();
  await button("Remove picture").click();
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await button("Save profile").click();
  await expect(p.getByText("Changes saved.")).toBeVisible();
  await p.setViewportSize(desktop);
  // A new browser context restores only durable cookies. No local/session storage.
  const cookies = (await p.context().cookies()).filter(
    (c) => c.expires > Date.now() / 1000,
  );
  expect(
    cookies.some((c) => c.name.endsWith("mv_session") && c.httpOnly),
  ).toBeTruthy();
  const restored = await browser.newContext({
    baseURL,
    storageState: { cookies, origins: [] },
  });
  await isolate(restored);
  const fresh = await restored.newPage();
  await fresh.goto("/account/settings");
  await expect(fresh.getByText("Bengaluru", { exact: true })).toBeVisible();
  await expect(fresh.locator(".avatar9")).toHaveText("S");
  await restored.close();
  const tab = await p.context().newPage();
  await tab.goto("/account");
  await expect(tab.getByText(/Welcome, Sam/)).toBeVisible();
  await expect(tab.locator(".hero9 a")).toHaveCount(0);
  await button("Log out").click();
  await expect(tab).toHaveURL(/\/login$/);
  await tab.close();
  await expect(p).toHaveURL(/\/login$/);
  await expect(button("Log in →")).toBeEnabled();
  await p.goto("/configurator");
  await expect(p.getByText(/Track day/)).toBeVisible();
  await expect(p.getByText(/Private|Night run/)).toHaveCount(0);
  await p.goto("/login");
  await p.getByLabel("Email").fill(email);
  await p.locator("#password").fill(password);
  await button("Log in →").click();
  await expect(p.getByText(/Welcome, Sam/)).toBeVisible();
  await expect(p.getByText("Private")).toBeVisible();
  await expect(button("Import guest garage")).toHaveCount(0);
  await p.setViewportSize({ width: 375, height: 812 });
  await expect
    .poll(() => p.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(375);
  await p.goto("/cars");
  await expect(p.locator('a[href="/account"]').first()).toBeAttached();
  await p.locator(".machine").getByLabel("Save to garage").first().click();
  await expect
    .poll(() =>
      p.evaluate(
        async () =>
          (await (await fetch("/api/v1/account")).json()).vehicles.length,
      ),
    )
    .toBe(2);
  expect(
    await p.evaluate(
      () => JSON.parse(localStorage.getItem("mv-saved") || "[]").length,
    ),
  ).toBe(1);
});
