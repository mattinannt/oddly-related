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
  for (const p of everyone) await expect(p.getByTestId("fragment")).toHaveCount(20);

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
  await expect(friend.getByTestId("fragment")).toHaveCount(20);
  await expect(friend.locator(`[data-fragment="${id}"]`)).not.toHaveAttribute("data-state", "hidden");
});

test("a room code that does not exist says so", async ({ page }) => {
  await page.goto("/r/ZZZZ");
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

test("Christmas room shares its theme, celebrates a clue, then ends on the Nightmare", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Christmas" }).click();
  await page.getByTestId("name").fill("Ada");
  await page.getByTestId("create-room").click();
  await expect(page.getByTestId("room-code")).toBeVisible();
  const ben = await joinAs(browser, page.url(), "Ben");
  const cal = await joinAs(browser, page.url(), "Cal");
  const dee = await joinAs(browser, page.url(), "Dee");
  const players = [page, ben, cal, dee];
  await page.getByTestId("volunteer").click();
  await ben.getByTestId("volunteer").click();
  await expect(page.getByTestId("lobby-moon")).toContainText("BenDreamer");
  await page.getByTestId("start").click();
  for (const p of players) {
    await expect(p.locator('[data-theme="christmas"]')).toBeVisible();
    await expect(p.getByTestId("fragment")).toHaveCount(20);
  }
  const sun = await page.getByTestId("turn").getAttribute("data-team") === "sun";
  const dreamer = sun ? page : ben;
  const friend = sun ? cal : dee;
  const rival = sun ? ben : page;
  const other = sun ? dee : cal;
  const mine = sun ? "Sun" : "Moon";
  const theirs = sun ? "Moon" : "Sun";
  await expect(friend.getByRole("button", { name: /Nightmare/ })).toHaveCount(0);
  await expect(dreamer.getByRole("button", { name: /Nightmare/ })).toHaveCount(1);

  async function guess(p: Page, owner: string) {
    const target = dreamer.getByRole("button", { name: new RegExp(`belongs to ${owner}`) }).first();
    const id = await target.getAttribute("data-fragment");
    const button = p.locator(`[data-fragment="${id}"]`);
    await button.click();
    await expect(button).not.toHaveAttribute("data-state", "hidden", { timeout: 8000 });
  }

  await clue(dreamer, 3);
  for (let i = 0; i < 3; i++) await guess(friend, mine);
  await check(friend, "perfect", 3);
  await expect(friend.getByTestId("reveal")).toContainText("3 of 3");
  await expect(friend.getByTestId("clue")).toContainText("1 guess left");
  await guess(friend, "a stray");
  await check(friend, "stray", 1);

  await clue(rival, 1);
  await guess(other, mine);
  await check(other, "rival", 1);
  await expect(friend.getByTestId(`progress-${mine.toLowerCase()}`)).toContainText("4 of 8");

  await clue(dreamer, 1);
  await guess(friend, "the Nightmare");
  await check(friend, "nightmare", 1);
  for (const p of players) {
    await expect(p.getByTestId("winner")).toContainText(`${mine} woke the Nightmare. ${theirs} wins!`);
  }
  await friend.reload();
  await expect(friend.getByTestId("winner")).toContainText("Your team lost");
  await expect(friend.getByTestId("reveal")).toHaveCount(0);
  await page.getByRole("button", { name: "Play again" }).click();
  await expect(friend.getByTestId("room-code")).toBeVisible();
  await expect(friend.locator('[data-theme="christmas"]')).toBeVisible();
});

async function clue(p: Page, count: number) {
  await p.getByLabel("One word").fill("forest");
  await p.getByRole("button", { name: String(count), exact: true }).click();
  await p.getByRole("button", { name: "Give clue" }).click();
}

async function check(p: Page, kind: string, count: number) {
  const effect = p.getByTestId("reveal");
  await expect(effect).toHaveAttribute("data-kind", kind);
  await expect(effect.locator(".fan img")).toHaveCount(count);
}

test("mobile Dreamer and Friend recover a whole Classic dream", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByTestId("name").fill("Ada");
  await page.getByTestId("create-room").click();
  await expect(page.getByTestId("room-code")).toBeVisible();
  const ben = await joinAs(browser, page.url(), "Ben");
  const cal = await joinAs(browser, page.url(), "Cal");
  const dee = await joinAs(browser, page.url(), "Dee");
  await page.getByTestId("volunteer").click();
  await ben.getByTestId("volunteer").click();
  await expect(page.getByTestId("lobby-moon")).toContainText("BenDreamer");
  await page.getByTestId("start").click();
  const sun = await page.getByTestId("turn").getAttribute("data-team") === "sun";
  const dreamer = sun ? page : ben;
  const friend = sun ? cal : dee;
  const team = sun ? "Sun" : "Moon";
  for (const p of [friend, dreamer]) {
    await p.setViewportSize({ width: 360, height: 800 });
    await expect(p.locator('[data-theme="classic"]')).toBeVisible();
  }
  await expect(dreamer.getByTestId("fragment")).toHaveCount(20);
  const own = dreamer.getByRole("button", { name: new RegExp(`belongs to ${team}`) });
  await expect(own).toHaveCount(8);
  const ids = await own.evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.fragment));
  await dreamer.getByLabel("One word").fill("interconnectedness");
  await dreamer.getByRole("button", { name: "8", exact: true }).click();
  await dreamer.getByRole("button", { name: "Give clue" }).click();
  await expect(friend.getByTestId("clue")).toContainText("interconnectedness");
  for (const p of [friend, dreamer]) {
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  }
  for (const id of ids) {
    const target = friend.locator(`[data-fragment="${id}"]`);
    await target.click();
    await expect(target).toHaveAttribute("data-state", team.toLowerCase(), { timeout: 8000 });
  }
  await check(friend, "win", 8);
  await expect(friend.getByTestId("winner")).toContainText("recovered the whole dream");
  await friend.keyboard.press("Escape");
  await expect(friend.getByTestId("reveal")).toHaveCount(0);
  await expect(friend.getByTestId("journal-fragment")).toHaveCount(8);
});
