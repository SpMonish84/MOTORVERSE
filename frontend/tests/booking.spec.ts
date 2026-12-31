import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";

test("guest selection, reservation history and operator confirmation", async ({
  page: p,
}) => {
  test.skip(
    process.env.MV_ISOLATED !== "1",
    "Use the disposable booking browser fixture",
  );
  if (!/^mv_test_[a-f0-9]{32}$/.test(process.env.POSTGRES_DB || ""))
    throw Error("Test database required");
  await p.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const res = await route.fetch({
      url: "http://127.0.0.1:8110" + url.pathname + url.search,
    });
    await route.fulfill({ response: res });
  });
  const email = randomUUID() + "@example.test",
    password = "Az7!" + randomUUID().slice(0, 8);
  const shot = async (name: string) => {
    await p.evaluate(() => document.fonts.ready);
    if (process.env.MV_REVIEW)
      await p.screenshot({
        path: "../.cache/review/prompt-10/" + name + ".png",
        fullPage: true,
      });
    const result = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  };
  await p.goto("/cars/porsche-911-gt3-rs");
  await p.getByText("Book Test Drive").first().click();
  await p
    .getByLabel("Location", { exact: true })
    .selectOption({ label: "Bengaluru" });
  await p.getByLabel("Date", { exact: true }).selectOption({ index: 1 });
  await p.locator(".chip10").first().click();
  await shot("booking");
  await p.getByText("Log in to confirm").click();
  await p.getByText("New here?", { exact: false }).click();
  await p.getByLabel("Full name").fill("Driver");
  await p.getByLabel("Email").fill(email);
  await p.getByLabel("Mobile phone").fill("+12025550166");
  await p.locator("#confirm").fill(password);
  await p.locator("#password").fill(password);
  await p.getByRole("button", { name: /Create account/ }).click();
  await p.getByText("Confirm reservation").click();
  await expect(p.getByText(/Simulated reservation/)).toBeVisible();
  await shot("confirmation");
  const calendar = await p.getByText("Download calendar").getAttribute("href");
  expect(
    await p.evaluate(async (url) => (await fetch(url!)).text(), calendar),
  ).toContain("BEGIN:VEVENT");
  await p.evaluate(() => {
    window.print = () => document.body.setAttribute("data-print", "ok");
  });
  await p.getByText("Print confirmation").click();
  await expect(p.locator("body")).toHaveAttribute("data-print", "ok");
  await p
    .getByText(/My bookings/)
    .first()
    .click();
  await expect(p.getByRole("heading", { name: "My bookings" })).toBeVisible();
  await expect(p.getByText(/pending/i)).toBeVisible();
  await shot("history");
  await p.goto("/admin");
  await expect(p.getByText("Administrator access required.")).toBeVisible();
  execFileSync(
    process.env.MV_PYTHON!,
    ["-m", "app.appointments", "--promote", email],
    { cwd: "../backend" },
  );
  await p.goto("/login");
  await p.getByLabel("Email").fill(email);
  await p.locator("#password").fill(password);
  await p.getByRole("button", { name: /Log in/ }).click();
  await p.getByText(/Administration/).click();
  await expect(p.getByText("Most booked")).toBeVisible();
  await shot("admin");
  await p.getByRole("navigation").getByText("bookings").click();
  await p.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(p.locator("article")).toContainText("confirmed");
  await p.goto("/admin/activity");
  await expect(p.locator("article").first()).toContainText("confirmed");
  await p.goto("/account/bookings");
  await p.locator("article a").first().click();
  await p.getByText("Reschedule", { exact: true }).click();
  await p
    .getByLabel("Location", { exact: true })
    .selectOption({ label: "Chennai" });
  await p.getByLabel("Date", { exact: true }).selectOption({ index: 2 });
  await p.locator(".chip10").last().click();
  await p.getByText("Reschedule booking").click();
  await expect(p.locator("article")).toContainText("Chennai");
  p.once("dialog", (dialog) => dialog.accept());
  await p.getByText("Cancel booking").click();
  await expect(p.locator("article")).toContainText("cancelled");
  await p.goto("/admin/activity");
  await expect(p.locator("article").first()).toContainText("confirmed");
  for (const route of ["vehicles", "users", "slots"]) {
    await p.goto("/admin/" + route);
    await expect(p.locator("h1").first()).toBeVisible();
    // The only registered user may already have been promoted to admin.
    const first = p.locator("article").first();
    await expect(
      route === "users" ? first.or(p.getByText("No matching records.")) : first,
    ).toBeVisible();
    await shot("admin-" + route);
  }
  await p.goto("/book/ducati-panigale-v4");
  await expect(p.getByText(/Simulated test ride/)).toBeVisible();
  await p
    .getByLabel("Location", { exact: true })
    .selectOption({ label: "Delhi" });
  await p.getByLabel("Date", { exact: true }).selectOption({ index: 1 });
  await p.locator(".chip10").first().click();
  await p.getByText("Confirm reservation").click();
  await expect(p.getByText(/Simulated reservation/)).toBeVisible();
  await p.setViewportSize({ width: 375, height: 812 });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});
