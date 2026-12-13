export function LoadingSkeleton({ cards = 4 }) {
  return (
    <div className="flex flex-col gap-gutter-lg animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="h-10 w-64 rounded bg-light-surface-container-high" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        {Array.from({ length: cards }).map((_, idx) => (
          <div
            key={idx}
            className="h-28 rounded-md bg-light-surface border border-light-outline-variant p-gutter-lg flex flex-col justify-between"
          >
            <div className="h-4 w-32 rounded bg-light-surface-container" />
            <div className="h-8 w-20 rounded bg-light-surface-container-high" />
          </div>
        ))}
      </div>
      <div className="h-64 rounded-md bg-light-surface border border-light-outline-variant" />
    </div>
  )
}
