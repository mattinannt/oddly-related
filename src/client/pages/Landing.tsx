import { useRef, useState, type SubmitEvent } from "react";
import { CODE_ALPHABET, CODE_LENGTH, CODE_PATTERN } from "../../game/protocol";
import { MAX_NAME_LENGTH, type Theme } from "../../game/types";
import { HowToPlay } from "../components/HowToPlay";
import { Icon } from "../components/Icon";
import { Scene } from "../components/Scene";
import { createRoom } from "../lib/api";
import { getName, saveName, setGuestName } from "../lib/identity";
import { navigate } from "../lib/router";

/** Keeps only the letters a room code can contain. */
const cleanCode = (typed: string): string =>
  typed
    .toUpperCase()
    .split("")
    .filter((letter) => CODE_ALPHABET.includes(letter))
    .slice(0, CODE_LENGTH)
    .join("");

export function Landing() {
  const [theme, setTheme] = useState<Theme>("classic");
  const [joining, setJoining] = useState(false);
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
      const room = await createRoom(kind === "demo" ? { demo: true, pace, theme } : { theme });
      navigate(`/r/${room}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setBusy(null);
    }
  };

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!hasName) {
      setError("Enter a name to play with friends.");
      return;
    }
    if (busy !== null) return;
    if (!joining) void open("create");
    else if (codeReady) {
      saveName(name);
      navigate(`/r/${code}`);
    }
  };

  return (
    <Scene theme={theme}>
      <main className="start">
        <Introduction theme={theme} />
        <section className="setup" aria-label="Play Half Awake">
          <div className="mode">
            <button type="button" disabled={busy !== null} aria-pressed={!joining} onClick={() => setJoining(false)}>
              <Icon name="plus" /> Create room
            </button>
            <button type="button" disabled={busy !== null} aria-pressed={joining} onClick={() => setJoining(true)}>
              <Icon name="join" /> Join room
            </button>
          </div>
          <form onSubmit={submit}>
            <label>
              Your name
              <span className="relative block">
                <span className="absolute inset-y-0 left-4 flex items-center text-muted"><Icon name="player" /></span>
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_NAME_LENGTH}
                  autoComplete="nickname" placeholder="Enter your name" data-testid="name" required />
              </span>
            </label>
            {joining ? (
              <label>
                Room code
                <input value={code} onChange={(e) => setCode(cleanCode(e.target.value))} autoComplete="off"
                  autoCapitalize="characters" spellCheck={false} placeholder="KDWP" data-testid="code" required />
              </label>
            ) : (
              <fieldset>
                <legend>Game theme</legend>
                <div className="grid grid-cols-2 gap-3">
                  {(["classic", "christmas"] as const).map((value) => (
                    <button className={`theme-choice ${value}`} key={value} type="button"
                      disabled={busy !== null} aria-pressed={theme === value} onClick={() => setTheme(value)}>
                      {theme === value && <span><Icon name="check" /></span>}
                      {value === "classic" ? "Classic" : "Christmas"}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            <button type="submit" className="action" disabled={busy !== null || (joining && !codeReady)}
              data-testid={joining ? "join-room" : "create-room"}>
              {joining ? "Join room" : busy === "create" ? "Opening a room…" : "Create room"}
              <Icon name="arrow" />
            </button>
          </form>
          {error !== null && <p role="alert" className="mt-4 text-sm text-apricot-deep">{error}</p>}
          {!joining && (
            <>
              <div className="divider">or</div>
              <button type="button" onClick={() => void open("demo")} disabled={busy !== null} className="demo" data-testid="demo">
                <Icon name="play" /> {busy === "demo" ? "Setting the table…" : "Try a demo"}
              </button>
              <p className="mt-2 text-center text-sm text-muted">Play solo with five bots</p>
            </>
          )}
        </section>
      </main>
    </Scene>
  );
}

function Introduction({ theme }: { theme: Theme }) {
  const rules = useRef<HTMLDialogElement>(null);
  return (
    <div className="intro">
      <h1>Half Awake</h1>
      <p>Give one-word clues. Find the pictures that<br className="hidden sm:block" /> piece your team’s dream back together.</p>
      <div className="facts">
        <span><Icon name="friends" /> 4–16 players</span>
        <span><Icon name="clock" /> 10–15 min</span>
        <button type="button" onClick={() => rules.current?.showModal()}><Icon name="book" /> How to play</button>
      </div>
      <img className="whale animate-drift" src={theme === "christmas" ? "/winter-whale.webp" : "/dream-whale.webp"} alt="" />
      <dialog ref={rules} className="rules" aria-labelledby="how">
        <div className="mb-6 flex items-center justify-between">
          <h2 id="how" className="font-serif text-3xl text-indigo">How to play</h2>
          <button type="button" className="rounded-full bg-paper-deep p-2" aria-label="Close" onClick={() => rules.current?.close()}><Icon name="close" /></button>
        </div>
        <HowToPlay />
      </dialog>
    </div>
  );
}
