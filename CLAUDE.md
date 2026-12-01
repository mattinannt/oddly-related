# Half Awake

A browser game for teams, run as one Cloudflare Worker. Setup, commands and layout are in [README.md](README.md).

## Rules for changes

- **Vocabulary.** Use the terms in [GLOSSARY.md](GLOSSARY.md) in code, UI text and docs, and add a term there when a new concept appears.
- **Naming.** The game is called Half Awake everywhere. Keep the repository's own name and the name of any game that inspired this one out of every file.
- **Rules live in `src/game`.** It is plain TypeScript shared by the browser and the server. Change a rule there, with a unit test in `tests`.
- **The key is secret.** A Friend's browser receives the key only once the game is over. `viewFor` in `src/game/engine.ts` is the one place that decides what a player sees.
- **Before committing**, run `npm run typecheck`, `npm run lint`, `npm test` and `npm run e2e`. CI runs the same.
- **Lint.** `npm run lint` runs Oxlint with type-aware rules, configured in `.oxlintrc.json`. Fix the code a rule points at. Switch a rule off only for a whole class of false positives, in the config, with the reason beside it; a one-line `oxlint-disable-next-line` needs the reason on the same line.
- **Data from outside.** Anything parsed from JSON is `unknown` until a function in `src/game/protocol.ts` has checked it.
- **Decisions.** Read [docs/adr](docs/adr) before changing how the game is hosted or stored.

## Trying things out

- **Demo game.** "Try a demo" on the start page plays against bots. Open the start page as `/?pace=0.15` to make the bots and the lock-in countdown fast.
- **Several players.** A browser holds one seat per room, so give each player a separate browser context or private window.
- **Ink reveal.** Open the start page as `/?ink=0.2` to play the reveal at a fifth of its speed and capture a frame mid-spread. Timings and landing points are in `src/client/lib/ink.ts`.
- **Deploying.** `wrangler deploy --dry-run` checks the bundle only. Whether the custom domain attaches is known only after a real deploy.
