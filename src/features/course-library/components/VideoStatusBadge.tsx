import { cn } from "@/lib/utils";
import type { VideoStatus } from "../types/courseLibrary.types";

const LOOK: Record<
  VideoStatus | "stalled",
  { label: string; className: string }
> = {
  uploading: {
    label: "Uploading",
    className: "bg-sky-50 text-sky-700 ring-sky-200",
  },
  stalled: {
    label: "Upload not finished",
    className: "bg-amber-50 text-amber-800 ring-amber-200",
  },
  processing: {
    label: "Processing",
    className: "bg-violet-50 text-violet-700 ring-violet-200",
  },
  ready: {
    label: "Ready",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  failed: {
    label: "Failed",
    className: "bg-rose-50 text-rose-700 ring-rose-200",
  },
};

interface Props {
  status: VideoStatus;
  /** "uploading" but no upload is running in this tab. */
  stalled?: boolean;
}

export default function VideoStatusBadge({ status, stalled = false }: Props) {
  const look = LOOK[status === "uploading" && stalled ? "stalled" : status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset whitespace-nowrap",
        look.className,
      )}
    >
      {status === "processing" && (
        <span className="size-1.5 animate-pulse rounded-full bg-violet-500" />
      )}
      {look.label}
    </span>
  );
}
