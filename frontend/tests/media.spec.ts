import { test, expect } from "@playwright/test";
import { preview } from "./preview";
const local = Object.keys(preview).length > 0;
for (const width of [1440, 390])
  test("vehicle media " + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    p.on("response", (r) => {
      if (r.request().resourceType() === "image" && r.status() >= 400)
        errors.push(r.url());
    });
    const archive: { vehicle: { slug: string; id: string } }[] = await (
      await p.request.get("/api/v1/heritage/yamaha?family=r15")
    ).json();
    const ids = [1, 2, 3, 4].map(
      (n) =>
        archive.find((a) => a.vehicle.slug === "yamaha-r15-v" + n)!.vehicle.id,
    );
    for (const path of [
      "/cars",
      "/motorcycles",
      "/brands/yamaha/r15",
      "/brands/yamaha/r1",
      "/motorsport/yamaha-motogp",
      "/motorsport/legends/valentino-rossi",
      "/cars/porsche-911-gt3-rs",
      "/motorcycles/ducati-panigale-v4",
      "/motorcycles/honda-cbr1000rr-r-fireblade",
      "/compare?ids=" + ids.join(","),
      "/book/porsche-911-gt3-rs",
    ]) {
      expect((await p.goto(path))?.status(), path).toBe(200);
      await p.waitForTimeout(400);
      const images = p.locator(".vehiclePhoto img,.suppliedPhoto .zoom img");
      if (!local)
        await expect(p.locator('img[src*="vehicle-preview"]')).toHaveCount(0);
      const detail = preview[path.split("/").pop() ?? ""]?.[0];
      if (detail)
        await expect(
          p.locator(".suppliedPhoto img,.vehiclePhoto-booking img").first(),
        ).toHaveAttribute("alt", detail.alt);
      if (path === "/brands/yamaha/r15" && preview["yamaha-r15-v4"]) {
        await p.goto(path + "?generation=V4");
        await expect(
          p.locator(".vehiclePhoto-collection img").first(),
        ).toHaveAttribute("alt", preview["yamaha-r15-v4"][0].alt);
      }
      if (path.startsWith("/compare"))
        await expect
          .soft(p.locator(".vehiclePhoto-comparison img"))
          .toHaveCount(4);
      if (await images.count()) {
        const first = images.first();
        await first.scrollIntoViewIfNeeded();
        await expect
          .poll(() =>
            first.evaluate((e) => (e as HTMLImageElement).naturalWidth),
          )
          .toBeGreaterThan(0);
        const supplied = (await first.getAttribute("src"))?.includes(
          "vehicle-preview",
        );
        await expect(first).toHaveCSS(
          "object-fit",
          supplied ? "contain" : "scale-down",
        );
      }
      expect
        .soft(
          await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
          path,
        )
        .toBeLessThanOrEqual(1);
      if (path === "/cars") {
        await p.getByLabel("Search vehicles").fill("Porsche");
        await expect(p.locator("#suggestions img").first()).toBeVisible();
      }
    }
    expect(errors).toEqual([]);
  });
