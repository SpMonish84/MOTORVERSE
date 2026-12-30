import { preview } from "./preview";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const car = "/cars/porsche-911-gt3-rs",
  bike = "/motorcycles/bmw-s-1000-rr";
async function shot(p: Page, name: string, sel?: string, full = false) {
  if (process.env.MV_BROWSER) return;
  if (sel)
    await p
      .locator(sel)
      .first()
      .evaluate((el) =>
        el.scrollIntoView({ block: "start", behavior: "instant" }),
      );
  if (full)
    await p.evaluate(async () => {
      await Promise.all(
        Array.from(document.querySelectorAll<HTMLImageElement>("img"))
          .filter((x) => !x.closest("dialog"))
          .map((x) => {
            x.loading = "eager";
            return x.decode().catch(() => {});
          }),
      );
    });
  await p.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images]
        .filter(
          (x) =>
            x.getBoundingClientRect().height > 0 &&
            x.getBoundingClientRect().bottom > 0 &&
            x.getBoundingClientRect().top < innerHeight,
        )
        .map((x) => x.decode().catch(() => {})),
    );
  });
  await p.screenshot({
    path: "../.cache/review/prompt-06/" + name + ".png",
    fullPage: full,
  });
}
for (const [path, desktop, mobile, full] of [
  [
    car,
    "04-porsche-hero-desktop",
    "05-porsche-hero-mobile",
    "20-full-page-car",
  ],
  [
    bike,
    "06-bmw-motorcycle-hero-desktop",
    "07-bmw-motorcycle-hero-mobile",
    "21-full-page-motorcycle",
  ],
]) {
  test(desktop, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    expect((await page.goto(path))?.status()).toBe(200);
    if (path === car)
      await expect(page.locator("#similar")).toContainText(
        "No matching alternatives",
      );
    else await expect(page.locator("#similar .machine").first()).toBeVisible();
    for (const width of [1920, 1366, 1024, 768, 430, 375, 320, 390, 1440]) {
      await page.setViewportSize({ width, height: width < 500 ? 844 : 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      if (width === 390) {
        await shot(page, mobile);
        await shot(page, "17-mobile-action-bar", "#engineering");
        await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      }
    }
    await shot(page, desktop);
    await shot(page, full, undefined, true);
    const scan = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect
      .soft(scan.violations.map((v) => [v.id, v.nodes[0].target]))
      .toEqual([]);
    const zoom = page.getByRole("button", { name: "Open gallery" });
    await zoom.focus();
    await zoom.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    if (path === car) await shot(page, "09-interactive-gallery");
    await page.keyboard.press("Escape");
    await expect(zoom).toBeFocused();
    await page.getByRole("button", { name: "Inspect Wheelbase" }).click();
    await expect(
      page.locator(".part").filter({ hasText: "axle centres" }),
    ).toBeVisible();
    if (path === car) {
      await shot(page, "08-performance-overview", "#performance");
      await shot(page, "10-engineering-section", "#engineering");
      await page.getByLabel("Reference sheet").selectOption("1");
      await expect(page.locator("#lab")).toContainText("266.21");
      await shot(page, "11-performance-lab", "#lab");
      await page.getByLabel("Parking length").fill("5000");
      await page.getByLabel("Parking width").fill("2400");
      await expect(page.locator("#fit")).toContainText("428.0 mm");
      await shot(page, "14-car-dimensions", "#fit");
    } else {
      await page.getByLabel("Inseam").fill("820");
      await expect(page.locator("#fit")).toContainText("-12.0 mm");
      await shot(page, "13-rider-fit-assistant", "#fit");
    }
    await page.locator("#lab").getByText("Use imperial").click();
    await page.getByLabel("Search specifications").fill("Torque");
    await expect(
      page.locator("#specifications dd").filter({ has: page.locator("a") }),
    ).toContainText("lb-ft");
    await expect(page.locator("#specifications dd a")).toHaveAttribute(
      "href",
      /^https:/,
    );
    if (path === car) {
      await shot(page, "15-technical-specifications", "#specifications");
    } else {
      await shot(page, "16-similar-vehicles", "#similar");
    }
    await page.locator(".actions .save").click();
    await expect(page.locator(".actions .save")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.locator(".actions").getByText("Compare").click();
    await expect(page.locator(".tray")).toBeVisible();
    if (path === bike) {
      await page.locator("#similar .machine a").first().click();
      await expect(page).not.toHaveURL(new RegExp(path + "$"));
    }
    await expect(page.locator("main .shelf")).toBeVisible();
    expect(errors).toEqual([]);
  });
}
test("ownership and recovery", async ({ page }) => {
  await page.route("**/similar", (route) =>
    route.fulfill({ status: 503, body: "{}" }),
  );
  await page.goto(bike);
  await expect(page.locator("#similar [role=alert]")).toBeVisible();
  await shot(page, "19-error-state", "#similar");
  await page.unroute("**/similar");
  await page.locator("#similar button").first().click();
  await expect(page.locator("#similar .machine").first()).toBeVisible();
  for (const [k, v] of Object.entries({
    price: 100000,
    down: 0,
    apr: 12,
    months: 12,
    distance: 1000,
    usage: 20,
    rate: 100,
    insurance: 6000,
    maintenance: 3000,
    other: 3000,
  }))
    await page.locator("input[name=" + k + "]").fill(String(v));
  await page.getByText("Calculate costs").click();
  await expect(page.locator(".mvResults")).toContainText("8,884.88");
  await shot(page, "12-ownership-calculator", ".mvResults");
  await shot(page, "22-ownership-inputs", "#ownership");
  await page.getByText("Reset", { exact: true }).click();
  await expect(page.locator(".mvResults")).toHaveCount(0);
});
test("visibility, history and low data", async ({ page }) => {
  for (const path of [
    "/cars/unknown",
    "/cars/bmw-s-1000-rr",
    "/motorcycles/porsche-911-gt3-rs",
  ])
    expect((await page.goto(path))?.status()).toBe(404);
  await page.goto("/cars/lotus-evija");
  if (preview["lotus-evija"])
    await expect(page.locator(".vehicleArt img").first()).toHaveAttribute(
      "alt",
      preview["lotus-evija"][0].alt,
    );
  await expect(page.locator(".overview")).toContainText("Over 2,000 PS");
  await shot(page, "18-missing-data-state");
  await page.locator(".dataSwitch").click();
  await page.goto("/motorcycles?brand=bmw");
  await page.locator(".machine a").first().click();
  await expect(page.locator(".lite .detailHead")).toBeVisible();
  await page.reload();
  await expect(page.locator(".lite .detailHead")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/motorcycles\?brand=bmw/);
  await page.goForward();
  await expect(page.locator(".detailHead")).toBeVisible();
});
test("review existing routes", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [url, name] of [
    ["/", "01-homepage-desktop"],
    ["/cars", "02-cars-catalogue-desktop"],
    ["/motorcycles", "03-motorcycles-catalogue-desktop"],
  ]) {
    await page.goto(url);
    if (url !== "/")
      await expect(page.locator(".machine").first()).toBeVisible();
    await shot(page, name);
  }
});

test("colour swatches and multi-word paint names stay intact", async ({
  page,
}) => {
  for (const path of [car, bike, "/configurator/gt", "/configurator/r-sport"]) {
    await page.goto(path);
    const studio = path.startsWith("/configurator");
    const options = page.locator(
      studio ? ".picks.paint button" : ".finishChoices label",
    );
    await expect(options.first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 850 });
      const issues = await options.evaluateAll((elements) =>
        elements
          .filter((el) => {
            const dot = el.querySelector("i, span")!.getBoundingClientRect();
            if (
              dot.width !== 26 ||
              dot.height !== 26 ||
              el.scrollWidth > el.clientWidth + 1
            )
              return true;
            const text = Array.from(el.childNodes).find(
              (node) =>
                node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
            )!;
            return Array.from(text.textContent!.matchAll(/\S+/g)).some(
              (match) => {
                const range = document.createRange();
                range.setStart(text, match.index);
                range.setEnd(text, match.index + match[0].length);
                return range.getClientRects().length !== 1;
              },
            );
          })
          .map((el) => el.textContent),
      );
      expect(issues, path + " at " + width).toEqual([]);
    }
    await options.nth(1).click();
    if (studio)
      await expect(options.nth(1)).toHaveAttribute("aria-pressed", "true");
    else await expect(options.nth(1).locator("input")).toBeChecked();
  }
});
