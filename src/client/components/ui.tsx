import type { ButtonHTMLAttributes, ReactNode } from "react";
import { navigate } from "../lib/router";

type Variant = "primary" | "secondary" | "quiet";

const VARIANT: Record<Variant, string> = {
  primary: "bg-indigo text-paper shadow-sm hover:bg-violet-deep disabled:bg-indigo/40",
  secondary: "border border-indigo/25 bg-white/70 text-indigo hover:border-indigo/50 hover:bg-white disabled:opacity-50",
  quiet: "text-violet-deep underline-offset-4 hover:underline disabled:opacity-50",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const shape = variant === "quiet" ? "px-1 py-1" : "min-h-11 rounded-full px-5 py-2";
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-2 text-[0.95rem] font-semibold transition-colors disabled:cursor-not-allowed ${shape} ${VARIANT[variant]} ${className}`}
    />
  );
}

export function Wordmark() {
  return (
    <a
      href="/"
      onClick={(event) => {
        event.preventDefault();
        navigate("/");
      }}
      className="font-serif text-xl tracking-tight text-indigo"
    >
      Half Awake
    </a>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-3xl border border-line bg-white/60 shadow-[0_1px_0_rgb(36_34_58/0.04)] ${className}`}>
      {children}
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md animate-rise rounded-2xl bg-ink px-4 py-3 text-center text-sm text-paper shadow-lg"
    >
      {children}
    </div>
  );
}
