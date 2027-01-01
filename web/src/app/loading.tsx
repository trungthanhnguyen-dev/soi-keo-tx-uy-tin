export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Đang tải dữ liệu">
      <section className="hero-band bg-[var(--bg-header)]">
        <div className="page-shell pb-0 pt-7 md:pt-8">
          <div className="h-9 w-48 animate-pulse rounded bg-white/10 md:h-11 md:w-64" />
          <div className="mt-6 grid grid-cols-7 gap-1.5 md:gap-2">
            {Array.from({ length: 7 }).map((_, idx) => (
              <div
                key={idx}
                className={`h-[52px] rounded-t-lg md:h-[46px] ${
                  idx === 3 ? "bg-[var(--bg-page)]" : "bg-black/25"
                }`}
              />
            ))}
          </div>
        </div>
      </section>

      <div className="page-shell space-y-4 pb-4 pt-6">
        <div className="h-5 w-60 animate-pulse rounded bg-[var(--bg-surface)]" />
        <div className="surface-card overflow-hidden">
          <div className="h-12 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]" />
          <div className="divide-y divide-[var(--border-subtle)]">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-[60px] animate-pulse bg-[var(--bg-surface)]"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
