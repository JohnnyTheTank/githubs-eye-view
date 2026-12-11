import type { Page } from "@playwright/test";
import { dotsOf, expect, openSite, test, toggle } from "./fixtures";

/** The names in the panel's chips of the layers on the map. */
const onMap = (page: Page) => page.locator("#active .active-chip [data-zoom]");

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

test("the share link round-trips through the URL hash", async ({ page, browser }) => {
  await openSite(page, "/#view=3/50/10&layers=fixture-quakes");

  // Add a second layer; the hash follows the change.
  await page.locator('[data-open="ships"]').click();
  await toggle(page, "fixture-ferries");
  await expect.poll(() => new URL(page.url()).hash).toContain("layers=fixture-ferries,fixture-quakes");

  await page.locator("#share").click();
  await expect(page.locator("#share-extra")).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  const hash = new URL(link).hash;
  expect(hash).toMatch(/^#view=[\d.]+\/[-\d.]+\/[-\d.]+&layers=fixture-ferries,fixture-quakes$/);

  // The same link in a fresh page, with nothing remembered: the same layers, drawn, and no tour.
  const other = await browser.newContext({ locale: "en-GB" });
  const copy = await other.newPage();
  await copy.route(
    (url) => url.hostname === "tiles.openfreemap.org",
    (route) => route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
  );
  await openSite(copy, link);
  await expect(onMap(copy)).toHaveText(["Fixture ferries", "Fixture quakes"]);
  await expect.poll(() => dotsOf(copy, "fixture-ferries")).toBeGreaterThan(0);
  await expect(copy.locator("#tour-card")).toBeHidden();
  await other.close();
});

test("a hash typed into the address bar switches the layers", async ({ page }) => {
  await openSite(page, "/#view=3/50/10&layers=fixture-quakes");
  await page.evaluate(() => {
    location.hash = "#view=3/50/10&layers=fixture-storks";
  });
  await expect(onMap(page)).toHaveText(["Fixture storks"]);
  await expect.poll(() => dotsOf(page, "fixture-storks")).toBe(4);
});
