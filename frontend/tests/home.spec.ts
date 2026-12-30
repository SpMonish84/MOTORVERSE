import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const path = "../.cache/review/";
test("responsive catalogue, navigation and accessibility", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Beyond the ordinary." }),
  ).toBeVisible();
  await expect(page.locator("#compare select").first()).toHaveValue("");
  await expect(page.getByLabel("Play slideshow")).toBeVisible();
  for (const width of [320, 375, 390, 430, 768, 1024, 1366, 1440, 1920]) {
    await page.setViewportSize({
      width,
      height:
        width < 500 ? 844 : width === 768 ? 1024 : width === 1366 ? 768 : 900,
    });
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    expect(
      await page
        .locator("h1")
        .evaluate((h) => h.scrollWidth <= h.clientWidth + 6),
    ).toBe(true);
    await page.screenshot({ path: path + width + ".png" });
    if (width === 390) {
      await page.getByLabel("Open menu").click();
      await page.screenshot({ path: path + "menu.png" });
      await page.getByRole("dialog").getByText("Motorcycles").click();
      await expect(page.getByRole("dialog")).toContainText("Panigale");
      await page.keyboard.press("Escape");
      await expect(page.getByLabel("Open menu")).toBeFocused();
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [i, el] of (
    await page.locator("main>section,footer").all()
  ).entries()) {
    await el.scrollIntoViewIfNeeded();
    await el.evaluate(async (e) => {
      await Promise.all(
        [...e.querySelectorAll("img")].map((im) => im.decode()),
      );
    });
    await el.screenshot({ path: path + "section" + i + ".png" });
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path + "full.png", fullPage: true });
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  console.log(
    violations.map((v) => [v.id, v.nodes.map((n) => n.target.join(" "))]),
  );
  expect(errors).toEqual([]);
  expect(violations.map((v) => v.id)).toEqual([]);
});
test("slide controls, dialog, save and real comparison", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Next slide").click();
  await expect(page.locator("h1")).toContainText("Born to");
  await page.keyboard.press("ArrowLeft");
  await page
    .getByRole("button", { name: "Explore Cars", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill("911 GT3");
  await dialog.getByLabel("Save to garage").click();
  await dialog.getByText("Porsche 911 GT3 RS").click();
  await expect(page).toHaveURL(/cars\/porsche-911-gt3-rs$/);
  await page.goto("/");
  await page.getByText("Compare +", { exact: true }).first().click();
  await expect(page.locator("#compare select").last()).toHaveValue("");
  await page.getByLabel("Vehicle 2 type").selectOption("bike");
  await page
    .locator("#compare select")
    .last()
    .selectOption({ label: "BMW S 1000 RR" });
  await expect(page.locator("table")).toContainText("154 kW");
  await page.reload();
  await page.getByLabel("Garage", { exact: true }).click();
  await expect(dialog).toContainText("911 GT3");
  await dialog.getByLabel("Remove from garage").click();
  await expect(dialog).toContainText("Choose the bookmark");
});
test("loading, API failure, retry and empty state", async ({ page }) => {
  let release!: () => void;
  const waiting = new Promise<void>((resolve) => {
    release = resolve;
  });
  let fail = true;
  await page.route("**/api/v1/vehicles**", async (r) => {
    await waiting;
    if (fail) return r.fulfill({ status: 503 });
    return r.fulfill({ json: { total: 0, items: [] } });
  });
  await page.goto("/");
  await expect(page.locator("#featured")).toContainText("Loading machines");
  release();
  await expect(page.locator("#featured")).toContainText(
    "Catalogue unavailable",
  );
  fail = false;
  await page.locator("#featured").getByText("Try again").click();
  await expect(page.locator("#featured")).toContainText(
    "No machines published yet",
  );
});

test("pause and swipe controls", async ({ browser }) => {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: "no-preference",
  });
  await page.goto(process.env.TEST_URL || "http://127.0.0.1:3100");
  await page.getByLabel("Pause slideshow").tap();
  await expect(page.getByLabel("Play slideshow")).toBeVisible();
  const cdp =
    browser.browserType().name() === "chromium"
      ? await page.context().newCDPSession(page)
      : null;
  for (const [type, x] of [
    ["touchStart", 320],
    ["touchMove", 215],
    ["touchMove", 155],
    ["touchMove", 90],
    ["touchEnd", 60],
  ] as const) {
    await page.waitForTimeout(85); // Model finger travel, avoiding a synthetic zero-duration fling.
    if (cdp)
      await cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y: 530 }],
      });
    else
      await page.locator(".heroCopy").evaluate(
        (el, { type, x }) => {
          // CDP is Chromium-only. Dispatch the same gesture to the React touch handlers.
          const point = { clientX: x, clientY: 530 };
          el.dispatchEvent(
            Object.assign(
              new Event(type.toLowerCase(), {
                bubbles: true,
                cancelable: true,
              }),
              {
                touches: type === "touchEnd" ? [] : [point],
                changedTouches: [point],
              },
            ),
          );
        },
        { type, x },
      );
  }
  await expect(page.locator("h1")).toContainText("Born to");
  await page.locator(".heroCopy").evaluate(async (element) => {
    await Promise.all(
      element.getAnimations().map((animation) => animation.finished),
    );
  });
  await page.locator(".studio").getByText("Superbike").tap();
  await expect(page.locator(".studio img")).toHaveCount(1);
  await expect(page.locator(".studio img")).toHaveAttribute(
    "src",
    (await page.locator(".split img").last().getAttribute("src"))!,
  );
  await page.close();
});

test.describe("touch previews", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("studio and race controls", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#compare select").first()).toHaveValue("");
    await page.locator(".studio").scrollIntoViewIfNeeded();
    await page.locator(".studio").getByText("Superbike").tap();
    await expect(page.locator(".studio img")).toHaveCount(1);
    await expect(page.locator(".studio img")).toHaveAttribute(
      "src",
      (await page.locator(".split img").last().getAttribute("src"))!,
    );
    await page.locator(".racing").getByText("MotoGP").tap();
    await page.getByText("View machines").tap();
    await expect(page.getByRole("dialog")).toContainText("Desmosedici");
    await page.close();
  });
});
