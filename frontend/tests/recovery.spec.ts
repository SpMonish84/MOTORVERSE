import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("local mailbox signup, phone login and email-only recovery", async ({
  page: p,
  request,
}) => {
  test.skip(
    !process.env.MV_ISOLATED || !process.env.MV_MAILPIT,
    "Requires isolated database and local Mailpit",
  );
  if (!/^mv_test_[a-f0-9]{32}$/.test(process.env.POSTGRES_DB || ""))
    throw Error("Test database required");
  await p.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    await route.fulfill({
      response: await route.fetch({
        url: "http://127.0.0.1:8110" + url.pathname + url.search,
      }),
    });
  });
  const email = randomUUID() + "@example.test",
    phone = "+12025550177",
    password = "Ap7!" + randomUUID().slice(0, 9),
    next = password + "B";
  async function inbox(subject: string) {
    const res = await request.get("http://127.0.0.1:8025/api/v1/search", {
      params: { query: "to:" + email },
    });
    const box = (await res.json()) as {
      messages: { ID: string; Subject: string }[];
    };
    return box.messages.filter((m) => m.Subject === subject);
  }
  async function receive(subject: string) {
    await expect.poll(async () => (await inbox(subject)).length).toBe(1);
    const [msg] = await inbox(subject);
    return (await (
      await request.get("http://127.0.0.1:8025/api/v1/message/" + msg.ID)
    ).json()) as { HTML: string; Text: string };
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto("/register");
  await p.getByLabel("Full name").fill("Alex Driver");
  await p.getByLabel("Email address").fill(email);
  await expect(p.getByLabel("Mobile phone")).toHaveValue("+91");
  await p.getByLabel("Mobile phone").fill(phone);
  await p.locator("#password").fill(password);
  await p.locator("#confirm").fill(password);
  await p.getByRole("button", { name: /Create account/ }).click();
  await expect(p).toHaveURL(/\/account$/);
  const welcome = await receive("Welcome to MOTORVERSE, Alex!");
  expect(welcome.HTML).toContain("EXPLORE MOTORVERSE");
  expect(welcome.Text).toContain("Hi Alex");
  await p.getByText("Log out").click();
  await p.getByText("Forgot password?").click();
  await p.getByLabel("Email address").fill(email);
  await p.getByText("Send code").click();
  const notice = await receive("Your MOTORVERSE reset code");
  const code = notice.Text.match(/\b[0-9]{6}\b/)?.[0];
  if (!code) throw Error("Missing code in plain-text alternative");
  await p.getByLabel("Six-digit code").fill(code);
  await p.getByText("Verify code").click();
  await p.locator("#password").fill(next);
  await p.locator("#confirm").fill(next);
  await p.getByRole("button", { name: "Reset password" }).click();
  await expect(p).toHaveURL(/\/login$/);
  await receive("Your MOTORVERSE password has changed");
  await p.getByLabel("Email or phone").fill(phone);
  await p.locator("#password").fill(next);
  await p.getByRole("button", { name: /Log in/ }).click();
  await expect(p).toHaveURL(/\/account$/);
  expect(await inbox("Welcome to MOTORVERSE, Alex!")).toHaveLength(1);
  await p.goto("/account/settings");
  await p.getByRole("button", { name: "Delete account", exact: true }).click();
  await p.locator("#deletePassword").fill(next);
  await p.getByLabel("Type DELETE").fill("DELETE");
  const erase = p.getByRole("button", { name: "Permanently delete account" });
  await p.route(
    "**/api/v1/account/delete",
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 900));
      await route.fulfill({
        status: 503,
        json: { error: { message: "Please try again." } },
      });
    },
    { times: 1 },
  );
  await erase.click();
  await expect(erase).toBeDisabled();
  await expect(p.getByText("Updating account")).toBeVisible();
  await expect(p.getByText("Please try again.")).toBeVisible();
  await expect(p.getByText("Updating account")).toHaveCount(0);
  await p.evaluate(() => sessionStorage.setItem("mv-selected", "[]"));
  await erase.click();
  await expect(
    p.getByText(/Your account has been permanently deleted/),
  ).toBeVisible();
  expect(
    await p.evaluate(() => sessionStorage.getItem("mv-selected")),
  ).toBeNull();
  await p.goto("/account");
  await expect(p).toHaveURL(/\/login$/);
});

test("slow sign-in shows accessible feedback and recovers from failure", async ({
  page,
}) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({
      reducedMotion: width === 390 ? "reduce" : "no-preference",
    });
    let submissions = 0;
    await page.route("**/api/v1/auth/login", async (route) => {
      submissions++;
      expect(route.request().postDataJSON().country).toBe("IN");
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await route.fulfill({
        status: 503,
        json: { error: { message: "Service unavailable. Try again." } },
      });
    });
    await page.goto("/login");
    await page.getByLabel("Phone country").selectOption("IN");
    await page.getByLabel("Email or phone").fill("8123456789");
    await page.locator("#password").fill("Invalid7!");
    const submit = page.getByRole("button", { name: /Log in/ });
    await submit.click();
    await expect(submit).toBeDisabled();
    const pending = page.getByText("Signing in", { exact: true });
    await expect(pending).toBeVisible();
    await expect(pending).toHaveCSS("backdrop-filter", "blur(6px)");
    await expect(pending.locator("i")).toHaveCSS(
      "animation-name",
      width === 390 ? "none" : "mvTurn",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    await expect(
      page.getByText("Service unavailable. Try again."),
    ).toBeVisible();
    await expect(pending).toHaveCount(0);
    await expect(submit).toBeEnabled();
    expect(submissions).toBe(1);
    await page.unroute("**/api/v1/auth/login");
  }
});
