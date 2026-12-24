import { preview } from "./preview";
import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
const names =
  "01-yamaha-landing-desktop 02-yamaha-landing-mobile 03-r15-generation-timeline 04-r15-v1 05-r15-v2 06-r15-v3 07-r15-v4 08-r15m 09-r15-special-editions 10-r1-collection 11-r1m-showroom 12-yamaha-motogp 13-valentino-rossi-hero 14-valentino-rossi-history 15-racing-photography 16-four-bike-comparison 17-four-car-comparison 18-mobile-comparison 19-generation-comparison 20-ownership-comparison".split(
    " ",
  );
async function shot(p: Page, n: number) {
  if (process.env.MV_BROWSER) return;
  await p.waitForTimeout(250);
  await p.screenshot({
    path: "../.cache/review/prompt-07/" + names[n - 1] + ".png",
  });
}
async function audit(p: Page) {
  const scan = await new AxeBuilder({ page: p }).analyze();
  expect
    .soft(scan.violations.map((v) => [v.id, v.nodes[0].target]))
    .toEqual([]);
}
const root = "/brands/yamaha",
  bikes = ["r15-v1", "r15-v2", "r15-v3", "r15-v4"];
test("archive navigation and photography", async ({ page: p }) => {
  test.setTimeout(120000);
  for (const [i, path] of [
    root,
    root,
    root + "/r15",
    ...bikes.concat("r15m").map((k) => "/motorcycles/yamaha-" + k),
    root + "/special-editions?family=R15",
    root + "/r1",
    "/motorcycles/yamaha-r1m-2015",
    "/motorsport/yamaha-motogp",
    "/motorsport/legends/valentino-rossi",
  ].entries()) {
    await p.setViewportSize({ width: i === 1 ? 375 : 1440, height: 920 });
    await p.goto(path);
    await expect(p.locator("main h1")).toBeVisible();
    if (i === 2 || i === 8 || i === 9)
      await p
        .locator(".mvStudio h2")
        .first()
        .evaluate((e) => e.scrollIntoView({ block: "center" }));
    await shot(p, i + 1);
    expect
      .soft(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        path,
      )
      .toBeTruthy();
    if (i === 0 || i === 12) await audit(p);
    if (i === 2) {
      await p.locator(".mvTools select").nth(1).selectOption("India");
      await expect(p.locator(".mvRelease")).toHaveCount(7);
    }
    if (i === 7) {
      await expect(p.locator(".vehicleArt img").first()).toHaveAttribute(
        "alt",
        preview["yamaha-r15m"]?.[0].alt ?? /70th Anniversary/,
      );
      await p.goto("/motorcycles/yamaha-r15s-v3");
      const reference = preview["yamaha-r15s-v3"]?.[0];
      if (reference)
        await expect(p.locator(".vehicleArt img").first()).toHaveAttribute(
          "alt",
          reference.alt,
        );
      else await expect(p.locator(".noPhoto").first()).toBeVisible();
    }
    if (i === 8) {
      await p.locator(".mvTools select").last().selectOption({ index: 1 });
      await expect(p.locator(".mvRelease")).toHaveCount(1);
      await p.goto(root + "/special-editions?edition=missing");
      await expect(p.getByText(/No matching releases/)).toBeVisible();
    }
  }
  await p
    .locator(".chronicle h3")
    .first()
    .evaluate((e) => e.scrollIntoView({ block: "center" }));
  await shot(p, 14);
  await p
    .locator(".chronicle img")
    .last()
    .evaluate((e) => e.scrollIntoView({ block: "center" }));
  await shot(p, 15);
});
test("comparison, history, export and private costs", async ({ page: p }) => {
  await p.setViewportSize({ width: 1440, height: 980 });
  const archive = (await (
    await p.request.get("/api/v1/heritage/yamaha?family=r15")
  ).json()) as { vehicle: { slug: string; id: string } }[];
  const ids = bikes.map(
    (k) => archive.find((x) => x.vehicle.slug === "yamaha-" + k)!.vehicle.id,
  );
  await p.goto("/compare?ids=" + ids.join(","));
  await expect(p.getByText("Download CSV")).toBeVisible();
  await expect(p.locator(".mvStudio")).toHaveAttribute("aria-busy", "false");
  await expect(p.locator(".mvGrid")).toContainText("13.5 kW");
  await expect(p.locator(".mvGrid")).toContainText("95.745");
  await expect(p.locator(".mvGrid")).toContainText(
    "Insufficient comparable evidence",
  );
  await p.getByRole("button", { name: "Metric", exact: true }).click();
  await expect(p.locator(".mvGrid")).toContainText("18.104 hp");
  await p.getByRole("button", { name: "US units", exact: true }).click();
  await shot(p, 16);
  await audit(p);
  await p.setViewportSize({ width: 390, height: 844 });
  await shot(p, 18);
  await p.getByText("Pair 2 + 3", { exact: true }).click();
  await expect(p.locator(".mvHead")).toHaveCount(3);
  await p.getByText("All columns", { exact: true }).click();
  await expect(p.locator(".mvHead")).toHaveCount(5);
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await p.setViewportSize({ width: 1440, height: 980 });
  await p.getByLabel("Find specification").fill("power");
  await shot(p, 19);
  await p.getByLabel("Find specification").fill("");
  await p.getByLabel("Move slot 2 left").press("Enter");
  await expect(p).toHaveURL(new RegExp(ids[1] + "," + ids[0]));
  await p.getByLabel("Remove slot 4").click();
  await expect(p.locator(".mvHead")).toHaveCount(4);
  await p.reload();
  await p.getByLabel("Remove slot 3").click();
  await expect(p.locator(".mvHead")).toHaveCount(3);
  await p.goBack();
  await expect(p.locator(".mvHead")).toHaveCount(4);
  await p.goto("/compare");
  await expect(p.locator(".mvHead")).toHaveCount(3);
  for (let i = 0; i < 2; i++) {
    const box = p.locator(".mvGrid details").nth(i);
    await box.locator("summary").click();
    for (const [k, v] of Object.entries({
      price: 100000,
      down: 0,
      apr: 12,
      months: 12,
      distance: 1000,
      usage: 20 + i,
      rate: 100,
      insurance: 6000,
      maintenance: 3000,
      other: 3000,
    }))
      await box.locator("input[name=" + k + "]").fill(String(v));
    await box.getByText("Calculate costs").click();
    await box.locator("summary").click();
  }
  await expect(
    p.getByText("Personal estimates", { exact: false }),
  ).toBeVisible();
  await p
    .getByText("Personal estimates", { exact: false })
    .evaluate((e) => e.scrollIntoView({ block: "center" }));
  await shot(p, 20);
  const pending = p.waitForEvent("download");
  await p.getByText("Download CSV").click();
  const file = await pending;
  const csv = await readFile(await file.path(), "utf8");
  expect(csv).not.toContain("annual_cost_INR");
  expect(csv).toContain("source");
  expect(file.suggestedFilename()).toContain(".csv");
  const cars = (await (
    await p.request.get("/api/v1/vehicles?kind=car&size=4")
  ).json()) as { items: { id: string }[] };
  await p.goto("/compare?ids=" + cars.items.map((c) => c.id).join(","));
  await expect(p.getByText("Download CSV")).toBeVisible();
  await shot(p, 17);
  await expect(p.locator(".mvStudio")).toHaveAttribute("aria-busy", "false");
  await p.locator(".mvHead button").first().click();
  await p.getByLabel("Search vehicles").fill("R15M");
  await p
    .getByLabel("Replace machine")
    .selectOption({ label: "Yamaha YZF-R15M · India" });
  await expect(p.locator(".mvHead").nth(1)).toContainText("R15M");
  await p.getByText("Clear all", { exact: true }).click();
  await expect(p.locator(".mvHead")).toHaveCount(0);
  await p.goto("/compare?ids=" + ids[0] + "," + ids[0]);
  await expect(p.locator(".mvStudio [role=alert]")).toBeVisible();
  await p.addInitScript(() => localStorage.setItem("mv-low", "true"));
  await p.goto(root + "/r15?generation=V4");
  await expect(p.locator(".mvRelease")).toHaveCount(1);
  await expect(p.locator(".mvStudio img")).toHaveCount(0);
});
