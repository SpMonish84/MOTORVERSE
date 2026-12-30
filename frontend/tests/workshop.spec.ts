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

test("custom garage lifecycle and a second signed-in browser", async ({
  page: p,
  browser,
  baseURL,
}) => {
  test.skip(process.env.MV_ISOLATED !== "1", "Disposable fixture required");
  if (!/^mv_test_[a-f0-9]{32}$/.test(process.env.POSTGRES_DB || ""))
    throw Error("Test database required");
  await isolated(p);
  const email = randomUUID() + "@example.test",
    password = "Az7!" + randomUUID().slice(0, 8);
  await p.goto("/register");
  await p.getByLabel("Full name").fill("Driver");
  await p.getByLabel("Email address").fill(email);
  await p.getByLabel("Mobile phone").fill("+12025550171");
  await p.locator("#password").fill(password);
  await p.locator("#confirm").fill(password);
  await p.getByRole("button", { name: /Create account/ }).click();
  await expect(p).toHaveURL(/\/account$/);
  await p.goto("/account/garage");
  await p.getByText(/Build Custom Vehicle/).click();
  await expect(p.locator(".workshop")).toBeVisible();
  await p.locator(".roomTypes button").last().click();
  await p
    .getByRole("combobox", { name: "Manufacturer", exact: true })
    .selectOption("yamaha");
  await p
    .getByRole("combobox", { name: "Model", exact: true })
    .selectOption("yamaha-r1m-2015");
  await expect(p).toHaveURL(/yamaha-r1m-2015$/);
  await expect(p.getByText("View in 3D")).toHaveCount(0);
  await p.locator(".roomMain .roomSave").click();
  await p.getByText("Add number", { exact: true }).click();
  await p.getByLabel("Racing number").fill("46");
  await p.getByText("Add stripe", { exact: true }).click();
  await p.getByText("Undo", { exact: true }).click();
  await expect(p.getByLabel("Racing number")).toHaveValue("46");
  await p.getByText("Redo", { exact: true }).click();
  await p.getByText("Remove layer", { exact: true }).click();
  const file = p.locator("input[type=file]");
  await expect(file).toBeDisabled();
  await p.getByText(/I have permission/).click();
  await file.setInputFiles({
    name: "invalid.png",
    mimeType: "image/png",
    buffer: Buffer.from("invalid"),
  });
  await expect(p.getByText(/Use a valid PNG/)).toBeVisible();
  const data = await p.evaluate(
    () => document.createElement("canvas").toDataURL().split(",")[1],
  );
  await file.setInputFiles({
    name: "graphic.png",
    mimeType: "image/png",
    buffer: Buffer.from(data, "base64"),
  });
  await expect(file).toBeDisabled();
  await p.getByLabel("Custom build name").fill("Track test");
  await p.getByText("Save custom build", { exact: true }).click();
  await expect(p).toHaveURL(/yamaha-r1m-2015\?build=/);
  await p.reload();
  await expect(p.getByLabel("Custom build name")).toHaveValue("Track test");
  await p.getByLabel("Custom build name").fill("Track revised");
  await p.getByText("Update build", { exact: true }).click();
  await expect(p.locator(".customList")).toContainText("Track revised");
  await p.getByText("Duplicate build", { exact: true }).click();
  await expect(p.locator(".customList a")).toHaveCount(2);
  await p.getByText("Reset to factory", { exact: true }).click();
  await expect(p.getByText("Remove layer")).toHaveCount(0);
  p.once("dialog", (d) => d.accept());
  await p.getByText("Delete build", { exact: true }).click();
  await expect(p.locator(".customList a")).toHaveCount(1);
  await p.setViewportSize({ width: 320, height: 820 });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  const other = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 840 },
    reducedMotion: "reduce",
  });
  try {
    await isolated(other);
    await other.goto("/login");
    await other.getByLabel("Email").fill(email);
    await other.locator("#password").fill(password);
    await other.getByRole("button", { name: /Log in/ }).click();
    await expect(other).toHaveURL(/\/account$/);
    await other.goto("/account/garage");
    await expect(
      other.getByText("Edit in Studio", { exact: true }),
    ).toBeVisible();
    await other.locator(".customList a").click();
    await expect(other.getByLabel("Custom build name")).toHaveValue(
      "Track revised",
    );
    await expect(other.locator(".artPanel select option")).toHaveCount(2);
    await expect(other.getByLabel("Racing number")).toHaveValue("46");
  } finally {
    await other.close();
  }
});
