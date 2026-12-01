import { CODE_PATTERN } from "../game/protocol";
import { Button, Card } from "./components/ui";
import { navigate, usePath } from "./lib/router";
import { Landing } from "./pages/Landing";
import { RoomPage } from "./pages/RoomPage";

export function App() {
  const path = usePath();
  if (path === "/") return <Landing />;

  const code = /^\/r\/([^/]+)\/?$/u.exec(path)?.[1]?.toUpperCase();
  if (code !== undefined && CODE_PATTERN.test(code)) return <RoomPage key={code} code={code} />;

  return (
    <Card className="mx-auto mt-24 max-w-md p-6">
      <h1 className="font-serif text-3xl text-indigo">Nothing here</h1>
      <p className="mt-2 text-muted">That page does not exist. Room links look like /r/KDWP.</p>
      <Button className="mt-5" onClick={() => navigate("/")}>
        Back to the start
      </Button>
    </Card>
  );
}
