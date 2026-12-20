const STEPS: { title: string; body: string }[] = [
  {
    title: "Two dreams, one page",
    body: "Everyone sees the same page of dream fragments. Some belong to Sun's dream, some to Moon's, and a few are strays that belong to nobody.",
  },
  {
    title: "The Dreamer remembers",
    body: "Each team has a Dreamer who can see which fragments are theirs. On their turn they give one word and a number. For “forest 3”, look for three pictures linked by forest.",
  },
  {
    title: "Friends agree, then lock in",
    body: "The Dreamer's Friends talk it through and tap the fragment they mean. When all of them point at the same one, it locks in after a short countdown.",
  },
  {
    title: "Recover the whole dream",
    body: "A fragment of your own goes into your journal and you may guess again, up to one more than the number. A stray or rival fragment ends your turn. A rival fragment also goes to the other team. The first team to recover its whole dream wins.",
  },
];

export function HowToPlay() {
  return (
    <ol className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
      {STEPS.map((step, index) => (
        <li key={step.title} className="flex gap-4">
          <span className="font-serif text-3xl leading-none text-violet/60" aria-hidden="true">
            {index + 1}
          </span>
          <div>
            <h3 className="font-serif text-lg text-indigo">{step.title}</h3>
            <p className="mt-1 text-[0.95rem] leading-relaxed text-muted">{step.body}</p>
          </div>
        </li>
      ))}
      <li className="rounded-2xl bg-rose-100 p-4 text-rose-950 sm:col-span-2">
        <strong>Beware the Nightmare.</strong> One fragment hides a Nightmare. Lock it in and your team instantly loses.
      </li>
    </ol>
  );
}
