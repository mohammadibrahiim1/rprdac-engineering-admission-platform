import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  useListLibraryVideosQuery,
  useSetLibraryCourseVideosMutation,
} from "../services/courseLibraryApi";
import type { CourseDetail } from "../types/courseLibrary.types";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { errorMessage, formatDuration } from "../utils/format";
import VideoStatusBadge from "./VideoStatusBadge";

interface Props {
  open: boolean;
  onClose: () => void;
  course: CourseDetail;
}

const PAGE_SIZE = 50;

export default function AddFromLibraryDialog({ open, onClose, course }: Props) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<string[]>([]);
  const q = useDebouncedValue(search.trim(), 300);
  const [setVideos, { isLoading: isSaving }] =
    useSetLibraryCourseVideosMutation();

  useEffect(() => {
    if (open) {
      setSearch("");
      setPicked([]);
      setPage(1);
    }
  }, [open]);
  useEffect(() => setPage(1), [q]);

  const { data, isFetching, error } = useListLibraryVideosQuery(
    { q, page, limit: PAGE_SIZE },
    { skip: !open },
  );
  const inCourse = new Set(course.videos.map((v) => v._id));
  const videos = (data?.data ?? []).filter((v) => !inCourse.has(v._id));
  const totalPages = data?.meta.totalPages ?? 1;

  const toggle = (id: string) =>
    setPicked((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );

  const add = async () => {
    try {
      await setVideos({
        id: course._id,
        videoIds: [...course.videos.map((v) => v._id), ...picked],
      }).unwrap();
      toast.success(
        `Added ${picked.length} video${picked.length === 1 ? "" : "s"}.`,
      );
      onClose();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't add the videos."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add videos from the library</DialogTitle>
          <DialogDescription>
            Videos are shared between courses, not copied. They go to the end of
            the list in the order you tick them.
          </DialogDescription>
        </DialogHeader>

        <Input
          placeholder="Search videos by name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="max-h-[50vh] overflow-y-auto rounded-xl border border-slate-200">
          {error ? (
            <p className="p-4 text-sm text-rose-600">
              {errorMessage(error, "Couldn't load the library.")}
            </p>
          ) : videos.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">
              {isFetching ? "Loading…" : "No other videos match."}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {videos.map((video) => {
                const order = picked.indexOf(video._id);
                return (
                  <li key={video._id}>
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-slate-50">
                      <input
                        type="checkbox"
                        className="size-4 rounded border-slate-300"
                        checked={order >= 0}
                        onChange={() => toggle(video._id)}
                      />
                      <span className="w-5 text-xs tabular-nums text-blue-600">
                        {order >= 0 ? order + 1 : ""}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-slate-800">
                          {video.title}
                        </span>
                        <span className="block truncate text-xs text-slate-500">
                          {video.courses.length
                            ? `In: ${video.courses.map((c) => c.title).join(", ")}`
                            : "Not in any course"}
                        </span>
                      </span>
                      <span className="text-xs tabular-nums text-slate-500">
                        {video.status === "ready"
                          ? formatDuration(video.durationSeconds)
                          : ""}
                      </span>
                      <VideoStatusBadge status={video.status} />
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-1">
              <Button
                size="xs"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <Button
                size="xs"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={picked.length === 0 || isSaving}
            onClick={() => void add()}
          >
            {isSaving ? "Adding…" : `Add ${picked.length || ""} to course`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
