import { cameraOf, expect, openSite, paintOf, test } from "./fixtures";

const VIEW = "/#view=2/20/10&layers=fixture-quakes";

test("the language switch translates the page and is remembered", async ({ page }) => {
  await openSite(page, VIEW);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("#lang .lang-code")).toHaveText("EN");

  await page.locator("#lang").click();
  await page.locator('#lang-list [data-lang="de"]').click();

  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect(page.locator("#lang .lang-code")).toHaveText("DE");
  await expect(page.locator("#expand")).toContainText("Ebenen");
  await expect(page.locator('[data-preset="all"]')).toContainText("Alles");
  await expect(page.locator("#scheme")).toHaveAttribute("aria-label", /Farbschema/);

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
});

test("the colour scheme switch cycles auto, light and dark, and repaints the globe", async ({ page }) => {
  await openSite(page, VIEW);
  const html = page.locator("html");
  const button = page.locator("#scheme");
  // The tests' browser prefers dark, so "auto" shows dark.
  await expect(html).toHaveAttribute("data-scheme", "dark");
  await expect(button).toHaveAttribute("aria-label", "Colour scheme: automatic");
  await expect.poll(() => paintOf(page, "background", "background-color")).toBe("#25334a");

  await button.click();
  await expect(html).toHaveAttribute("data-scheme", "light");
  await expect(button).toHaveAttribute("aria-label", "Colour scheme: light");
  await expect.poll(() => paintOf(page, "background", "background-color")).toBe("#f5f7fa");

  await page.reload();
  await expect(html).toHaveAttribute("data-scheme", "light");

  await page.locator("#scheme").click();
  await expect(html).toHaveAttribute("data-scheme", "dark");
  await expect(page.locator("#scheme")).toHaveAttribute("aria-label", "Colour scheme: dark");
  await expect.poll(() => paintOf(page, "background", "background-color")).toBe("#25334a");
});

test("the place search flies to a place Photon found", async ({ page }) => {
  await openSite(page, VIEW);
  await page.getByRole("combobox", { name: "Search for a place" }).fill("Köln");
  const cologne = page.getByRole("option", { name: /Cologne/ });
  await expect(cologne).toBeVisible();
  await cologne.click();
  await expect.poll(async () => (await cameraOf(page)).lat, { timeout: 15_000 }).toBeCloseTo(50.94, 0);
  expect((await cameraOf(page)).lng).toBeCloseTo(6.96, 0);
});

test("the footer is closed at the start and opens to the notice and the links", async ({ page }) => {
  await openSite(page, VIEW);
  const foot = page.locator(".foot details");
  await expect(foot).not.toHaveAttribute("open", "");
  await expect(page.getByRole("link", { name: "Report or remove data" })).toBeHidden();

  await foot.locator("summary").click();
  await expect(foot).toHaveAttribute("open", "");
  await expect(page.getByRole("link", { name: "Report or remove data" })).toBeVisible();
  await expect(page.locator(".foot")).toContainText("A non-commercial project");
});
