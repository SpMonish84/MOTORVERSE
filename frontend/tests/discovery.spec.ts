import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const folder = "../.cache/review/prompt-05/";
async function shot(p: Page, name: string) {
  await p.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(document.images)
        .filter((x) => x.getBoundingClientRect().top < innerHeight)
        .map((x) => x.decode().catch(() => {})),
    );
  });
  await p.screenshot({ path: folder + name + ".png" });
}
for (const route of ["cars", "motorcycles"]) {
  test(route + " navigation and responsive inventory", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.goto("/");
    await page.locator("header nav a[href='/" + route + "']").click();
    await expect(page.locator(".machine")).toHaveCount(12);
    for (const width of [1440, 1366, 1920, 1024, 768, 430, 390, 375, 320]) {
      await page.setViewportSize({ width, height: width < 500 ? 844 : 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      if (width === 390 || width === 1440)
        await shot(page, route + "-" + width);
    }
    await page.getByRole("button", { name: "Filters", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await shot(page, "drawer-" + route);
    await page.keyboard.press("Escape");
    await expect(page.locator(".filterOpen")).toBeFocused();
    const scan = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(scan.violations.map((x) => [x.id, x.nodes[0].target])).toEqual([]);
    expect(errors).toEqual([]);
  });
}
test("filter, refresh, history, list, sorting, pagination, search", async ({
  page,
}) => {
  await page.goto("/cars");
  await page.locator(".filterOpen").click();
  await page
    .getByRole("combobox", { name: "Manufacturer", exact: true })
    .selectOption("porsche");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.locator(".machine")).toHaveCount(3);
  await page.reload();
  await expect(page.locator(".machine")).toHaveCount(3);
  await page.getByText("Clear all", { exact: true }).click();
  await expect(page.locator(".machine")).toHaveCount(12);
  await page.goBack();
  await expect(page.locator(".machine")).toHaveCount(3);
  await page.goForward();
  await expect(page.locator(".machine")).toHaveCount(12);
  await page.getByLabel("Sort machines").selectOption("-power");
  await expect(page.locator(".machine").first()).toContainText("Revuelto");
  await shot(page, "grid");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.locator(".machine")).toHaveCount(8);
  await page.getByLabel("List view").click();
  await page.reload();
  await expect(page.locator(".rows")).toBeVisible();
  await page.locator(".toolbar").scrollIntoViewIfNeeded();
  await shot(page, "list");
  const search = page.getByRole("combobox", { name: "Search vehicles" });
  await search.fill("911 gt3");
  await expect(page.locator("#option0")).toContainText("Porsche");
  await search.press("ArrowDown");
  await search.press("Enter");
  await expect(page).toHaveURL(/cars\/porsche-911-gt3-rs$/);
  await expect(page.locator("#specifications h2")).toBeVisible();
  await page.goto("/cars?q=911%20gt3");
  await expect(page.locator(".machine")).toHaveCount(1);
  await shot(page, "search");
  await page.getByLabel("Search vehicles").fill("nosuchmachine");
  await page.getByLabel("Search vehicles").press("Enter");
  await expect(page.getByText("No machines here")).toBeVisible();
  await shot(page, "empty");
  await page.getByText("Reset filters").click();
  await expect(page.locator(".machine")).toHaveCount(12);
});
test("garage, details, history, low data and tray", async ({ page }) => {
  await page.goto("/cars");
  const cards = page.locator(".machine");
  await cards.first().getByLabel("Save to garage").click();
  await page.getByLabel("Garage", { exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("911 GT3");
  await shot(page, "garage");
  await page.keyboard.press("Escape");
  await cards.first().getByText("Compare", { exact: true }).click();
  await cards.nth(1).getByText("Compare", { exact: true }).click();
  await expect(page.getByText("Compare 2/2")).toBeEnabled();
  await shot(page, "tray");
  await page.getByText("Compare 2/2").click();
  await expect(page.getByRole("dialog")).toContainText("386");
  await page.keyboard.press("Escape");
  await page.locator(".tray").getByText("Clear", { exact: true }).click();
  await cards.first().getByRole("link").click();
  await expect(page.locator(".detailHead")).toContainText("386");
  await page.locator("header nav").getByText("Motorcycles").click();
  await expect(page.locator(".showroom.bike")).toBeVisible();
  await expect(page.locator(".machine")).toHaveCount(12);
  await expect(page.locator("main .shelf")).toContainText("911 GT3");
  await page.getByText("Clear history").click();
  await expect(page.locator("main .shelf")).toHaveCount(0);
  await page.locator(".dataSwitch").click();
  await expect(page.locator(".lite")).toBeVisible();
  const mobile = await page.context().newPage();
  await mobile.setViewportSize({ width: 390, height: 844 });
  const heroRequests: string[] = [];
  mobile.on("request", (request) => {
    if (decodeURIComponent(request.url()).includes("/images/hero/"))
      heroRequests.push(request.url());
  });
  await mobile.goto("/motorcycles");
  await expect(mobile.locator(".lite")).toBeVisible();
  await expect(mobile.locator(".machine")).toHaveCount(12);
  await expect(mobile.locator(".showroom img")).toHaveCount(0);
  expect(heroRequests).toEqual([]);
  await mobile.close();
  await page.goto("/");
  await page.getByLabel("Garage", { exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("911 GT3");
});
test("finder and restart", async ({ page }) => {
  await page.goto("/discover");
  await page.getByText("Car", { exact: true }).click();
  await shot(page, "finder");
  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("Show matches").click();
  await expect(page.locator(".machine").first()).toContainText("sports");
  await shot(page, "matches");
  await page.getByText("Restart").click();
  await expect(page.getByText("Explore both")).toBeVisible();
});
test("invalid links and retry", async ({ page }) => {
  await page.goto("/motorcycles?size=999");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Invalid",
  );
  await page.route(
    "**/api/v1/vehicles?**",
    (route) => route.fulfill({ status: 503 }),
    { times: 1 },
  );
  await page.getByText("Reset filters").click();
  await expect(page.locator(".notice")).toContainText("unavailable");
  await page.getByText("Try again", { exact: true }).click();
  await expect(page.locator(".machine")).toHaveCount(12);
});
