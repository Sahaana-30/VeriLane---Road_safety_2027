export function CaseCardSkeleton() {
  return (
    <div className="vl-card rounded-sm overflow-hidden animate-pulse" aria-hidden="true">
      <div className="aspect-[4/3] bg-vl-surface-2" />
      <div className="p-5 space-y-3">
        <div className="h-3 w-24 rounded-sm bg-vl-surface-2" />
        <div className="h-5 w-4/5 rounded-sm bg-vl-surface-2" />
        <div className="h-3.5 w-3/5 rounded-sm bg-vl-surface-2" />
      </div>
    </div>
  );
}

export function MapListSkeleton() {
  return (
    <div className="divide-y divide-vl-border animate-pulse" aria-hidden="true">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="p-4 space-y-2.5">
          <div className="flex justify-between">
            <div className="h-3 w-24 rounded-sm bg-vl-surface-2" />
            <div className="h-3 w-16 rounded-sm bg-vl-surface-2" />
          </div>
          <div className="h-4 w-5/6 rounded-sm bg-vl-surface-2" />
          <div className="h-3 w-2/3 rounded-sm bg-vl-surface-2" />
        </div>
      ))}
    </div>
  );
}

export function CaseDetailSkeleton() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-6 animate-pulse w-full" aria-hidden="true">
      <div className="h-4 w-24 rounded-sm bg-vl-surface-2" />
      <div className="h-10 w-3/4 rounded-sm bg-vl-surface-2" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="aspect-[16/10] rounded-sm bg-vl-surface-2" />
          <div className="h-40 rounded-sm bg-vl-surface-2" />
        </div>
        <div className="space-y-6">
          <div className="h-56 rounded-sm bg-vl-surface-2" />
          <div className="h-48 rounded-sm bg-vl-surface-2" />
        </div>
      </div>
    </div>
  );
}
