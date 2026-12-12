import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useListLibraryCoursesQuery } from "../services/courseLibraryApi";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { errorMessage, formatTaka, formatTotalLength } from "../utils/format";
import { courseEditorPath } from "../routes";
import NewCourseDialog from "../components/NewCourseDialog";
import UploadDropzone from "../components/UploadDropzone";
import VideoLibraryTable from "../components/VideoLibraryTable";
import VideoPreviewDialog from "../components/VideoPreviewDialog";
import DownloadAlertsTab from "../components/alerts/DownloadAlertsTab";

type Tab = "courses" | "videos" | "alerts";
type PublishedFilter = "" | "true" | "false";
const PAGE_SIZE = 25;

function CoursesTab() {
  const [search, setSearch] = useState("");
  const [published, setPublished] = useState<PublishedFilter>("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const q = useDebouncedValue(search.trim(), 300);
  useEffect(() => setPage(1), [q, published]);

  const { data, isLoading, isFetching, error } = useListLibraryCoursesQuery({
    q,
    page,
    limit: PAGE_SIZE,
    ...(published ? { published } : {}),
  });
  const courses = data?.data ?? [];
  const totalPages = data?.meta.totalPages ?? 1;

  return (
    <>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/60 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              className="sm:w-80"
              placeholder="Search by course name or tag"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="flex gap-1">
              {(
                [
                  ["", "All"],
                  ["true", "Published"],
                  ["false", "Hidden"],
                ] as const
              ).map(([value, label]) => (
                <Button
                  key={label}
                  size="xs"
                  variant={published === value ? "default" : "outline"}
                  onClick={() => setPublished(value)}
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>
          <Button onClick={() => setCreating(true)}>
            <Plus /> New course
          </Button>
        </div>

        {error ? (
          <p className="p-4 text-sm text-rose-600">
            {errorMessage(error, "Couldn't load courses.")}
          </p>
        ) : isLoading ? (
          <p className="p-8 text-center text-sm text-slate-500">Loading…</p>
        ) : courses.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            {q || published
              ? "No courses match."
              : "No courses yet. Click New course to make the first one."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2">Course</th>
                  <th className="px-4 py-2 text-right">Price</th>
                  <th className="px-4 py-2">Free for</th>
                  <th className="px-4 py-2 text-right">Ready videos</th>
                  <th className="px-4 py-2">Status</th>
                  <th className="px-4 py-2">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {courses.map((course) => (
                  <tr key={course._id} className="hover:bg-slate-50/60">
                    <td className="max-w-96 px-4 py-2.5">
                      <Link
                        to={courseEditorPath(course._id)}
                        className="block truncate font-semibold text-slate-800 hover:text-blue-700"
                      >
                        {course.title}
                      </Link>
                      {course.tags.length > 0 && (
                        <p className="truncate text-xs text-slate-400">
                          {course.tags.join(" · ")}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-700">
                      {formatTaka(course.price)}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">
                      {course.allDepartments
                        ? "All departments"
                        : course.departments.join(", ") || "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs tabular-nums text-slate-600">
                      {course.videoCount}
                      {course.videoCount > 0 &&
                        ` · ${formatTotalLength(course.totalDurationSeconds)}`}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
                          course.isPublished
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                            : "bg-slate-100 text-slate-600 ring-slate-200",
                        )}
                      >
                        {course.isPublished ? "Published" : "Hidden"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-500">
                      {formatDistanceToNow(new Date(course.updatedAt), {
                        addSuffix: true,
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
            <span>
              Page {page} of {totalPages} · {data?.meta.total} courses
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
      <NewCourseDialog open={creating} onClose={() => setCreating(false)} />
    </>
  );
}

function VideosTab() {
  const [previewId, setPreviewId] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <UploadDropzone courseId={null} />
      <VideoLibraryTable onPreview={setPreviewId} />
      <VideoPreviewDialog
        videoId={previewId}
        onClose={() => setPreviewId(null)}
      />
    </div>
  );
}

export default function CourseLibraryPage() {
  const [params, setParams] = useSearchParams();
  const tabParam = params.get("tab");
  const tab: Tab =
    tabParam === "videos" || tabParam === "alerts" ? tabParam : "courses";

  return (
    <div className="min-h-screen bg-[#fafafa] text-slate-800 antialiased">
      <div className="mx-auto max-w-7xl space-y-5 p-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Video courses</h1>
          <p className="text-sm text-slate-500">
            A course is a priced list of videos. Videos live in one library and
            can be used in many courses.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          {(
            [
              ["courses", "Courses"],
              ["videos", "Video library"],
              ["alerts", "Download alerts"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() =>
                setParams(value === "courses" ? {} : { tab: value })
              }
              className={cn(
                "rounded-lg px-4 py-1.5 text-sm font-medium transition",
                tab === value
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "courses" ? (
          <CoursesTab />
        ) : tab === "videos" ? (
          <VideosTab />
        ) : (
          <DownloadAlertsTab />
        )}
      </div>
    </div>
  );
}
