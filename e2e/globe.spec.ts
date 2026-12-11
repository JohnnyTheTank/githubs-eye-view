import { dotsOf, expect, jumpTo, openSite, pagePoint, test, toggle } from "./fixtures";

/** A made-up quake in e2e/fixture/data/fixture-quakes.geojson: [lon, lat]. */
const ALPHA: [number, number] = [-120, 36.5];
const LAYERS_ON = "/#view=2/20/10&layers=fixture-quakes,fixture-ferries";

test("loads without console errors, and the globe canvas appears", async ({ page, watch }) => {
  await openSite(page, LAYERS_ON);
  await expect(page.locator("#map canvas.maplibregl-canvas")).toBeVisible();
  await expect(page.locator("#repo-count")).toHaveText("3");
  await expect(page.locator("#updated")).toContainText("3 layers");
  expect(watch.errors).toEqual([]);
  // The page asked for nothing but the stubbed basemap style: no tiles, fonts or analytics from anywhere else.
  expect(watch.outside).toEqual([]);
});

test("a layer switched on shows its dots, and off takes them away", async ({ page }) => {
  await openSite(page, "/#view=3/50/10&layers=none");
  await expect(page.locator("#active")).toContainText("Nothing on the map yet");
  expect(await dotsOf(page, "fixture-storks")).toBe(0);

  await page.locator('[data-open="wildlife"]').click();
  await toggle(page, "fixture-storks");
  await expect(page.locator('input[data-id="fixture-storks"]')).toBeChecked();

  // The map's own state, not pixels: the layer is in the style and its four features are drawn.
  await expect.poll(() => dotsOf(page, "fixture-storks")).toBe(4);
  await expect(page.locator("#active .active-chip")).toHaveText(/Fixture storks/);
  // The only layer of its theme, so the link names the theme.
  expect(page.url()).toContain("theme=wildlife");

  await toggle(page, "fixture-storks");
  await expect(page.locator('input[data-id="fixture-storks"]')).not.toBeChecked();
  await expect.poll(() => dotsOf(page, "fixture-storks")).toBe(0);
});

test("a click on a dot opens a popup with its title and its repository", async ({ page }) => {
  await openSite(page, "/#view=4/36/-120&layers=fixture-quakes");
  await jumpTo(page, ALPHA, 4);
  await expect.poll(() => dotsOf(page, "fixture-quakes")).toBeGreaterThan(0);

  const at = await pagePoint(page, ALPHA);
  await page.mouse.click(at.x, at.y);

  const popup = page.locator(".eye-popup");
  await expect(popup.locator("h3")).toHaveText("Fixture quake Alpha");
  await expect(popup).toContainText("Fixture quakes");
  const repo = popup.getByRole("link", { name: /fixture-org\/quakes-data/ });
  await expect(repo).toHaveAttribute("href", "https://github.com/fixture-org/quakes-data");
  await expect(popup.getByRole("link", { name: /Details/ })).toHaveAttribute(
    "href",
    "https://example.org/quakes/alpha",
  );
});
