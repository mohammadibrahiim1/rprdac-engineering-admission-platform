import { useState } from "react";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Pencil,
  Play,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useRenameLibraryVideoMutation,
  useRetryVideoConversionMutation,
  useSetLibraryCourseVideosMutation,
} from "../services/courseLibraryApi";
import {
  activeUploadVideoIds,
  useVideoUploads,
} from "../hooks/useVideoUploads";
import type { CourseDetail, CourseVideo } from "../types/courseLibrary.types";
import { errorMessage, formatDuration } from "../utils/format";
import VideoStatusBadge from "./VideoStatusBadge";

interface Props {
  course: CourseDetail;
  selected: Set<string>;
  onSelectedChange: (next: Set<string>) => void;
  onPreview: (videoId: string) => void;
}

function TitleEditor({
  video,
  onDone,
}: {
  video: CourseVideo;
  onDone: () => void;
}) {
  const [title, setTitle] = useState(video.title);
  const [rename, { isLoading }] = useRenameLibraryVideoMutation();

  const save = async () => {
    const next = title.trim();
    if (!next || next === video.title) return onDone();
    try {
      await rename({ id: video._id, title: next }).unwrap();
      toast.success("Video renamed in every course that uses it.");
      onDone();
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't rename the video."));
    }
  };

  return (
    <form
      className="space-y-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="flex items-center gap-2">
        <Input
          autoFocus
          aria-label="Video name"
          value={title}
          maxLength={200}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && onDone()}
          className="h-9 min-w-0 flex-1 rounded-lg"
        />
        <Button type="submit" size="sm" disabled={isLoading || !title.trim()}>
          <Check /> {isLoading ? "Saving…" : "Save"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
      <p className="text-xs text-slate-500">
        The new name shows in every course that uses this video. Enter to save,
        Esc to cancel.
      </p>
    </form>
  );
}

export default function CourseVideoList({
  course,
  selected,
  onSelectedChange,
  onPreview,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [setVideos, { isLoading: isSaving }] =
    useSetLibraryCourseVideosMutation();
  const [retry, { isLoading: isRetrying }] = useRetryVideoConversionMutation();
  const uploadingHere = activeUploadVideoIds(useVideoUploads());

  const ids = course.videos.map((v) => v._id);
  const allSelected = ids.length > 0 && ids.every((id) => selected.has(id));

  const saveOrder = async (videoIds: string[], success?: string) => {
    try {
      await setVideos({ id: course._id, videoIds }).unwrap();
      if (success) toast.success(success);
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't save the video list."));
    }
  };

  const move = (index: number, by: -1 | 1) => {
    const next = [...ids];
    const target = index + by;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    void saveOrder(next);
  };

  const remove = (video: CourseVideo) => {
    if (
      !window.confirm(
        `Remove "${video.title}" from this course? The video stays in the library.`,
      )
    ) {
      return;
    }
    const next = new Set(selected);
    next.delete(video._id);
    onSelectedChange(next);
    void saveOrder(
      ids.filter((id) => id !== video._id),
      "Removed from the course.",
    );
  };

  const retryVideo = async (video: CourseVideo) => {
    try {
      await retry(video._id).unwrap();
      toast.success("Converting again.");
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't start converting again."));
    }
  };

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectedChange(next);
  };

  if (course.videos.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
        No videos yet. Upload new ones above, or add videos already in the
        library.
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            <th className="w-10 px-3 py-2">
              <input
                type="checkbox"
                aria-label="Select all videos"
                className="size-4 rounded border-slate-300"
                checked={allSelected}
                onChange={() =>
                  onSelectedChange(allSelected ? new Set() : new Set(ids))
                }
              />
            </th>
            <th className="w-10 px-1 py-2">#</th>
            <th className="w-full px-3 py-2">Video</th>
            <th className="w-px whitespace-nowrap px-3 py-2">Status</th>
            <th className="w-px whitespace-nowrap px-3 py-2 text-right">
              Length
            </th>
            <th className="w-px whitespace-nowrap px-3 py-2 text-right">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {course.videos.map((video, index) => {
            const stalled =
              video.status === "uploading" && !uploadingHere.has(video._id);
            return (
              <tr key={video._id} className="align-middle hover:bg-slate-50/60">
                <td className="px-3 py-2">
                  <input
                    type="checkbox"
                    aria-label={`Select ${video.title}`}
                    className="size-4 rounded border-slate-300"
                    checked={selected.has(video._id)}
                    onChange={() => toggle(video._id)}
                  />
                </td>
                <td className="px-1 py-2 text-xs tabular-nums text-slate-400">
                  {index + 1}
                </td>
                {editingId === video._id ? (
                  // While renaming, the editor takes the rest of the row.
                  <td colSpan={4} className="px-3 py-2">
                    <TitleEditor
                      video={video}
                      onDone={() => setEditingId(null)}
                    />
                  </td>
                ) : (
                  <>
                    <td className="w-full max-w-0 px-3 py-2">
                      <p
                        className="truncate font-medium text-slate-800"
                        title={video.title}
                      >
                        {video.title}
                      </p>
                      {stalled && (
                        <p className="text-xs text-amber-700">
                          Not being uploaded from this tab. If nobody else is
                          uploading it, remove it and upload the file again.
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <VideoStatusBadge
                        status={video.status}
                        stalled={stalled}
                      />
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right text-xs tabular-nums text-slate-500">
                      {video.status === "ready"
                        ? formatDuration(video.durationSeconds)
                        : "—"}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-0.5">
                        {video.status === "ready" && (
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label="Preview"
                            title="Preview"
                            onClick={() => onPreview(video._id)}
                          >
                            <Play />
                          </Button>
                        )}
                        {video.status === "failed" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isRetrying}
                            onClick={() => void retryVideo(video)}
                          >
                            <RotateCcw /> Retry
                          </Button>
                        )}
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Rename"
                          title="Rename"
                          onClick={() => setEditingId(video._id)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Move up"
                          title="Move up"
                          disabled={isSaving || index === 0}
                          onClick={() => move(index, -1)}
                        >
                          <ArrowUp />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Move down"
                          title="Move down"
                          disabled={
                            isSaving || index === course.videos.length - 1
                          }
                          onClick={() => move(index, 1)}
                        >
                          <ArrowDown />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Remove from course"
                          title="Remove from course"
                          disabled={isSaving}
                          onClick={() => remove(video)}
                        >
                          <Trash2 className="text-rose-600" />
                        </Button>
                      </div>
                    </td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
