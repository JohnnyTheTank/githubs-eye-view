import { expect, openSite, test } from "./fixtures";

for (const [device, width] of [
  ["a desktop", 1280],
  ["a phone", 375],
] as const) {
  test(`the time slider names the day of the latest data on ${device}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    // The fixture has no past days; the slider only needs their list until one is picked.
    await page.route("**/data/history/index.json", (route) => route.fulfill({ json: { days: ["2026-12-10"] } }));
    await openSite(page, "/#view=1/20/10&layers=none");

    const slider = page.locator("#timeline input");
    const label = page.locator("#timeline .timeline-date");
    await expect(label).toHaveText("Latest · 11 Dec");
    await expect(slider).toHaveAttribute("aria-valuetext", "Latest · 11 Dec");

    const before = (await slider.boundingBox())!.width;
    await slider.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(label).toHaveText("10 Dec");
    // A shorter label must not move the slider under the pointer.
    expect((await slider.boundingBox())!.width).toBeCloseTo(before, 0);

    await page.keyboard.press("ArrowRight");
    await expect(label).toHaveText("Latest · 11 Dec");
  });
}
