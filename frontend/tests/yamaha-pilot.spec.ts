import { test, expect } from "@playwright/test";
import { registerPilot } from "./pilotFixture";
test.use({ launchOptions: { args: ["--enable-unsafe-swiftshader"] } });
test("Yamaha pilot renders and persists a custom build", async ({
  page: p,
}) => {
  test.setTimeout(100000);
  test.skip(process.env.MOTORVERSE_YAMAHA_PILOT !== "1");
  await registerPilot(p);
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
  const chip = (part: string, id: string) =>
    p.getByRole("button", {
      name:
        part +
        " / " +
        ((
          {
            blue: "Cobalt metallic",
            scarlet: "Scarlet gloss",
            graphite: "Graphite matte",
            pearl: "Pearl white",
            gold: "Satin gold",
            black: "Black",
            silver: "Silver",
            clear: "Clear",
            amber: "Amber",
          } as Record<string, string>
        )[id] ?? "Factory"),
      exact: true,
    });
  const tab = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  const canvas = p.locator(".roomStage canvas");
  const field = (name: string) =>
    p.getByRole("combobox", { name, exact: true });
  const shot = async () => {
    await canvas.scrollIntoViewIfNeeded();
    await p.waitForTimeout(750);
    return canvas.screenshot();
  };
  await expect(chip("Fairing", "")).toBeVisible();
  expect((await response).ok()).toBeTruthy();
  await p.waitForTimeout(2000);
  expect(loads).toBe(1);
  const original = await shot();
  await chip("Fairing", "scarlet").click();
  const paint = await shot();
  expect(!paint.equals(original)).toBeTruthy();
  await chip("Front rim", "gold").click();
  const front = await shot();
  expect(!front.equals(paint)).toBeTruthy();
  await chip("Rear rim", "silver").click();
  const rear = await shot();
  expect(!rear.equals(front)).toBeTruthy();
  await expect(chip("Front rim", "gold")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(chip("Tank", "")).toHaveAttribute("aria-pressed", "true");
  await tab("Livery Artwork");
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
  await tab("Custom Build");
  await tab("Front wheel / five");
  for (const [part, finish] of [
    ["Front fender", "pearl"],
    ["Tail", "graphite"],
    ["Tank", "blue"],
    ["Mirror housing", "scarlet"],
    ["Windscreen", "clear"],
  ]) {
    await chip(part, finish).click();
  }
  await shot();
  await p.getByLabel("Custom build name").fill("Pilot");
  await p.getByText("Save custom build", { exact: true }).click();
  await expect(p).toHaveURL(/yamaha-r1m-2025\?build=/);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await expect(chip("Rear rim", "silver")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(chip("Fairing", "scarlet")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    p.getByRole("button", { name: "Front wheel / five" }),
  ).toHaveAttribute("aria-pressed", "true");
  await tab("Livery Artwork");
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
  await tab("Custom Build");
  for (const part of ["Rear rim", "Front rim", "Fairing"])
    await expect(chip(part, "")).toHaveAttribute("aria-pressed", "true");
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
