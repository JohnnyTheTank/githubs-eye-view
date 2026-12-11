import { expect, openSite, test } from "./fixtures";

test.describe("the guided tour", () => {
  test("starts on a first visit and can be skipped", async ({ page }) => {
    await openSite(page, "/");
    const card = page.locator("#tour-card");
    await expect(card).toBeVisible();
    await expect(card.locator(".tour-count")).toHaveText(/^1 \/ \d+$/);

    await card.getByRole("button", { name: "Next" }).click();
    await expect(card.locator(".tour-count")).toHaveText(/^2 \/ \d+$/);

    await card.getByRole("button", { name: "End the tour" }).click();
    await expect(card).toBeHidden();
    await expect(page.locator("body")).not.toHaveClass(/touring/);
  });

  test("does not start again on the next visit", async ({ page }) => {
    await openSite(page, "/");
    await expect(page.locator("#tour-card")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#tour-card")).toBeHidden();

    await page.reload();
    await expect(page.locator("#updated")).toContainText("layers");
    await expect(page.locator("#tour-card")).toBeHidden();
  });

  test("does not start for a link to a view", async ({ page }) => {
    await openSite(page, "/#view=2/20/10&layers=fixture-quakes");
    await expect(page.locator("#tour-card")).toBeHidden();
  });

  test("the Tour button starts it on demand", async ({ page }) => {
    await openSite(page, "/#view=2/20/10&layers=none");
    await page.locator("#tour").click();
    await expect(page.locator("#tour-card")).toBeVisible();
  });
});
