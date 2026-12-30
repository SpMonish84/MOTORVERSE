import { test, expect, chromium, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  manifest,
  encode,
  decode,
  slugs,
  move,
  readGarage,
  validate,
  type Timeline,
} from "../src/features/configurator/manifest";
import { construct } from "../src/features/configurator/geometry";
import { apply, weave } from "../src/features/configurator/materials";
import type { Mesh, MeshPhysicalMaterial, BufferGeometry } from "three";
for (const slug of slugs) {
  const m = manifest(slug);
  test("versioned builds and history " + slug, () => {
    const b = { ...m.defaults, paint: "Racing Blue" };
    expect(decode(m, encode(m, b))).toEqual(b);
    expect(
      decode(m, encode(m, { ...b, [m.accessory]: m.groups[m.accessory][1] })),
    ).toBeNull();
    for (const bad of [
      "",
      "1.",
      "2.00000000000",
      "1.99999999999",
      "https://invalid.example/",
    ])
      expect(decode(m, bad)).toBeNull();
    expect(readGarage("{")).toEqual([]);
    expect(
      readGarage(JSON.stringify([{ name: "a", slug, code: "0.123" }])),
    ).toEqual([]);
    expect(
      readGarage(JSON.stringify([{ name: "a", slug, code: encode(m, b) }])),
    ).toHaveLength(1);
    let t: Timeline = { now: m.defaults, past: [], future: [] };
    t = move(t, b);
    expect(move(t, "undo").now).toEqual(m.defaults);
    expect(move(move(t, "undo"), "redo").now).toEqual(b);
    expect(move(t, m.defaults).now).toEqual(m.defaults);
    for (let i = 0; i < 50; i++) t = move(t, i % 2 ? b : m.defaults);
    expect(t.past).toHaveLength(40);
  });
  test("validate procedural meshes and physical materials " + slug, () => {
    expect(validate(m, new Set())).toContain("paint");
    for (const low of [false, true]) {
      const group = construct(m, low),
        texture = weave();
      expect(validate(m, new Set(group.children.map((x) => x.name)))).toEqual(
        [],
      );
      const meshes = group.children as Mesh<
        BufferGeometry,
        MeshPhysicalMaterial
      >[];
      const get = (name: string) => meshes.find((o) => o.name === name)!;
      apply(group, m.defaults, texture);
      const tyre = get("rubber").material.color.getHexString();
      const triangles = meshes
        .filter((o) => o.visible)
        .reduce((n, o) => n + o.geometry.attributes.position.count / 3, 0);
      console.log(
        slug,
        low ? "low" : "full",
        JSON.stringify({
          ...group.userData,
          triangles,
          groups: meshes.length,
          visible: meshes.filter((o) => o.visible).length,
        }),
      );
      expect(triangles).toBeLessThan(200000);
      apply(
        group,
        {
          ...m.defaults,
          paint: "Racing Blue",
          finish: "Carbon weave",
          wheels: "Turbine",
        },
        texture,
      );
      expect(get("paint").material.color.getHexString()).toBe("164fe5");
      expect(get("paint").material.map).toBe(texture);
      expect(get("rubber").material.color.getHexString()).toBe(tyre);
      expect(get("turbine").visible).toBeTruthy();
      expect(get("wheels").visible).toBeFalsy();
      for (const mesh of meshes) {
        expect(
          mesh.geometry.attributes.position.array.every(Number.isFinite),
        ).toBeTruthy();
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      texture.dispose();
    }
  });
}
const root = "/configurator";
const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function audit(p: Page) {
  const scan = await new AxeBuilder({ page: p }).analyze();
  expect
    .soft(scan.violations.map((v) => [v.id, v.nodes[0].target]))
    .toEqual([]);
}
test("studio fallback and garage", async ({ page: p }) => {
  await p.addInitScript(() => localStorage.setItem("mv-low", "true"));
  await p.goto(root);
  await expect(p.locator(".roomTypes")).toBeVisible();
  await expect(p.locator(".roomStage img")).toHaveCount(0);
  await audit(p);
  await p.locator('a[href="/configurator/r-sport"]').first().click();
  await expect(p.getByText(/2D illustration/)).toBeVisible();
  await expect(p.locator("canvas")).toHaveCount(0);
  await p.locator(".picks button").nth(1).click();
  await expect(p.locator(".bill")).toContainText("$12,560.00");
  await btn(p, "Undo").click();
  await expect(p.locator(".bill")).toContainText("$12,500.00");
  await btn(p, "Redo").click();
  await p.getByLabel("Build name").fill("Sunday");
  await btn(p, "Save build").click();
  await btn(p, "Duplicate").click();
  await expect(p.locator(".saveRow")).toHaveCount(2);
  await p.locator(".saveRow").last().getByText("Delete").click();
  await btn(p, "Reset all").click();
  await btn(p, "Restore").click();
  const url = p.url();
  await p.reload();
  await p.evaluate(() => localStorage.removeItem("mv-session-r-sport"));
  await p.goto("/configurator");
  await p.goto(url);
  await expect(p.locator(".bill")).toContainText("$12,560.00");
  await expect(p.locator(".modelName")).toContainText("Racing Blue");
  await audit(p);
  await p.goto(root + "/gt?build=1.99999");
  await expect(
    p.getByRole("status").filter({ hasText: "Invalid" }),
  ).toBeVisible();
  await p.setViewportSize({ width: 360, height: 810 });
  await btn(p, "Collapse controls").click();
  await expect(p.locator(".picks")).not.toBeVisible();
  await btn(p, "Expand controls").click();
  await p.locator(".parts").getByText("wing", { exact: true }).click();
  await expect(p.locator(".picks button").last()).toBeDisabled();
  await p.locator(".parts").getByText("wheels", { exact: true }).click();
  await p.locator(".picks button").last().click();
  await expect(p.locator(".bill")).toContainText("$72,225.00");
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  expect((await p.goto(root + "/unknown-model"))?.status()).toBe(404);
});
test("graphics failure keeps configuration usable", async ({ page: p }) => {
  await p.addInitScript(() => {
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: () => null,
    });
  });
  await p.goto(root + "/gt");
  await expect(p.getByText("Retry 3D")).toBeVisible();
  await p.locator(".picks button").nth(1).click();
  await expect(p.locator(".bill")).toContainText("$72,060.00");
});
test("Chromium WebGL model, presets, wheels, screenshot and context loss", async ({
  browserName,
  baseURL,
}) => {
  test.skip(browserName !== "chromium", "Dedicated Chromium WebGL run");
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const ctx = await browser.newContext({ baseURL, reducedMotion: "reduce" });
    const p = await ctx.newPage();
    p.setDefaultTimeout(9000);
    for (const slug of slugs) {
      await p.goto(root + "/" + slug);
      const canvas = p.locator("canvas[data-stats]");
      await expect(canvas).toBeVisible({ timeout: 16000 });
      await p.locator(".picks button").nth(1).click();
      await expect(canvas).toHaveAttribute("data-stats", /164fe5/);
      await p.locator(".parts").getByText("wheels", { exact: true }).click();
      await p.locator(".picks button").last().click();
      await expect(canvas).toHaveAttribute("data-stats", /"turbine":true/);
      await p.getByLabel("Camera").selectOption("Wheel");
      await p.getByLabel("Environment").selectOption("Race Garage");
      await btn(p, "Show original").click();
      await expect(canvas).toHaveAttribute("data-stats", /ed2533/);
      await btn(p, "Show custom").click();
      const down = p.waitForEvent("download");
      await btn(p, "Save PNG").click();
      expect((await down).suggestedFilename()).toMatch(/\.png$/);
      await audit(p);
      const frame = async () =>
        JSON.parse((await canvas.getAttribute("data-stats")) || "{}")
          .frame as number;
      const before = await frame();
      await btn(p, "Orbit").click();
      await expect.poll(frame).toBeGreaterThan(before + 4);
      await btn(p, "Pause").click();
      await btn(p, "Fullscreen").click();
      await p.keyboard.press("Escape");
      await expect(btn(p, "Fullscreen")).toBeVisible();
      await canvas.evaluate((el) =>
        (el as HTMLCanvasElement)
          .getContext("webgl2")
          ?.getExtension("WEBGL_lose_context")
          ?.loseContext(),
      );
      await expect(p.getByText("Retry 3D")).toBeVisible();
      await btn(p, "Retry 3D").click();
      await expect(canvas).toBeVisible({ timeout: 15000 });
    }
  } finally {
    await browser.close();
  }
});
