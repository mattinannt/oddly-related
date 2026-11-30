import { expect, test } from "@playwright/test";

test("a demo game plays through to a winner", async ({ page }) => {
  // A low pace makes the bots and the countdown quick.
  await page.goto("/?pace=0.15");
  await page.getByTestId("demo").click();

  await expect(page).toHaveURL(/\/r\/[A-Z]{4}$/);
  await expect(page.getByTestId("fragment")).toHaveCount(12);
  await expect(page.getByTestId("team-sun")).toContainText("You");
  await expect(page.getByTestId("team-sun")).toContainText("Dreamer");
  // A Friend never sees the key.
  await expect(page.getByText("Only the Dreamers see these marks")).toHaveCount(0);

  const winner = page.getByTestId("winner");
  const open = page.locator('[data-testid="fragment"][data-state="hidden"][aria-disabled="false"]');
  const mine = page.locator('[data-testid="fragment"][data-proposed="mine"]');
  let sawBotFollow = false;

  while (!(await winner.isVisible())) {
    if ((await mine.count()) > 0) {
      // The bot teammate copies the proposal, which starts the countdown.
      sawBotFollow ||= await mine.first().getByText(/Juniper|Marlow/).isVisible().catch(() => false);
    } else if ((await open.count()) > 0) {
      await open.first().click({ timeout: 1000 }).catch(() => {});
    }
    await page.waitForTimeout(50);
  }

  expect(sawBotFollow).toBe(true);
  await expect(winner).toContainText("recovered the whole dream");
  const team = await winner.getAttribute("data-winner");
  await expect(page.getByTestId(`team-${team}`)).toContainText("Whole dream");
  await expect(page.getByTestId(`team-${team}`).getByTestId("journal-fragment").first()).toBeVisible();
  // Once the game is over, nothing on the page can be proposed.
  await expect(open).toHaveCount(0);

  await page.getByRole("button", { name: "Play another demo" }).click();
  await expect(winner).toHaveCount(0);
  await expect(page.locator('[data-testid="fragment"][data-state="hidden"]')).toHaveCount(12);
});

test("nobody else can walk into a demo game", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByTestId("demo").click();
  await expect(page.getByTestId("fragment")).toHaveCount(12);

  const stranger = await (await browser.newContext()).newPage();
  await stranger.goto(page.url());
  await stranger.getByTestId("name").fill("Stranger");
  await stranger.getByTestId("join-room").click();
  await expect(stranger.getByText("This is someone's demo game")).toBeVisible();
});
