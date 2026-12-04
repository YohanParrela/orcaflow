import { Skeleton } from "@/components/ui/skeleton";
import { PageContainer } from "@/components/layout/page-header";

export default function Loading() {
  return (
    <PageContainer>
      <Skeleton className="h-8 w-40" />
      <Skeleton className="mt-2 mb-8 h-4 w-80" />
      <Skeleton className="mb-4 h-9 w-72" />
      <div className="grid gap-px overflow-hidden rounded-xl border">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-12 rounded-none" />
        ))}
      </div>
    </PageContainer>
  );
}
