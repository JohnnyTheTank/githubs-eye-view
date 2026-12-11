import { expect, openSite, test } from "./fixtures";

// 375 × 812, with touch: what the phone rules in web/style.css (max-width: 700px) answer to.
test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

const ALL = "/#view=1/20/10&layers=all";

test("the Layers button sits in the bottom corner and opens the panel", async ({ page }) => {
  await openSite(page, ALL);
  const panel = page.locator("#panel");
  const button = page.locator("#expand");
  await expect(panel).toHaveClass(/hidden/);
  await expect(button).toBeVisible();

  const viewport = page.viewportSize()!;
  const box = (await button.boundingBox())!;
  // Like the map controls: a few pixels from the left and the bottom edge, not under the toolbar at the top.
  expect(box.x).toBeLessThanOrEqual(16);
  expect(viewport.height - (box.y + box.height)).toBeLessThanOrEqual(16);
  expect(box.y).toBeGreaterThan(viewport.height / 2);

  await button.tap();
  await expect(panel).not.toHaveClass(/hidden/);
  await expect(panel).toBeVisible();
  // A full-width sheet that has slid up to the bottom edge (it moves while it opens).
  await expect
    .poll(async () => {
      const sheet = (await panel.boundingBox())!;
      return [sheet.width, Math.round(sheet.y + sheet.height)];
    })
    .toEqual([viewport.width, viewport.height]);

  await page.locator("#collapse").tap();
  await expect(panel).toHaveClass(/hidden/);
});

test("the chips of the layers on the map stand in one row", async ({ page }) => {
  await openSite(page, ALL);
  await page.locator("#expand").tap();
  const chips = page.locator("#active .active-chip");
  await expect(chips).toHaveCount(3);

  await expect(page.locator("#active .active-chips")).toHaveCSS("flex-wrap", "nowrap");
  const tops = await chips.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
});

test("the toolbar keeps the place search and the buttons in one row", async ({ page }) => {
  await openSite(page, ALL);
  const rows = await page
    .locator(".toolbar > .place-search, .toolbar > .btn, .toolbar .lang")
    .evaluateAll((els) => new Set(els.map((el) => Math.round(el.getBoundingClientRect().top / 10))).size);
  expect(rows).toBe(1);
});
