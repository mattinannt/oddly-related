const STEPS: { title: string; body: string }[] = [
  {
    title: "Two dreams, one page",
    body: "Everyone sees the same page of dream fragments. Some belong to Sun's dream, some to Moon's, and a few are strays that belong to nobody.",
  },
  {
    title: "The Dreamer remembers",
    body: "Each team has a Dreamer who can see which fragments are theirs. On their turn they give one word and a number: the word links their fragments, the number says how many.",
  },
  {
    title: "Friends agree, then lock in",
    body: "The Dreamer's Friends talk it through and tap the fragment they mean. When all of them point at the same one, it locks in after a short countdown.",
  },
  {
    title: "Recover the whole dream",
    body: "A fragment of your own goes into your journal and you may guess again, up to one more than the number. A stray or a rival fragment ends your turn. The first team to recover its whole dream wins.",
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
    </ol>
  );
}
