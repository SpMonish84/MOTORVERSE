import { test, expect, type Page } from "@playwright/test";

test("home reload ignores previous scroll and preserves intentional destinations", async ({
  page: p,
}) => {
  await p.goto("/");
  for (const saved of [false, true]) {
    if (saved) {
      const response = await p.request.get("/api/v1/vehicles/featured");
      const machines = await response.json();
      await p.evaluate(
        (id: string) =>
          localStorage.setItem("mv-selected", JSON.stringify([id])),
        machines.items[0].id,
      );
    }
    await p.locator("#compare").scrollIntoViewIfNeeded();
    for (let i = 0; i < 2; i++) {
      await p.reload();
      await expect(p.locator(".ticket").first()).toBeVisible();
      await expect(p).toHaveURL(/\/$/);
      await expect.poll(() => p.evaluate(() => scrollY)).toBe(0);
    }
  }
  await p.getByText("Compare +", { exact: true }).first().click();
  await expect(p).toHaveURL(/#compare$/);
  await p.reload();
  await expect(p.locator("#compare")).toBeInViewport();
  await p.goto("/cars?sort=-power");
  await p.reload();
  await expect(p).toHaveURL(/\/cars\?sort=-power$/);
});
test("new password boundaries and character classes", async ({ page: p }) => {
  await p.goto("/register");
  const field = p.locator("#password");
  for (const password of [
    "Ab1!xyz",
    "Ab1!abcdefghijkl",
    "ab1!abcd",
    "AB1!ABCD",
    "Abc!abcd",
    "Ab12abcd",
    "Ab12 abc",
  ]) {
    await field.fill(password);
    await expect(field).toHaveValue(password);
    await expect(
      p.locator(".passwordRules [data-met=false]").first(),
    ).toBeVisible();
    expect(
      await field.evaluate((x) => (x as HTMLInputElement).checkValidity()),
    ).toBe(false);
  }
  for (const password of ["Ab1!abcd", "Ab1!abcdefghijk"]) {
    await field.fill(password);
    await expect(p.locator(".passwordRules [data-met=true]")).toHaveCount(5);
    expect(
      await field.evaluate((x) => (x as HTMLInputElement).checkValidity()),
    ).toBe(true);
  }
  await p.getByLabel("Show password").click();
  await expect(field).toHaveAttribute("type", "text");
});
async function anchored(p: Page, slug: string) {
  await expect(p).toHaveURL(new RegExp(slug + "$"));
  await expect(p.locator("dialog[open]")).toHaveCount(0);
  await expect(p.locator(".headline h1")).toBeInViewport();
  await expect.poll(() => p.evaluate(() => scrollY)).toBe(0);
}
test("search opens the exact showroom at the top", async ({ page: p }) => {
  for (const [q, slug] of [
    ["911 GT3 RS", "cars/porsche-911-gt3-rs"],
    ["Panigale V4", "motorcycles/ducati-panigale-v4"],
    ["Continental GT", "cars/bentley-continental-gt"],
  ]) {
    await p.goto("/");
    await p.getByLabel("Search", { exact: true }).click();
    const field = p.getByLabel("Filter machines");
    await field.fill(q);
    await expect(p.locator("dialog .result").first()).toBeVisible();
    if (q.startsWith("911")) await field.press("Enter");
    else await p.locator("dialog .result button").first().click();
    await anchored(p, slug);
  }
  await p.reload();
  await anchored(p, "cars/bentley-continental-gt");
});
test("touch suggestion for an archive variant", async ({
  browser,
  baseURL,
}) => {
  const p = await browser.newPage({
    baseURL,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  try {
    await p.goto("/motorcycles");
    await p.getByLabel("Search vehicles").fill("R15");
    const option = p.locator("#option0");
    await expect(option).toBeVisible();
    const result = await option.textContent();
    await option.tap();
    await expect(p).toHaveURL(/motorcycles\/yamaha-.*$/);
    await expect(p.locator(".headline h1")).toContainText(
      result!.replace(/^Yamaha /i, ""),
    );
    await anchored(p, new URL(p.url()).pathname.slice(1));
  } finally {
    await p.close();
  }
});
test("model words remain intact at four viewport sizes", async ({
  page: p,
}) => {
  for (const slug of [
    "cars/bentley-continental-gt",
    "motorcycles/bmw-s-1000-rr",
    "motorcycles/ducati-panigale-v4",
    "motorcycles/yamaha-r15-v4",
  ]) {
    await p.goto("/" + slug);
    await p.locator(".headline h1").waitFor();
    await p.evaluate(() => document.fonts.ready);
    for (const width of [320, 390, 768, 1440]) {
      await p.setViewportSize({ width, height: 844 });
      expect(
        await p.locator(".headline h1").evaluate((h) => {
          const walker = document.createTreeWalker(h, NodeFilter.SHOW_TEXT),
            range = document.createRange();
          let text = walker.nextNode();
          while (text) {
            for (const m of text.textContent!.matchAll(/\S+/g)) {
              range.setStart(text, m.index!);
              range.setEnd(text, m.index! + m[0].length);
              if (range.getClientRects().length !== 1) return false;
            }
            text = walker.nextNode();
          }
          return (
            h.scrollWidth <= h.clientWidth + 1 &&
            document.documentElement.scrollWidth <= innerWidth
          );
        }),
        slug + " " + width,
      ).toBeTruthy();
    }
  }
});

test("vehicle actions keep labels intact and section anchors clear", async ({
  page,
}) => {
  for (const path of [
    "/cars/porsche-911-gt3-rs",
    "/motorcycles/ducati-panigale-v4",
  ]) {
    await page.goto(path);
    const actions = page.locator(".vehicle .actions");
    await expect(actions).toBeVisible();
    for (const width of [320, 390, 768, 1024, 1366, 1440, 1920]) {
      await page.setViewportSize({ width, height: 844 });
      expect(
        await actions.evaluate((el) => {
          const controls = Array.from(el.querySelectorAll("a,button"));
          return controls
            .filter((c) => {
              const box = c.getBoundingClientRect();
              return (
                box.left < 0 ||
                box.right > innerWidth ||
                box.height < 44 ||
                c.scrollWidth > c.clientWidth + 1 ||
                box.height > 50
              );
            })
            .map((c) => c.textContent);
        }),
      ).toEqual([]);
    }
    await page.setViewportSize({ width: 320, height: 844 });
    await actions.getByText("Specs", { exact: true }).click();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document
              .querySelector("#specifications h2")!
              .getBoundingClientRect().top -
            document.querySelector(".vehicle .actions")!.getBoundingClientRect()
              .bottom,
        ),
      )
      .toBeGreaterThanOrEqual(0);
  }
});

test("finder punctuation and keyboard recovery from missing routes", async ({
  page,
}) => {
  await page.goto("/discover");
  await expect(page.locator("main h1")).toHaveText("Which machines?");
  const res = await page.goto("/missing-motorverse");
  expect(res?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "Page not found." }),
  ).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Home", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/$/);
});
