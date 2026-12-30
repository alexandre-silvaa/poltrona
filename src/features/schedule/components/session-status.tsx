import { cn } from "@/shared/lib/utils";
import type { SessionStatus } from "@/shared/types/domain.enums";
import { SESSION_STATUS_ICONS } from "../constants/session.icons";
import { SESSION_STATUS_LABELS } from "../constants/session.labels";

const STATUS_COLORS: Record<SessionStatus, string> = {
  SCHEDULED: "text-muted-foreground",
  DONE: "text-success",
  MISSED: "text-danger",
  CANCELED: "text-muted-foreground",
  DELETED: "text-muted-foreground",
};

export function SessionStatusText({ status }: { status: SessionStatus }) {
  const Icon = SESSION_STATUS_ICONS[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-medium", STATUS_COLORS[status])}>
      <Icon aria-hidden className="size-4 shrink-0" />
      {SESSION_STATUS_LABELS[status]}
    </span>
  );
}
