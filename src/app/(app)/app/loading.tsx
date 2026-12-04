import { Skeleton } from "@/components/ui/skeleton";
import { PageContainer } from "@/components/layout/page-header";

export default function Loading() {
  return (
    <PageContainer>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="mt-2 mb-8 h-4 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
      <Skeleton className="mt-6 h-80" />
    </PageContainer>
  );
}
