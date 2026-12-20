import { useEffect, useState, type ReactNode, type SubmitEvent } from "react";
import { MAX_NAME_LENGTH, type Theme } from "../../game/types";
import { Scene } from "../components/Scene";
import { Button, Card, Notice, Wordmark } from "../components/ui";
import { joinRoom } from "../lib/api";
import { getName, getToken, saveName, takeGuestName } from "../lib/identity";
import { navigate } from "../lib/router";
import { useRoom } from "../lib/useRoom";
import { GameScreen } from "./GameScreen";
import { Lobby } from "./Lobby";

type Phase = "name" | "joining" | "in" | "failed";

export function RoomPage({ code }: { code: string }) {
  const [theme, setTheme] = useState<Theme>("classic");
  const [token] = useState(getToken);
  const [name, setName] = useState(() => {
    const saved = getName();
    return saved === "" ? (takeGuestName() ?? "") : saved;
  });
  // The name the current join request was started with. Typing must not restart the request.
  const [joiningAs, setJoiningAs] = useState(name);
  // Always ask the room first: a browser that already holds a seat gets it back without a name.
  const [phase, setPhase] = useState<Phase>("joining");
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (phase !== "joining") return;
    let cancelled = false;
    const join = async () => {
      const result = await joinRoom(code, token, joiningAs);
      if (cancelled) return;
      if (result.ok) {
        setPhase("in");
        return;
      }
      setTheme(result.theme ?? "classic");
      setProblem(result.reason === "invalid" && joiningAs.trim() === "" ? null : result.message);
      setPhase(result.reason === "invalid" ? "name" : "failed");
    };
    void join();
    return () => {
      cancelled = true;
    };
  }, [phase, code, token, joiningAs]);

  const room = useRoom(code, token, phase === "in");
  const { view } = room;

  // Whether this browser watched the current page being dealt: it saw the lobby
  // or the previous game first, or it just opened its own demo.
  const [deal, setDeal] = useState<{ game: number | null; dealtHere: boolean } | null>(null);
  const gameNumber = view?.game?.number ?? null;
  if (view && deal?.game !== gameNumber) {
    setDeal({ game: gameNumber, dealtHere: deal === null ? view.demo : true });
  }
  const dealtHere = deal?.dealtHere ?? false;
  const me = view?.players.find((p) => p.id === view.youId);

  const leave = () => {
    room.send({ type: "leave" });
    navigate("/");
  };

  const submitName = (event: SubmitEvent) => {
    event.preventDefault();
    if (name.trim() === "") return;
    saveName(name);
    setProblem(null);
    setJoiningAs(name);
    setPhase("joining");
  };

  let body: ReactNode;
  if (phase === "name") {
    body = (
      <Message title={`Join room ${code}`}>
        <form onSubmit={submitName} className="mt-4 flex flex-col gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-muted">
            Your name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={MAX_NAME_LENGTH}
              autoFocus
              autoComplete="nickname"
              placeholder="What your team calls you"
              data-testid="name"
              className="h-12 rounded-xl border border-line bg-paper px-3 text-lg font-normal text-ink placeholder:text-muted/50"
            />
          </label>
          {problem !== null && (
            <p role="alert" className="text-sm text-apricot-deep">
              {problem}
            </p>
          )}
          <Button type="submit" disabled={name.trim() === ""} data-testid="join-room">
            Join the room
          </Button>
        </form>
      </Message>
    );
  } else if (phase === "failed") {
    body = <Message title="We could not open that room" text={problem} home />;
  } else if (room.ended === "removed") {
    body = <Message title="You are no longer in this room" text="You left, or the host removed you." home />;
  } else if (room.ended === "gone") {
    body = <Message title="This room has closed" text="Rooms close after a day without activity." home />;
  } else if (!view || !me) {
    body = <p className="py-24 text-center font-serif text-2xl text-muted italic">Opening the room…</p>;
  } else if (view.game) {
    body = <GameScreen key={view.game.number} room={room} view={view} game={view.game} me={me} dealtHere={dealtHere} />;
  } else {
    body = <Lobby room={room} view={view} me={me} />;
  }

  return (
    <Scene theme={view?.theme ?? theme}>
      <div className="room mx-auto max-w-[92rem] px-3 pb-12 sm:px-5">
        <header className="room-header flex h-15 items-center gap-2 sm:gap-4">
          <Wordmark />
          {view && (
            <>
              <span className="rounded-full bg-paper-deep px-3 py-1 text-xs font-semibold tracking-[0.14em] text-muted">
                {view.demo ? "DEMO" : `ROOM ${view.code}`}
              </span>
              {view.theme === "christmas" && <span className="hidden text-sm font-bold text-white sm:block">❄ Christmas</span>}
              {room.connection === "reconnecting" && (
                <span className="text-sm text-apricot-deep" role="status">
                  Reconnecting…
                </span>
              )}
              <Button variant="quiet" onClick={leave} className="ml-auto text-sm">
                Leave
              </Button>
            </>
          )}
        </header>
        <main>{body}</main>
        {room.notice !== null && <Notice>{room.notice}</Notice>}
      </div>
    </Scene>
  );
}

function Message(props: { title: string; text?: string | null; home?: boolean; children?: ReactNode }) {
  return (
    <Card className="mx-auto mt-16 max-w-md p-6">
      <h1 className="font-serif text-3xl text-indigo">{props.title}</h1>
      {props.text !== undefined && props.text !== null && <p className="mt-2 text-muted">{props.text}</p>}
      {props.children}
      {props.home && (
        <Button className="mt-5" onClick={() => navigate("/")}>
          Back to the start
        </Button>
      )}
    </Card>
  );
}
