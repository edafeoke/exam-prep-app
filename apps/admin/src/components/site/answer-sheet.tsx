const rows = [
  { subject: 'Algebra', pick: 2 },
  { subject: 'Sequences', pick: 1 },
  { subject: 'Geometry', pick: 3 },
  { subject: 'Statistics', pick: 0 },
  { subject: 'Indices', pick: 2 },
];
const letters = ['A', 'B', 'C', 'D'];

/**
 * An answer sheet that fills itself in, then gets its mark. It stands for
 * the timed mocks and the worked marking in the app.
 */
export function AnswerSheet() {
  return (
    <figure
      aria-label="A mock exam answer sheet, scored 5 out of 5"
      className="ruled relative w-full max-w-[22rem] rounded-[1.4rem] border border-noble-line bg-noble-paper px-6 pb-7 pt-6 shadow-[0_30px_60px_-34px_rgb(24_48_37/0.55)]"
    >
      <div className="flex items-baseline justify-between pl-14">
        <p className="font-serif text-lg italic text-noble-ink">
          Mock · Mathematics
        </p>
        <p className="text-xs font-semibold tracking-[0.18em] text-noble-muted">
          12:00
        </p>
      </div>
      <ol className="mt-5 flex flex-col gap-[0.85rem]">
        {rows.map((row, index) => (
          <li key={row.subject} className="flex items-center gap-3">
            <span className="w-11 text-right font-serif text-base text-[rgb(201_77_61/0.85)]">
              Q{index + 1}.
            </span>
            <span className="ml-3 flex gap-2">
              {letters.map((letter, option) => (
                <span
                  key={letter}
                  className="relative flex size-7 items-center justify-center rounded-full border border-noble-ink/30 text-[0.7rem] font-semibold text-noble-muted"
                >
                  {letter}
                  {option === row.pick && (
                    <span
                      aria-hidden
                      className="bubble-fill absolute inset-[3px] rounded-full bg-noble-ink"
                      style={{ '--delay': `${700 + index * 260}ms` } as React.CSSProperties}
                    />
                  )}
                </span>
              ))}
            </span>
            <span className="ml-auto text-xs text-noble-muted">
              {row.subject}
            </span>
          </li>
        ))}
      </ol>
      <div
        aria-hidden
        className="score-stamp absolute -right-5 -top-6 flex size-24 flex-col items-center justify-center rounded-full border-[3px] border-noble-gold-deep bg-noble-gold font-serif text-noble-ink shadow-lg"
        style={{ '--delay': '2200ms' } as React.CSSProperties}
      >
        <span className="text-3xl font-semibold leading-none">5/5</span>
        <span className="mt-1 text-[0.6rem] font-sans font-bold tracking-[0.2em]">
          EXCELLENT
        </span>
      </div>
    </figure>
  );
}
