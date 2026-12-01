import { useCallback, useEffect, useRef, useState } from "react";
import { CLOSE_REMOVED, CLOSE_ROOM_GONE, parseServerMessage, type ClientMessage } from "../../game/protocol";
import type { Action, RoomView } from "../../game/types";

export type Connection = "connecting" | "open" | "reconnecting";

/** Why the room is over for this player, if it is. */
export type Ended = "removed" | "gone" | null;

export interface RoomConnection {
  view: RoomView | null;
  connection: Connection;
  ended: Ended;
  /** A short message from the room, such as a move the rules did not allow. */
  notice: string | null;
  /** Add this to Date.now() to get the room's clock. */
  clockOffset: number;
  send: (action: Action) => void;
}

/** Keeps a WebSocket to the room open and reconnects when it drops. */
export function useRoom(code: string, token: string, enabled: boolean): RoomConnection {
  const [view, setView] = useState<RoomView | null>(null);
  const [connection, setConnection] = useState<Connection>("connecting");
  const [ended, setEnded] = useState<Ended>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const socket = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    let attempt = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let heartbeat: ReturnType<typeof setInterval> | undefined;

    const open = () => {
      const scheme = window.location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(
        `${scheme}://${window.location.host}/api/rooms/${code}/ws?token=${encodeURIComponent(token)}`,
      );
      socket.current = ws;

      ws.addEventListener("open", () => {
        attempt = 0;
        setConnection("open");
        heartbeat = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) ws.send("ping");
        }, 20_000);
      });
      ws.addEventListener("message", (event: MessageEvent<unknown>) => {
        if (typeof event.data !== "string" || event.data === "pong") return;
        const message = parseServerMessage(event.data);
        if (!message) return;
        if (message.type === "state") {
          setView(message.view);
          setClockOffset(message.view.now - Date.now());
        } else if (message.type === "error") {
          setNotice(message.message);
        } else if (message.type === "removed") {
          setEnded("removed");
        }
      });
      ws.addEventListener("close", (event) => {
        clearInterval(heartbeat);
        if (disposed) return;
        if (event.code === CLOSE_REMOVED) {
          setEnded("removed");
        } else if (event.code === CLOSE_ROOM_GONE) {
          setEnded("gone");
        } else {
          setConnection("reconnecting");
          retryTimer = setTimeout(open, Math.min(5000, 400 * 2 ** attempt));
          attempt += 1;
        }
      });
    };

    open();
    return () => {
      disposed = true;
      clearTimeout(retryTimer);
      clearInterval(heartbeat);
      socket.current?.close();
      socket.current = null;
    };
  }, [code, token, enabled]);

  useEffect(() => {
    if (notice === null) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const send = useCallback((action: Action) => {
    const ws = socket.current;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "action", action } satisfies ClientMessage));
    } else {
      setNotice("You are offline. Reconnecting…");
    }
  }, []);

  return { view, connection, ended, notice, clockOffset, send };
}
