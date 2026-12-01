# Half Awake

Half Awake is a browser game for teams who are already on a call together. Two friends wake up with the strangest dreams, and their teams help them piece those dreams back together from a shared page of illustrated fragments, one clue at a time.

It needs four or more players, and a game takes ten to fifteen minutes. There are no accounts: one person creates a room and shares the link.

## How to play

1. **Two dreams, one page.** Everyone sees the same page of fragments. Some belong to team Sun's dream, some to team Moon's, and a few are strays that belong to nobody.
2. **The Dreamer remembers.** Each team has one Dreamer who sees which fragments are whose. On their turn the Dreamer gives a clue: one word and a number. The word links some of their fragments, and the number says how many.
3. **Friends agree, then lock in.** The rest of the team are Friends. Each Friend taps the fragment they think the Dreamer means, and everyone sees who is pointing where. When all Friends on the team point at the same fragment, it locks in after a three-second countdown. Moving your marker cancels the countdown.
4. **What a lock-in does.**
   - A fragment of your own dream goes into your journal, and you may guess again. You get one guess more than the clue's number.
   - A stray ends your turn.
   - A rival fragment goes into the other team's journal and ends your turn.
   - After at least one guess, Friends can also agree to stop.
5. **Winning.** The first team to recover its whole dream wins. The key is then shown to everyone, and each journal lists that team's clues with the fragments recovered under them.

The starting team is picked at random and has one more fragment to recover.

To look around on your own, press **Try a demo** on the start page. You play as a Friend with five bots: your bot teammate follows your proposal, and the other team plays by itself.

## Run it locally

You need Node.js 22 or newer.

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:5173.

A browser remembers which seat it holds in a room. To try a game with several players on one computer, open the invite link in separate browser profiles or private windows, one per player.

## Tests

```bash
npm test
```

Runs the unit tests for the rules and the bots.

```bash
npm run typecheck
```

```bash
npm run lint
```

```bash
npx playwright install chromium
```

```bash
npm run e2e
```

Runs the browser tests: a demo game played to the end, and four players creating a room and locking in a fragment. The first command downloads the browser and is needed once.

Every push and pull request runs all of these checks in GitHub Actions.

## Deploy

Half Awake runs as a single Cloudflare Worker and fits within the Workers Free plan.

```bash
npx wrangler login
```

```bash
npm run deploy
```

The first deploy creates the Worker and its Durable Object, and serves the game at the address set under `routes` in `wrangler.jsonc`. That domain has to be a zone in the same Cloudflare account; Cloudflare then creates the DNS record and certificate itself. Change or remove the `routes` line to deploy somewhere else.

The domain is attached during the real deploy, so a dry run cannot tell you whether it will work. If that step fails, check that Wrangler is logged in to the account that owns the zone (`npx wrangler whoami`); you can pin it by adding `"account_id"` to `wrangler.jsonc`.

## How it is built

| Path | What lives there |
| --- | --- |
| `src/game` | The rules as plain TypeScript, with no dependency on the browser or the server. Both sides import it. |
| `src/worker` | The Worker and the room's Durable Object. It stores each room, runs the clock and the bots, and sends every player only what they may see. |
| `src/client` | The React app: start page, lobby and game screen. |
| `public/fragments` | The artwork. |
| `tests`, `e2e` | Unit tests and browser tests. |

Each room is one Durable Object that holds its players' WebSockets and keeps its state in the object's own storage. A room deletes itself after a day without activity. The key never leaves the server for anyone but the Dreamers until the game is over.

The words used throughout the code are defined in [GLOSSARY.md](GLOSSARY.md). Decisions worth remembering are in [docs/adr](docs/adr).

## Adding fragments

1. Put a square WebP with a transparent background in `public/fragments`.
2. Add an entry for it to `src/game/fragments.json`.
3. Add a few clue words for it to `WORD_BANK` in `src/game/bots.ts`, so the demo bots can use it.

A page shows 12 fragments. Once the deck holds 20 or more, it shows 20, and each game deals a random selection.
