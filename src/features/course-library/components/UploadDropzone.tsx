import { useRef, useState, type DragEvent } from "react";
import { toast } from "sonner";
import { RotateCcw, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ACCEPTED_VIDEO_TYPES,
  addUploads,
  cancelUpload,
  clearFinishedUploads,
  retryUpload,
  useVideoUploads,
  type UploadItem,
} from "../hooks/useVideoUploads";
import { formatBytes } from "../utils/format";

interface Props {
  /** Upload into this course, or only into the library when null. */
  courseId: string | null;
}

const STATE_TEXT: Record<UploadItem["state"], string> = {
  waiting: "Waiting",
  uploading: "Uploading",
  done: "Uploaded, converting now",
  failed: "Failed",
  cancelled: "Cancelled",
};

export default function UploadDropzone({ courseId }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const uploads = useVideoUploads().filter((u) => u.courseId === courseId);
  const anyActive = uploads.some(
    (u) => u.state === "waiting" || u.state === "uploading",
  );
  const anyFinished = uploads.some(
    (u) => u.state !== "waiting" && u.state !== "uploading",
  );

  const add = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    for (const message of addUploads(Array.from(files), courseId)) {
      toast.error(message);
    }
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    add(event.dataTransfer.files);
  };

  return (
    <div className="space-y-3">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-6 text-center transition",
          dragging
            ? "border-blue-500 bg-blue-50"
            : "border-slate-200 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/40",
        )}
      >
        <UploadCloud className="size-6 text-slate-400" />
        <p className="text-sm font-semibold text-slate-700">
          Drop lecture videos here, or click to choose
        </p>
        <p className="text-xs text-slate-500">
          MP4, MOV, MKV or WebM, up to 12 GB each. Keep this tab open until the
          upload finishes; converting carries on by itself after that.
        </p>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_VIDEO_TYPES}
          multiple
          hidden
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {uploads.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2">
            <p className="text-xs font-semibold text-slate-600">
              {anyActive ? "Uploading — keep this tab open" : "Uploads"}
            </p>
            {anyFinished && (
              <Button variant="ghost" size="xs" onClick={clearFinishedUploads}>
                Clear finished
              </Button>
            )}
          </div>
          <ul className="divide-y divide-slate-100">
            {uploads.map((u) => {
              const percent = u.sizeBytes
                ? Math.floor((u.uploadedBytes / u.sizeBytes) * 100)
                : 0;
              return (
                <li key={u.id} className="px-4 py-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {u.fileName}
                      </p>
                      <p
                        className={cn(
                          "text-xs",
                          u.state === "failed"
                            ? "text-rose-600"
                            : "text-slate-500",
                        )}
                      >
                        {STATE_TEXT[u.state]}
                        {u.state === "uploading" &&
                          ` · ${percent}% of ${formatBytes(u.sizeBytes)}`}
                        {u.error && ` · ${u.error}`}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      {(u.state === "failed" || u.state === "cancelled") && (
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => retryUpload(u.id)}
                        >
                          <RotateCcw /> Try again
                        </Button>
                      )}
                      {(u.state === "waiting" || u.state === "uploading") && (
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Cancel ${u.fileName}`}
                          onClick={() => cancelUpload(u.id)}
                        >
                          <X />
                        </Button>
                      )}
                    </div>
                  </div>
                  {u.state === "uploading" && (
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-[width]"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
