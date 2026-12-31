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

test.use({ launchOptions: { args: ["--enable-unsafe-swiftshader"] } });
test("Yamaha pilot renders and persists a custom build", async ({
  page: p,
}) => {
  test.setTimeout(100000);
  test.skip(process.env.MOTORVERSE_YAMAHA_PILOT !== "1");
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
  await p.goto("/configurator/yamaha-r1m-2025");
  let loads = 0;
  p.on("request", (r) => {
    if (r.url().endsWith("/local/yamaha.glb")) loads++;
  });
  const start = p.getByText("View local 3D pilot");
  await expect(start).toBeVisible();
  expect(loads).toBe(0);
  const response = p.waitForResponse(/yamaha\.glb$/);
  await start.click();
  const canvas = p.locator(".roomStage canvas");
  const field = (name: string) =>
    p.getByRole("combobox", { name, exact: true });
  const shot = async () => {
    await canvas.scrollIntoViewIfNeeded();
    await p.waitForTimeout(750);
    return canvas.screenshot();
  };
  await expect(field("Fairing")).toBeVisible();
  expect((await response).ok()).toBeTruthy();
  await p.waitForTimeout(2000);
  expect(loads).toBe(1);
  const original = await shot();
  await field("Fairing").selectOption("scarlet");
  const paint = await shot();
  expect(!paint.equals(original)).toBeTruthy();
  await field("Front rim").selectOption("gold");
  const front = await shot();
  expect(!front.equals(paint)).toBeTruthy();
  await field("Rear rim").selectOption("silver");
  const rear = await shot();
  expect(!rear.equals(front)).toBeTruthy();
  await expect(field("Front rim")).toHaveValue("gold");
  await expect(field("Tank")).toHaveValue("");
  await p.getByText("Add stripe", { exact: true }).click();
  let prior = rear;
  for (const [key, value] of [
    ["scale", "190"],
    ["y", "43"],
    ["rotation", "31"],
  ]) {
    const current = await shot();
    expect(!current.equals(prior), key).toBeTruthy();
    prior = current;
    await p.getByRole("slider", { name: key, exact: true }).fill(value);
  }
  const custom = await shot();
  expect(!custom.equals(prior)).toBeTruthy();
  await canvas.hover();
  await p.mouse.down();
  await p.mouse.move(250, 310, { steps: 6 });
  await p.mouse.up();
  await p.waitForTimeout(1500);
  const rotated = await shot();
  expect(!rotated.equals(custom)).toBeTruthy();
  await canvas.hover();
  await p.mouse.wheel(0, -300);
  expect(!(await shot()).equals(rotated)).toBeTruthy();
  await field("Camera").selectOption("Profile");
  for (const [part, finish] of [
    ["Front fender", "pearl"],
    ["Tail", "graphite"],
    ["Tank", "blue"],
    ["Mirror housing", "scarlet"],
    ["Windscreen", "clear"],
  ]) {
    await field(part).selectOption(finish);
  }
  await shot();
  await p.getByLabel("Custom build name").fill("Pilot");
  await p.getByText("Save custom build", { exact: true }).click();
  await expect(p).toHaveURL(/yamaha-r1m-2025\?build=/);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await expect(field("Rear rim")).toHaveValue("silver");
  await expect(field("Fairing")).toHaveValue("scarlet");
  await expect(
    p.getByRole("slider", { name: "rotation", exact: true }),
  ).toHaveValue("31");
  await expect(canvas).toBeVisible();
  await p.waitForTimeout(2000);
  const mobile = await shot();
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await p.getByText("Reset to factory", { exact: true }).click();
  for (const part of ["Rear rim", "Front rim", "Fairing"])
    await expect(field(part)).toHaveValue("");
  await expect(p.getByText("Remove layer")).toHaveCount(0);
  expect(!(await shot()).equals(mobile)).toBeTruthy();
  await p.getByText("Photography", { exact: true }).click();
  await expect(canvas).toHaveCount(0);
  await p.addInitScript(() => {
    const proto = HTMLCanvasElement.prototype;
    proto.getContext = new Proxy(proto.getContext, {
      apply(target, element, args) {
        return args[0] === "webgl2"
          ? null
          : Reflect.apply(target, element, args);
      },
    });
  });
  await p.reload();
  await expect(p.getByText("3D unavailable on this device.")).toBeVisible();
  await expect(canvas).toHaveCount(0);
});
