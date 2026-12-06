/**
 * A drawing of the app's Home screen (streak, today's practice, quick
 * links), so the page shows the real product rather than stock art.
 */
export function PhonePreview() {
  return (
    <div
      role="img"
      aria-label="The Exam Noble app's Home screen, showing a 12-day study streak and today's practice"
      className="relative w-[15.5rem] rounded-[2.6rem] border-[7px] border-noble-ink bg-noble-ink shadow-[0_40px_70px_-30px_rgb(24_48_37/0.7)]"
    >
      <div className="overflow-hidden rounded-[2.05rem] bg-noble-cream">
        <div className="bg-noble px-4 pb-6 pt-7 text-noble-paper">
          <div className="mx-auto mb-4 h-4 w-20 rounded-full bg-noble-ink" />
          <p className="text-[0.6rem] font-bold tracking-[0.2em] text-noble-gold">
            EXAM NOBLE
          </p>
          <p className="mt-1 text-[0.7rem] opacity-80">Good evening,</p>
          <p className="font-serif text-lg leading-tight">Ready to study? 👋</p>
          <span className="mt-2 inline-flex rounded-full bg-noble-deep px-2.5 py-1 text-[0.6rem] font-semibold">
            🎓 Senior WAEC
          </span>
        </div>
        <div className="-mt-3 flex flex-col gap-2.5 px-3 pb-6">
          <div className="flex items-center gap-3 rounded-2xl bg-noble-paper p-3 shadow-sm">
            <span className="flex size-10 items-center justify-center rounded-full bg-[#FFF1D1] text-xl">
              🔥
            </span>
            <div>
              <p className="whitespace-nowrap font-serif text-xl leading-none text-noble-ink">
                12 days
              </p>
              <p className="mt-1 whitespace-nowrap text-[0.6rem] text-noble-muted">
                Done today ✓
              </p>
            </div>
            <div className="ml-auto flex flex-col gap-1">
              {[7, 30, 100].map((badge, index) => (
                <span
                  key={badge}
                  className={
                    index === 0
                      ? 'rounded-full bg-noble-gold px-1.5 py-0.5 text-[0.55rem] font-bold text-noble-ink'
                      : 'rounded-full border border-noble-line px-1.5 py-0.5 text-[0.55rem] font-bold text-noble-muted'
                  }
                >
                  {badge}
                </span>
              ))}
            </div>
          </div>
          <div className="rounded-2xl bg-noble-paper p-3 shadow-sm">
            <p className="text-[0.55rem] font-bold tracking-[0.18em] text-noble">
              TODAY’S PRACTICE
            </p>
            <p className="mt-1 text-[0.72rem] font-semibold text-noble-ink">
              Solve 3(2x − 1) = 4x + 9
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {['x = 3', 'x = 4', 'x = 6', 'x = 12'].map((option) => (
                <span
                  key={option}
                  className={
                    option === 'x = 6'
                      ? 'rounded-lg border border-noble bg-noble-pale px-2 py-1.5 text-[0.62rem] font-semibold text-noble'
                      : 'rounded-lg border border-noble-line px-2 py-1.5 text-[0.62rem] text-noble-muted'
                  }
                >
                  {option}
                </span>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-noble px-3 py-3 text-noble-paper">
              <p className="text-[0.65rem] font-bold">Mock exam</p>
              <p className="text-[0.55rem] opacity-80">12 minutes</p>
            </div>
            <div className="rounded-2xl bg-noble-gold px-3 py-3 text-noble-ink">
              <p className="text-[0.65rem] font-bold">Challenge</p>
              <p className="text-[0.55rem] opacity-80">Beat a friend</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
