import { useState, type SubmitEvent } from "react";
import { CODE_ALPHABET, CODE_LENGTH, CODE_PATTERN } from "../../game/protocol";
import { MAX_NAME_LENGTH } from "../../game/types";
import { HowToPlay } from "../components/HowToPlay";
import { Button, Card } from "../components/ui";
import { createRoom } from "../lib/api";
import { getName, saveName, setGuestName } from "../lib/identity";
import { navigate } from "../lib/router";
import { fragmentSrc } from "../lib/teams";

/** Keeps only the letters a room code can contain. */
const cleanCode = (typed: string): string =>
  typed
    .toUpperCase()
    .split("")
    .filter((letter) => CODE_ALPHABET.includes(letter))
    .slice(0, CODE_LENGTH)
    .join("");

const HERO = ["whale-cloud", "wave-book", "candle-lighthouse"];

export function Landing() {
  const [name, setName] = useState(getName);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"create" | "demo" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hasName = name.trim().length > 0;
  const codeReady = CODE_PATTERN.test(code);

  const open = async (kind: "create" | "demo") => {
    setBusy(kind);
    setError(null);
    try {
      if (hasName) saveName(name);
      else setGuestName("You");
      // "?pace=0.2" speeds a demo up. It exists for the automated tests.
      const pace = Number(new URLSearchParams(window.location.search).get("pace")) || undefined;
      const room = await createRoom(kind === "demo" ? { demo: true, pace } : {});
      navigate(`/r/${room}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setBusy(null);
    }
  };

  const join = (event: SubmitEvent) => {
    event.preventDefault();
    if (!codeReady) return;
    if (hasName) saveName(name);
    navigate(`/r/${code}`);
  };

  return (
    <main className="mx-auto max-w-5xl px-5 pt-10 pb-16 sm:pt-16">
      <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-violet-deep uppercase">A game for teams</p>
          <h1 className="mt-3 font-serif text-6xl leading-[0.95] tracking-tight text-indigo sm:text-7xl">Half Awake</h1>
          <p className="mt-5 max-w-xl font-serif text-2xl leading-snug text-violet-deep italic">
            Two friends wake up with the strangest dreams. Can you help one of them remember what happened before the
            details slip away?
          </p>
          <div className="mt-8 flex items-end gap-2 sm:gap-6" aria-hidden="true">
            {HERO.map((id, index) => (
              <img
                key={id}
                src={fragmentSrc(id)}
                alt=""
                className="w-1/3 max-w-44 animate-drift"
                style={{ animationDelay: `${index * -2.3}s` }}
              />
            ))}
          </div>
        </div>

        <Card className="p-6 sm:p-7">
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-muted">
            Your name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={MAX_NAME_LENGTH}
              autoComplete="nickname"
              placeholder="What your team calls you"
              data-testid="name"
              className="h-12 rounded-xl border border-line bg-paper px-3 text-lg font-normal text-ink placeholder:text-muted/50"
            />
          </label>

          <div className="mt-4 flex flex-col gap-2">
            <Button onClick={() => void open("create")} disabled={!hasName || busy !== null} data-testid="create-room">
              {busy === "create" ? "Opening a room…" : "Create a room"}
            </Button>
            {!hasName && <p className="text-sm text-muted">Enter a name to create or join a room.</p>}
          </div>

          <form onSubmit={join} className="mt-6 border-t border-line pt-5">
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-muted">
              Have a room code?
              <div className="flex gap-2">
                <input
                  value={code}
                  onChange={(e) =>
                    setCode(cleanCode(e.target.value))
                  }
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  placeholder="KDWP"
                  data-testid="code"
                  className="h-12 w-0 min-w-0 flex-1 rounded-xl border border-line bg-paper px-3 font-serif text-2xl tracking-[0.2em] text-ink uppercase placeholder:text-muted/40"
                />
                <Button type="submit" variant="secondary" disabled={!codeReady || !hasName} data-testid="join-room">
                  Join
                </Button>
              </div>
            </label>
          </form>

          <div className="mt-6 border-t border-line pt-5">
            <p className="text-[0.95rem] text-muted">On your own? Play a quick game with five bots to see how it works.</p>
            <Button variant="secondary" onClick={() => void open("demo")} disabled={busy !== null} className="mt-3" data-testid="demo">
              {busy === "demo" ? "Setting the table…" : "Try a demo"}
            </Button>
          </div>

          {error !== null && (
            <p role="alert" className="mt-4 text-sm text-apricot-deep">
              {error}
            </p>
          )}
        </Card>
      </div>

      <section className="mt-16 border-t border-line pt-10" aria-labelledby="how">
        <h2 id="how" className="font-serif text-3xl text-indigo">
          How to play
        </h2>
        <p className="mt-2 max-w-2xl text-muted">
          Half Awake is made for teams who are already on a call together. Two teams of two or more, ten to fifteen
          minutes a game.
        </p>
        <div className="mt-8">
          <HowToPlay />
        </div>
      </section>
    </main>
  );
}
