import { Skeleton } from '@/components/ui/skeleton';

export default function AdminPostsLoading() {
  return (
    <div>
      <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-9 w-20" />
      </div>
      <div className="flex flex-col gap-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border p-4 lg:flex-nowrap"
          >
            <Skeleton className="size-14 shrink-0 sm:size-20 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-5 w-64 max-w-full" />
              <Skeleton className="h-4 w-96 max-w-full" />
              <Skeleton className="h-3 w-48 max-w-full" />
            </div>
            <div className="flex w-full shrink-0 items-center justify-end gap-3 lg:w-auto">
              <Skeleton className="h-9 w-20" />
              <Skeleton className="h-14 w-14" />
              <Skeleton className="h-14 w-14" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
