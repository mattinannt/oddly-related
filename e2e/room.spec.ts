import { expect, test, type Browser, type Page } from "@playwright/test";

async function joinAs(browser: Browser, url: string, name: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(url);
  await page.getByTestId("name").fill(name);
  await page.getByTestId("join-room").click();
  await expect(page.getByTestId("room-code")).toBeVisible();
  return page;
}

test("four people create a room, start a game and lock in a fragment", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByTestId("name").fill("Ada");
  await page.getByTestId("create-room").click();
  await expect(page.getByTestId("room-code")).toBeVisible();
  const url = page.url();

  // The host cannot start alone.
  await expect(page.getByTestId("start")).toBeDisabled();

  const ben = await joinAs(browser, url, "Ben");
  const cal = await joinAs(browser, url, "Cal");
  const dee = await joinAs(browser, url, "Dee");
  const everyone = [page, ben, cal, dee];

  await expect(page.getByTestId("lobby-sun").getByRole("listitem")).toHaveCount(2);
  await expect(page.getByTestId("lobby-moon").getByRole("listitem")).toHaveCount(2);
  // Only the host gets a start button.
  await expect(ben.getByTestId("start")).toHaveCount(0);

  await page.getByTestId("start").click();
  for (const p of everyone) await expect(p.getByTestId("fragment")).toHaveCount(12);

  // Exactly one player is asked for a clue, and exactly two see the key.
  const formCounts = await Promise.all(everyone.map((p) => p.getByTestId("clue-form").count()));
  expect(formCounts.filter((n) => n === 1)).toHaveLength(1);
  const keyCounts = await Promise.all(everyone.map((p) => p.getByText("Only the Dreamers see these marks").count()));
  expect(keyCounts.filter((n) => n === 1)).toHaveLength(2);

  const dreamer = everyone[formCounts.indexOf(1)]!;
  await dreamer.getByLabel("One word").fill("sea");
  await dreamer.getByRole("button", { name: "2", exact: true }).click();
  await dreamer.getByRole("button", { name: "Give clue" }).click();
  for (const p of everyone) await expect(p.getByTestId("clue")).toContainText("sea");
  for (const p of everyone) await expect(p.getByTestId("clue")).toContainText("3 guesses left");

  // The Friend on the guessing team is the one player who can tap a fragment.
  const open = '[data-testid="fragment"][aria-disabled="false"]';
  await expect.poll(async () => (await Promise.all(everyone.map((p) => p.locator(open).count()))).filter((n) => n > 0).length).toBe(1);
  const openCounts = await Promise.all(everyone.map((p) => p.locator(open).count()));
  const friend = everyone[openCounts.findIndex((n) => n > 0)]!;
  expect(friend).not.toBe(dreamer);

  // The Stop button waits for a first guess.
  await expect(friend.getByTestId("stop")).toBeDisabled();

  const target = friend.getByTestId("fragment").nth(4);
  const id = await target.getAttribute("data-fragment");
  await target.click();

  // Everyone watches the countdown, then sees who the fragment belonged to.
  for (const p of everyone) await expect(p.getByTestId("locking-in")).toBeVisible();
  for (const p of everyone) {
    await expect(p.locator(`[data-fragment="${id}"]`)).not.toHaveAttribute("data-state", "hidden", { timeout: 8000 });
  }

  // A reload brings the player back to the same seat.
  await friend.reload();
  await expect(friend.getByTestId("fragment")).toHaveCount(12);
  await expect(friend.locator(`[data-fragment="${id}"]`)).not.toHaveAttribute("data-state", "hidden");
});

test("a room code that does not exist says so", async ({ page }) => {
  await page.goto("/r/ZZZZ");
  await page.getByTestId("name").fill("Ada");
  await page.getByTestId("join-room").click();
  await expect(page.getByText("We could not open that room")).toBeVisible();
});

test("the host can remove a player", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByTestId("name").fill("Ada");
  await page.getByTestId("create-room").click();
  await expect(page.getByTestId("room-code")).toBeVisible();
  const ben = await joinAs(browser, page.url(), "Ben");

  await page.getByRole("button", { name: "Remove Ben" }).click();
  await expect(ben.getByText("You are no longer in this room")).toBeVisible();
  await expect(page.getByText("Ben")).toHaveCount(0);
});
