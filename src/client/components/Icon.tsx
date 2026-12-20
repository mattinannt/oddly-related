const paths = {
  friends: "M15 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1 M12 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M16 4.2a3.5 3.5 0 0 1 0 6.6 M18 14a5 5 0 0 1 4 5v1",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  player: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 7 0 0 1 16 0",
  check: "m5 12 4 4 10-10",
  play: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M10 8l6 4-6 4z",
  close: "M5 5l14 14M19 5 5 19",
  arrow: "M3 12h17m-7-7 7 7-7 7",
  plus: "M12 4v16M4 12h16",
  join: "M14 3h6v18h-6 M2 12h13m-5-5 5 5-5 5",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" className="size-[1.2em] shrink-0" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
