import type { ReactNode } from "react";
import type { Theme } from "../../game/types";

export function Scene({ theme, children }: { theme: Theme; children: ReactNode }) {
  return (
    <div data-theme={theme} className="scene">
      {theme === "christmas" && (
        <div className="snow" aria-hidden="true">
          {Array.from({ length: 42 }, (_, i) => (
            <i key={i} style={{
              left: `${(i * 37) % 100}%`,
              width: 2 + i % 4,
              animationDelay: `-${(i * 7) % 19}s`,
              animationDuration: `${13 + i % 9}s`,
            }} />
          ))}
        </div>
      )}
      {children}
    </div>
  );
}
