# One Cloudflare Worker with a Durable Object per room

Half Awake is played by small teams at their own events, so it has to be cheap and simple to host and it has to keep every player's screen in step. We run the whole game as a single Cloudflare Worker: it serves a Vite + React + TypeScript + Tailwind single-page app as static assets, and each room is one Durable Object that holds the WebSocket connections and stores the room's state in its built-in SQLite storage. The rules live in a pure TypeScript module shared by the client and the Durable Object.

## Considered options

- **Next.js on Cloudflare.** Rejected: the app is a landing page, a lobby and one live screen, with nothing that needs server rendering. The realtime part would be a Durable Object either way, so Next.js would only add an adapter layer.
- **A Postgres database.** Rejected: a room is self-contained and short-lived, and nothing is kept across rooms. A Durable Object already gives each room consistent storage, and it runs on the Workers Free plan.
- **A monorepo with separate client and server packages.** Rejected: one deployable and one shared rules module fit in a single package.

## Consequences

- Anything that must span rooms (accounts, statistics, a public list of rooms) has no home yet and would need a new store.
- A room's state lives only in its Durable Object, so rooms delete themselves after a period of inactivity instead of being archived.
