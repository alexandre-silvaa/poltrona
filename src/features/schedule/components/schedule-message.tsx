import type { ReactNode } from "react";
import { RotateCw } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";

export function ScheduleMessage({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 px-5 py-6 text-base text-muted-foreground sm:px-6">
      <p>{children}</p>
      {action}
    </div>
  );
}

export function ScheduleError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert">
      <ScheduleMessage
        action={
          <Button variant="outline" onClick={onRetry}>
            <RotateCw />
            Tentar novamente
          </Button>
        }
      >
        Não foi possível carregar a agenda.
      </ScheduleMessage>
    </div>
  );
}

export function ScheduleSkeleton({ label }: { label: string }) {
  return (
    <div className="space-y-3 p-5 sm:px-6" aria-label={label}>
      <Skeleton className="h-6 w-64 max-w-full" />
      <Skeleton className="h-6 w-52 max-w-full" />
    </div>
  );
}
