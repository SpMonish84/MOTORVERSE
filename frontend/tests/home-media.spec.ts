import { homePreview } from "./preview";
import { test, expect } from "@playwright/test";
test("two posters, six engineering figures and shared photography", async ({
  page: p,
}) => {
  await p.goto("/");
  await expect(p.locator(".scene")).toHaveCount(2);
  for (const [i, stem] of ["porsche-911", "rossi-yamaha-victory"].entries()) {
    const frame = homePreview[stem + "-poster"];
    const image = p.locator(".scene").nth(i).locator("img");
    if (frame)
      expect(
        decodeURIComponent((await image.getAttribute("src")) || ""),
      ).toContain(frame);
    else await expect(image).toHaveCount(0);
  }
  await expect(p.locator(".hero video")).toHaveCount(0);
  await expect(p.locator(".count")).toContainText("01/ 02");
  for (const width of [360, 390, 768, 1440, 1920]) {
    await p.setViewportSize({ width, height: 900 });
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      width,
    );
  }
  await p.getByLabel("Next slide").click();
  await expect(p.locator(".count")).toContainText("02/ 02");
  await p.getByLabel("Next slide").click();
  await expect(p.locator("h1")).toContainText("Beyond");
  const keys = [
    "engine",
    "aerodynamics",
    "braking",
    "suspension",
    "lightweight-materials",
    "electronics",
  ];
  const images = new Set();
  for (let i = 0; i < 6; i++) {
    await p.locator(".topic button").nth(i).click();
    await expect(p.locator(".plate small")).toContainText("0" + (i + 1));
    await expect(p.locator(".plate img")).toHaveCount(1);
    if (homePreview[keys[i]])
      expect(
        decodeURIComponent(
          (await p.locator(".plate img").getAttribute("src")) || "",
        ),
      ).toContain(homePreview[keys[i]]);
    images.add(
      await p.locator(".plate img").evaluate(async (e) => {
        const im = e as HTMLImageElement;
        await im.decode();
        return im.src;
      }),
    );
  }
  expect(images.size).toBe(6);
  for (let i = 0; i < 2; i++) {
    await p.locator(".studio .tabs button").nth(i).click();
    await expect(p.locator(".studio img")).toHaveCount(1);
    const src = await p.locator(".split img").nth(i).getAttribute("src");
    await expect(p.locator(".studio img")).toHaveAttribute("src", src!);
  }
});
test("independent slots, same-tab persistence and explicit links", async ({
  page: p,
}) => {
  await p.goto("/");
  const a = p.locator("#compare select").first(),
    b = p.locator("#compare select").last();
  const x = await a.selectOption({ index: 1 }),
    y = await b.selectOption({ index: 2 });
  await p.getByRole("button", { name: "Clear Vehicle 1" }).click();
  await expect(b).toHaveValue(y[0]);
  await a.selectOption(x);
  await p.getByRole("button", { name: "Clear Vehicle 2" }).click();
  await expect(a).toHaveValue(x[0]);
  await b.selectOption(y);
  await p.getByRole("button", { name: "Clear All" }).click();
  await expect(a).toHaveValue("");
  await expect(b).toHaveValue("");
  await a.selectOption(x);
  await b.selectOption(y);
  await p.reload();
  await expect(a).toHaveValue(x[0]);
  await expect(b).toHaveValue(y[0]);
  await p.goto("/compare?ids=" + x + "," + y);
  await p.reload();
  await expect(p.locator(".mvHead > a")).toHaveCount(2);
});
test("five second autoplay, pause and data saving", async ({ page: p }) => {
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.goto("/");
  await p.getByLabel("Pause slideshow").click();
  await p.waitForTimeout(5100);
  await expect(p.locator("h1")).toContainText("Beyond");
  await p.getByLabel("Play slideshow").click();
  await expect(p.locator("h1")).toContainText("Born", { timeout: 5700 });
  await p.evaluate(() => localStorage.setItem("mv-low", "true"));
  await p.reload();
  await expect(p.locator(".scene")).toHaveCount(1);
  await expect(p.locator(".hero video")).toHaveCount(0);
});
test("active slide plays its own muted clip or uses the public poster", async ({
  page: p,
}) => {
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.goto("/");
  const clip = p.locator(".scene.current video");
  for (const [i, stem] of ["porsche-911", "rossi-yamaha-victory"].entries()) {
    await expect(p.locator(".count")).toContainText("0" + (i + 1) + "/ 02", {
      timeout: 7000,
    });
    if (homePreview[stem]) {
      await expect(clip).toHaveAttribute("src", homePreview[stem]);
      await expect
        .poll(() =>
          clip.evaluate(
            (v: HTMLVideoElement) =>
              v.muted &&
              v.playsInline &&
              !v.paused &&
              v.videoWidth > 0 &&
              v.currentTime > 0.1,
          ),
        )
        .toBe(true);
      if (i === 1) {
        await p
          .locator("#discover")
          .evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
        await expect
          .poll(() => clip.evaluate((v: HTMLVideoElement) => v.paused))
          .toBe(true);
      }
    } else {
      await expect(clip).toHaveCount(0);
      await expect(p.locator(".scene.current img")).toHaveCount(0);
    }
  }
});
test("featured Yamaha and brand navigation keep deliberate comparisons", async ({
  page: p,
}) => {
  await p.goto("/?source=test");
  const rail = p.locator(".ticket");
  const bike = rail.filter({ hasText: /YZR-M1 2015/i });
  await expect(bike).toHaveCount(1);
  await expect(rail.nth(1)).toHaveText(/YZR-M1 2015/i);
  await expect(rail.filter({ hasText: /Panigale V4/i })).toHaveCount(0);
  await bike.getByText("Explore").click();
  await expect(p).toHaveURL(/motorcycles\/yamaha-m1-2015$/);
  await expect.poll(() => p.evaluate(() => scrollY)).toBe(0);
  await p.goto("/?source=test");
  await bike.getByText("Compare +").click();
  await expect(p).toHaveURL(/#compare$/);
  const id = await p.locator("#compare select").first().inputValue();
  expect(id).toBeTruthy();
  async function home() {
    await p.locator("header .brandHome").click();
    await expect(p).toHaveURL("/");
    await expect(p.locator(".ticket").first()).toBeVisible();
    await p
      .locator(".scene.current img")
      .evaluateAll((imgs) =>
        Promise.all(imgs.map((i) => (i as HTMLImageElement).decode())),
      );
    await expect.poll(() => p.evaluate(() => scrollY)).toBe(0);
  }
  await home();
  await p.goBack();
  await expect(p).toHaveURL(/#compare$/);
  await p.goForward();
  await expect(p).toHaveURL("/");
  await expect.poll(() => p.evaluate(() => scrollY)).toBe(0);
  await expect(p.locator("#compare select").first()).toHaveValue(id);
  await p.getByText("Four-vehicle studio", { exact: false }).click();
  await expect(p).toHaveURL(/\/compare/);
  await home();
  await expect(p.locator("#compare select").first()).toHaveValue(id);
  await p.goto("/motorcycles/ducati-panigale-v4");
  await expect(p.locator("h1")).toContainText("Panigale V4");
  await home();
});

test("discovery and studio zoom reverses without resizing", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await expect(page.locator('main[data-low="false"]')).toBeVisible();
  for (const selector of [".split button", ".studioFrame"]) {
    const frame = page.locator(selector).first();
    await frame.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const size = () => frame.evaluate((el) => [el.clientWidth, el.clientHeight]);
    const before = await size();
    const scale = () => frame.locator("img").evaluate(
      (el) => new DOMMatrix(getComputedStyle(el).transform).a,
    );
    await frame.hover();
    await expect.poll(scale).toBeCloseTo(1.035, 3);
    expect(await size()).toEqual(before);
    await page.mouse.move(1, 1);
    await expect.poll(scale).toBeCloseTo(1, 3);
  }
});
