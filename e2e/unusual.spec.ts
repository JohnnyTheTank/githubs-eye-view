import type { Page } from "@playwright/test";
import { expect, openSite, test } from "./fixtures";

/** The fixture has no past days, so the build finds nothing unusual: the file is stubbed. */
async function openWithUnusual(page: Page, layers: string) {
  const item = { metric: "count", today: 40, typical: 10, factor: 4, score: 9 };
  await page.route("**/data/unusual.json", (route) =>
    route.fulfill({
      json: {
        day: "2026-12-11",
        days: 9,
        items: [
          { ...item, layer: "fixture-quakes" },
          { ...item, layer: "fixture-storks" },
        ],
      },
    }),
  );
  await openSite(page, `/#view=2/20/10&layers=${layers}`);
  await expect(page.locator("#unusual")).toBeVisible();
}

const chips = (page: Page) => page.locator("#active [data-off]");

test("Unusual today is closed at the start, unfolds and closes again", async ({ page }) => {
  await openWithUnusual(page, "none");
  const open = page.locator("#unusual .theme-open");
  const entry = page.getByRole("button", { name: "Show Fixture quakes on the map" });
  await expect(open).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#unusual .theme-count")).toHaveText("2");
  await expect(page.locator("#unusual-list")).toBeHidden();

  await open.click();
  await expect(open).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#unusual-list li")).toHaveCount(2);
  await expect(page.locator("#unusual-list")).toContainText("4× as many things as usual");

  await open.click();
  await expect(open).toHaveAttribute("aria-expanded", "false");
  await expect(entry).toBeHidden();
});

test("Show puts exactly the unusual layers on the map, Hide takes them off", async ({ page }) => {
  await openWithUnusual(page, "fixture-ferries,fixture-quakes");
  const show = page.locator("#unusual .theme-show");
  const count = page.locator("#unusual .theme-count");
  await expect(count).toHaveText("1/2");
  await expect(show).toHaveText("Show");

  await show.click();
  await expect(show).toHaveText("Hide");
  await expect(count).toHaveText("2/2");
  await expect(chips(page)).toHaveCount(2);
  await expect(page.locator('#active [data-off="fixture-ferries"]')).toHaveCount(0);

  await show.click();
  await expect(show).toHaveText("Show");
  await expect(chips(page)).toHaveCount(0);
});

test("a search and Find a thing replace the row", async ({ page }) => {
  await openWithUnusual(page, "none");
  await page.locator("#search").fill("quakes");
  await expect(page.locator("#unusual")).toBeHidden();
  await page.locator("#search").fill("");
  await expect(page.locator("#unusual")).toBeVisible();

  await page.locator('[data-find-mode="things"]').click();
  await expect(page.locator("#unusual")).toBeHidden();
});
