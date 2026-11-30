import { expect, test } from "@playwright/test";

test("a newly dealt page is painted in once", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("demo").click();

  const board = page.getByTestId("page");
  // The numbers are there at once; the pictures start hidden and form in place.
  await expect(board).toHaveAttribute("data-ink", "playing");
  await expect(page.getByTestId("ink")).toHaveCount(12);
  await expect(page.locator('[data-testid="fragment"] > img').first()).toHaveCSS("opacity", "0");

  await expect(board).toHaveAttribute("data-ink", "settled", { timeout: 4000 });
  await expect(page.getByTestId("ink")).toHaveCount(0);
  for (const picture of await page.locator('[data-testid="fragment"] > img').all()) {
    await expect(picture).toHaveCSS("opacity", "1");
  }

  // A reload mid-game shows the settled page.
  await page.reload();
  await expect(page.getByTestId("fragment")).toHaveCount(12);
  await expect(board).toHaveAttribute("data-ink", "settled");
  await expect(page.getByTestId("ink")).toHaveCount(0);
});

test("people who prefer reduced motion get the finished page", async ({ browser }) => {
  const page = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
  await page.goto("/");
  await page.getByTestId("demo").click();
  await expect(page.getByTestId("fragment")).toHaveCount(12);
  await expect(page.getByTestId("page")).toHaveAttribute("data-ink", "settled");
});
