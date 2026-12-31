import { test, expect } from "@playwright/test";
import { registerPilot } from "./pilotFixture";
test.use({ launchOptions: { args: ["--enable-unsafe-swiftshader"] } });
test("private pilots render, restore factory materials and round-trip Garage builds", async ({
  page: p,
}) => {
  test.skip(process.env.MOTORVERSE_STUDIO_PILOTS !== "1");
  test.setTimeout(240000);
  await registerPilot(p);
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const canvas = p.locator(".roomStage canvas");
  const field = (name: string) =>
    p.getByRole("combobox", { name, exact: true });
  const button = (name: string) => p.getByText(name, { exact: true });
  const shot = async () => {
    await canvas.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await p.waitForTimeout(450);
    return canvas.screenshot({
      style: ".roomTools {visibility:hidden!important}",
    });
  };
  for (const slug of [
    "bugatti-chiron",
    "lamborghini-revuelto",
    "motorverse-sport-motorcycle",
    "bmw-s1000rr-local-pilot",
  ]) {
    await test.step(slug, async () => {
      await p.setViewportSize({ width: 1280, height: 850 });
      const path = "/configurator/" + slug;
      const response = p.waitForResponse((r) =>
        r.url().endsWith(slug + ".glb"),
      );
      await p.goto(path);
      if (slug === "bugatti-chiron" || slug === "lamborghini-revuelto")
        await button("View local 3D pilot").click();
      else
        await expect(p.locator(".roomMain h1")).toContainText(
          /prototype|concept/,
        );
      expect((await response).ok()).toBeTruthy();
      await p.waitForTimeout(1500);
      const original = await shot();
      let prior = original;
      for (const [key, value] of [
        ["Primary paint", "blue"],
        ["Front rim", "gold"],
        ["Rear rim", "scarlet"],
      ]) {
        await field(key).selectOption(value);
        const frame = await shot();
        expect(frame.equals(prior), key).toBe(false);
        prior = frame;
      }
      await button("Add stripe").click();
      const stripe = await shot();
      expect(stripe.equals(prior)).toBe(false);
      for (const [key, value] of [
        ["y", "42"],
        ["scale", "145"],
        ["rotation", "25"],
      ]) {
        await p.getByRole("slider", { name: key, exact: true }).fill(value);
      }
      expect((await shot()).equals(stripe)).toBe(false);
      await button("Before / Factory").click();
      const restored = await shot();
      // Ignore subpixel antialiasing differences after the page scrolls.
      const error = await p.evaluate(
        async (images) => {
          const [a, b] = await Promise.all(
            images.map(async (png) => {
              const image = new Image();
              image.src = "data:image/png;base64," + png;
              await image.decode();
              const c = document.createElement("canvas");
              c.width = image.width;
              c.height = image.height;
              const ctx = c.getContext("2d")!;
              ctx.drawImage(image, 0, 0);
              return ctx.getImageData(0, 0, c.width, c.height).data;
            }),
          );
          return (
            a.reduce((sum, x, i) => sum + Math.abs(x - b[i]), 0) / a.length
          );
        },
        [original.toString("base64"), restored.toString("base64")],
      );
      expect(error, "factory pixel error").toBeLessThan(0.25);
      await button("After / Custom").click();
      for (const select of await p.locator(".workshop select").all()) {
        if ((await select.inputValue()) === "")
          await select.selectOption({ index: 1 });
      }
      await field("Camera").selectOption("Profile");
      await shot();
      const name = p.getByLabel("Custom build name");
      await name.fill(slug);
      await button("Save custom build").click();
      await expect(p).toHaveURL(/\?build=/);
      await p.setViewportSize({ width: 390, height: 844 });
      await p.goto("/account/garage");
      await p
        .locator(".customList a")
        .filter({ hasText: slug })
        .first()
        .click();
      await expect(p).toHaveURL(new RegExp(path + "\\?build="));
      await expect(field("Front rim")).toHaveValue("gold");
      await expect(field("Rear rim")).toHaveValue("scarlet");
      await expect(
        p.getByRole("slider", { name: "rotation", exact: true }),
      ).toHaveValue("25");
      await p.waitForTimeout(1500);
      const mobile = await shot();
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(390);
      await button("Reset to factory").click();
      await expect(field("Primary paint")).toHaveValue("");
      expect((await shot()).equals(mobile)).toBe(false);
      await name.fill(slug + " edited");
      await button("Update build").click();
      const builds = p
        .locator(".customList a")
        .filter({ hasText: slug + " edited" });
      await expect(builds).toHaveCount(1);
      await button("Duplicate build").click();
      await expect(builds).toHaveCount(2);
      p.once("dialog", (d) => d.accept());
      await button("Delete build").click();
      await expect(builds).toHaveCount(1);
      expect(errors).toEqual([]);
    });
  }
});
