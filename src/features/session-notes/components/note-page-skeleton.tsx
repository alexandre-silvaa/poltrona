import { Skeleton } from "@/shared/components/ui/skeleton";

export function NotePageSkeleton() {
  return (
    <div className="space-y-6" aria-label="Carregando evolução">
      <div className="space-y-3">
        <Skeleton className="h-9 w-44" />
        <Skeleton className="h-9 w-80 max-w-full" />
        <Skeleton className="h-6 w-64 max-w-full" />
      </div>
      <Skeleton className="h-[60svh] w-full" />
    </div>
  );
}
