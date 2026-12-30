import { test, expect } from "@playwright/test";
import { preview } from "./preview";
import { publicPhotos } from "../src/features/showroom/media";

test("Studio selects the full catalogue with matching media and no generic models", async ({
  page,
  request,
}) => {
  test.setTimeout(150000);
  page.setDefaultTimeout(5000);
  const rows: { slug: string; kind: string; brand: string; name: string }[] =
    [];
  for (let i = 1; i <= 3; i++) {
    const { items } = await (
      await request.get("/api/v1/vehicles?size=48&page=" + i)
    ).json();
    rows.push(...items);
  }
  expect(rows).toHaveLength(105);
  await page.goto("/configurator");
  const manufacturer = page.getByRole("combobox", {
      name: "Manufacturer",
      exact: true,
    }),
    model = page.getByRole("combobox", { name: "Model", exact: true });
  let count = 0;
  for (const kind of ["car", "bike"]) {
    await page
      .locator(".roomTypes button")
      .nth(kind === "car" ? 0 : 1)
      .click();
    const category = rows.filter((x) => x.kind === kind);
    for (const brand of new Set(category.map((x) => x.brand))) {
      await manufacturer.selectOption(brand);
      const variants = category.filter((x) => x.brand === brand);
      await expect(model.locator("option")).toHaveCount(variants.length);
      for (const v of variants) {
        await model.selectOption(v.slug);
        await expect(page.locator(".mvRoom h1")).toContainText(v.name);
        await expect(page.locator(".roomLinks a").first()).toHaveAttribute(
          "href",
          (kind === "car" ? "/cars/" : "/motorcycles/") + v.slug,
        );
        const src =
          preview[v.slug]?.[0]?.src ??
          publicPhotos[v.slug]?.filter(
            (x) => !x.alt.includes("artist render"),
          )[0]?.src;
        const image = page.locator(".roomStage img");
        if (src) {
          await expect
            .poll(() =>
              image.evaluate(
                (img: HTMLImageElement, expected: string) =>
                  img.complete &&
                  img.naturalWidth > 0 &&
                  decodeURIComponent(img.src).includes(expected),
                src,
              ),
            )
            .toBeTruthy();
          count++;
        } else
          await expect(page.locator(".roomStage")).toContainText(
            "Photography unavailable",
          );
      }
    }
  }
  console.log("Loaded Studio images", count);
  await expect(page.locator(".roomStage canvas")).toHaveCount(0);
  expect(await (await request.get("/api/v1/workshop/assets")).json()).toEqual(
    {},
  );
});

test("Studio deep links, photographed colours, zoom, garage and responsive layout", async ({
  page: p,
}) => {
  p.setDefaultTimeout(5000);
  await p.goto("/motorcycles/yamaha-r15-v2");
  await p.getByRole("link", { name: "Open in Studio" }).click();
  await expect(p).toHaveURL(/configurator\/yamaha-r15-v2$/);
  await p
    .getByLabel("Photographed views")
    .selectOption({ label: "Blue / front" });
  await expect(p.locator(".roomStage img")).toHaveAttribute("alt", /2016/);
  await p.getByLabel("Zoom in").click();
  await p.getByLabel("Fullscreen", { exact: true }).click();
  await expect(p.locator(".roomDialog")).toBeVisible();
  await p.keyboard.press("Escape");
  await p.locator(".roomSave").click();
  await p.reload();
  await expect(p.locator(".roomStage output")).toHaveText("125%");
  await expect(p.locator(".roomStage img")).toHaveAttribute("alt", /2016/);
  await expect(p.locator(".roomGarage button")).toHaveCount(1);
  await p.getByText("Reset view", { exact: true }).click();
  await expect(p.locator(".roomStage output")).toHaveText("100%");
  for (const width of [320, 390, 768, 1440]) {
    await p.setViewportSize({ width, height: 870 });
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await p
    .getByRole("combobox", { name: "Model", exact: true })
    .selectOption("yamaha-r1m-2025");
  await expect(p).toHaveURL(/yamaha-r1m-2025$/);
  await p.reload();
  await expect(
    p.getByRole("combobox", { name: "Model", exact: true }),
  ).toHaveValue("yamaha-r1m-2025");
  await expect(p.getByLabel("Photographed views")).toHaveCount(0);
  await p.locator(".roomLinks a").last().click();
  await expect(p).toHaveURL(/compare\?ids=/);
});

test("photo previews keep vehicle modifications disabled and compare artwork independently", async ({
  page: p,
}) => {
  await p.goto("/configurator/yamaha-r1m-2025");
  await expect(p.locator(".roomKicker small")).toContainText(
    Object.keys(preview).length ? "Photo preview" : "Studio",
  );
  await expect(p.getByText("View in 3D", { exact: true })).toHaveCount(0);
  await expect(p.locator(".roomStage canvas")).toHaveCount(0);
  const art = () =>
    p
      .locator(".artPanel canvas")
      .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  const clean = await art();
  await p.getByText("Add stripe", { exact: true }).click();
  await expect.poll(art).not.toBe(clean);
  const stripe = await art();
  await p.getByText("Show previous artwork").click();
  await expect.poll(art).toBe(clean);
  await p.getByText("Show current artwork").click();
  await expect.poll(art).toBe(stripe);
  await p.getByText("Undo", { exact: true }).click();
  await expect.poll(art).toBe(clean);
  await p.getByText("Redo", { exact: true }).click();
  await expect.poll(art).toBe(stripe);
  await p.getByText("Reset to factory").click();
  await expect.poll(art).toBe(clean);
});
