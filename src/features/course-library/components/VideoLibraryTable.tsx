import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Play, RotateCcw, Trash2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useDeleteLibraryVideoMutation,
  useListLibraryVideosQuery,
  useRetryVideoConversionMutation,
} from "../services/courseLibraryApi";
import {
  activeUploadVideoIds,
  useVideoUploads,
} from "../hooks/useVideoUploads";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import type { LibraryVideo, VideoStatus } from "../types/courseLibrary.types";
import { errorMessage, formatBytes, formatDuration } from "../utils/format";
import { courseEditorPath } from "../routes";
import VideoStatusBadge from "./VideoStatusBadge";

const PAGE_SIZE = 25;
const STATUS_FILTERS: { value: VideoStatus | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "ready", label: "Ready" },
  { value: "processing", label: "Processing" },
  { value: "uploading", label: "Uploading" },
  { value: "failed", label: "Failed" },
];

export default function VideoLibraryTable({
  onPreview,
}: {
  onPreview: (videoId: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<VideoStatus | "">("");
  const [page, setPage] = useState(1);
  const q = useDebouncedValue(search.trim(), 300);
  useEffect(() => setPage(1), [q, status]);

  const uploadingHere = activeUploadVideoIds(useVideoUploads());
  const [pollMs, setPollMs] = useState(0);
  const { data, isLoading, isFetching, error } = useListLibraryVideosQuery(
    { q, page, limit: PAGE_SIZE, ...(status ? { status } : {}) },
    { pollingInterval: pollMs },
  );
  const videos = data?.data ?? [];
  const totalPages = data?.meta.totalPages ?? 1;

  // Refresh every 15 s while something on this page is converting.
  const converting = videos.some((v) => v.status === "processing");
  useEffect(() => setPollMs(converting ? 15_000 : 0), [converting]);

  const [deleteVideo, { isLoading: isDeleting }] =
    useDeleteLibraryVideoMutation();
  const [retry, { isLoading: isRetrying }] = useRetryVideoConversionMutation();

  const remove = async (video: LibraryVideo) => {
    if (!window.confirm(`Delete "${video.title}" and its files for good?`))
      return;
    try {
      await deleteVideo(video._id).unwrap();
      toast.success("Video deleted.");
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't delete the video."));
    }
  };

  const retryVideo = async (video: LibraryVideo) => {
    try {
      await retry(video._id).unwrap();
      toast.success("Converting again.");
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't start converting again."));
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/60 p-3 sm:flex-row sm:items-center sm:justify-between">
        <Input
          className="sm:w-80"
          placeholder="Search videos by name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="flex flex-wrap gap-1">
          {STATUS_FILTERS.map((f) => (
            <Button
              key={f.label}
              size="xs"
              variant={status === f.value ? "default" : "outline"}
              onClick={() => setStatus(f.value)}
            >
              {f.label}
            </Button>
          ))}
        </div>
      </div>

      {error ? (
        <p className="p-4 text-sm text-rose-600">
          {errorMessage(error, "Couldn't load the video library.")}
        </p>
      ) : isLoading ? (
        <p className="p-8 text-center text-sm text-slate-500">Loading…</p>
      ) : videos.length === 0 ? (
        <p className="p-8 text-center text-sm text-slate-500">
          {q || status
            ? "No videos match."
            : "No videos yet. Upload some above."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-3 py-2">Video</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Length</th>
                <th className="px-3 py-2 text-right">Size</th>
                <th className="px-3 py-2">Used in</th>
                <th className="px-3 py-2">Added</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {videos.map((video) => {
                const stalled =
                  video.status === "uploading" && !uploadingHere.has(video._id);
                return (
                  <tr
                    key={video._id}
                    className="align-middle hover:bg-slate-50/60"
                  >
                    <td className="max-w-72 px-3 py-2">
                      <p
                        className="truncate font-medium text-slate-800"
                        title={video.title}
                      >
                        {video.title}
                      </p>
                      <p
                        className="truncate text-xs text-slate-400"
                        title={video.originalFileName}
                      >
                        {video.originalFileName}
                      </p>
                      {video.status === "failed" && video.failureReason && (
                        <p className="text-xs text-rose-600">
                          {video.failureReason}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <VideoStatusBadge
                        status={video.status}
                        stalled={stalled}
                      />
                    </td>
                    <td className="px-3 py-2 text-right text-xs tabular-nums text-slate-500">
                      {video.status === "ready"
                        ? formatDuration(video.durationSeconds)
                        : "—"}
                    </td>
                    <td className="px-3 py-2 text-right text-xs tabular-nums text-slate-500">
                      {video.fileSizeBytes
                        ? formatBytes(video.fileSizeBytes)
                        : "—"}
                    </td>
                    <td className="max-w-56 px-3 py-2 text-xs">
                      {video.courses.length === 0 ? (
                        <span className="text-slate-400">No course</span>
                      ) : (
                        <span className="flex flex-wrap gap-1">
                          {video.courses.map((c) => (
                            <Link
                              key={c._id}
                              to={courseEditorPath(c._id)}
                              className="truncate rounded bg-slate-100 px-1.5 py-0.5 text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                            >
                              {c.title}
                            </Link>
                          ))}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-500">
                      {formatDistanceToNow(new Date(video.createdAt), {
                        addSuffix: true,
                      })}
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
                          aria-label="Delete video"
                          title={
                            video.courses.length
                              ? "Remove it from its courses first"
                              : "Delete video"
                          }
                          disabled={isDeleting || video.courses.length > 0}
                          onClick={() => void remove(video)}
                        >
                          <Trash2 className="text-rose-600" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-100 px-3 py-2 text-xs text-slate-500">
          <span>
            Page {page} of {totalPages} · {data?.meta.total} videos
            {isFetching && " · refreshing…"}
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
    </div>
  );
}
