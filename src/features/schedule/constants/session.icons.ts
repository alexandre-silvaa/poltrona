import { Check, Clock, Trash2, UserX, X, type LucideIcon } from "lucide-react";
import type { SessionStatus } from "@/shared/types/domain.enums";

export const SESSION_STATUS_ICONS: Record<SessionStatus, LucideIcon> = {
  SCHEDULED: Clock,
  DONE: Check,
  MISSED: UserX,
  CANCELED: X,
  DELETED: Trash2,
};
