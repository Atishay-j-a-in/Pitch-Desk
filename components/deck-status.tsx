import { AlertCircle, Check, Clock3, LoaderCircle } from "lucide-react";
import type { DeckStatus } from "@/lib/deck-types";

const statusDetails: Record<
  DeckStatus,
  { label: string; className: string; Icon: typeof Clock3 }
> = {
  PENDING: {
    label: "Queued",
    className: "status-pending",
    Icon: Clock3,
  },
  GENERATING: {
    label: "Building",
    className: "status-generating",
    Icon: LoaderCircle,
  },
  COMPLETE: {
    label: "Ready to review",
    className: "status-complete",
    Icon: Check,
  },
  FAILED: {
    label: "Needs attention",
    className: "status-failed",
    Icon: AlertCircle,
  },
};

export function DeckStatusMark({ status }: { status: DeckStatus }) {
  const { label, className, Icon } = statusDetails[status];

  return (
    <span className={`status-mark ${className}`}>
      <Icon aria-hidden="true" size={14} strokeWidth={2} />
      {label}
    </span>
  );
}
