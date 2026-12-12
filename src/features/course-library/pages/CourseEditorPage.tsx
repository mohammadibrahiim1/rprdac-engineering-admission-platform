import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Library, Layers, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  useDeleteLibraryCourseMutation,
  useGetLibraryCourseQuery,
} from "../services/courseLibraryApi";
import { errorMessage, formatTaka, formatTotalLength } from "../utils/format";
import { COURSE_LIBRARY_PATH } from "../routes";
import AddFromLibraryDialog from "../components/AddFromLibraryDialog";
import CourseDetailsForm from "../components/CourseDetailsForm";
import CourseVideoList from "../components/CourseVideoList";
import NewCourseDialog from "../components/NewCourseDialog";
import UploadDropzone from "../components/UploadDropzone";
import VideoPreviewDialog from "../components/VideoPreviewDialog";

const card = "rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs";

export default function CourseEditorPage() {
  const { courseId = "" } = useParams();
  const navigate = useNavigate();
  const [pollMs, setPollMs] = useState(0);
  const { data, error, isLoading } = useGetLibraryCourseQuery(courseId, {
    skip: !courseId,
    pollingInterval: pollMs,
  });
  const course = data?.data;

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [addingFromLibrary, setAddingFromLibrary] = useState(false);
  const [creatingSmall, setCreatingSmall] = useState(false);
  const [deleteCourse, { isLoading: isDeleting }] =
    useDeleteLibraryCourseMutation();

  // Refresh every 10 s while videos upload or convert, so statuses move on their own.
  const busy = !!course?.videos.some(
    (v) => v.status === "uploading" || v.status === "processing",
  );
  useEffect(() => setPollMs(busy ? 10_000 : 0), [busy]);

  // Forget ticks for videos no longer in the course; new course, fresh ticks.
  useEffect(() => setSelected(new Set()), [courseId]);
  useEffect(() => {
    if (!course) return;
    const present = new Set(course.videos.map((v) => v._id));
    setSelected((prev) => {
      const next = new Set([...prev].filter((id) => present.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [course]);

  if (isLoading) {
    return (
      <p className="p-10 text-center text-sm text-slate-500">Loading course…</p>
    );
  }
  if (error || !course) {
    return (
      <div className="mx-auto max-w-3xl space-y-3 p-8">
        <p className="text-sm text-rose-600">
          {errorMessage(error, "Couldn't load this course.")}
        </p>
        <Link
          to={COURSE_LIBRARY_PATH}
          className="text-sm font-medium text-blue-700"
        >
          Back to courses
        </Link>
      </div>
    );
  }

  // In play order, so the small course keeps the same order.
  const selectedInOrder = course.videos
    .map((v) => v._id)
    .filter((id) => selected.has(id));

  const remove = async () => {
    if (
      !window.confirm(
        `Delete "${course.title}"? Its videos stay in the library. Students who were given this course lose it.`,
      )
    ) {
      return;
    }
    try {
      await deleteCourse(course._id).unwrap();
      toast.success("Course deleted.");
      navigate(COURSE_LIBRARY_PATH);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't delete the course."));
    }
  };

  const { givenByAdmin, bought } = course.accessCounts;

  return (
    <div className="min-h-screen bg-[#fafafa] text-slate-800 antialiased">
      <div className="mx-auto max-w-7xl space-y-5 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <Link
              to={COURSE_LIBRARY_PATH}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-blue-700"
            >
              <ArrowLeft className="size-3.5" /> All courses
            </Link>
            <h1 className="text-xl font-bold text-slate-900">{course.title}</h1>
            <p className="text-xs text-slate-500">
              {formatTaka(course.price)} · {course.videoCount} ready video
              {course.videoCount === 1 ? "" : "s"}
              {course.videoCount > 0 &&
                ` · ${formatTotalLength(course.totalDurationSeconds)}`}
              {" · "}
              {course.isPublished ? "Published" : "Hidden from students"}
              {(givenByAdmin > 0 || bought > 0) &&
                ` · ${bought} bought, ${givenByAdmin} given by admin`}
            </p>
          </div>
          <Button
            variant="destructive"
            disabled={isDeleting}
            onClick={() => void remove()}
            title={
              bought > 0
                ? "Bought courses can't be deleted; unpublish instead"
                : undefined
            }
          >
            <Trash2 /> Delete course
          </Button>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <section className={card}>
            <h2 className="mb-4 text-sm font-bold text-slate-900">Details</h2>
            <CourseDetailsForm course={course} />
          </section>

          <section className={`${card} space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Videos{" "}
                <span className="font-normal text-slate-400">
                  ({course.videos.length})
                </span>
              </h2>
              <div className="flex flex-wrap gap-2">
                {selectedInOrder.length > 0 && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setCreatingSmall(true)}
                  >
                    <Layers /> Create small course ({selectedInOrder.length})
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setAddingFromLibrary(true)}
                >
                  <Library /> Add from library
                </Button>
              </div>
            </div>

            <UploadDropzone courseId={course._id} />

            <CourseVideoList
              course={course}
              selected={selected}
              onSelectedChange={setSelected}
              onPreview={setPreviewId}
            />
            <p className="text-xs text-slate-500">
              Students see videos in this order. Only Ready videos are shown to
              them. Tick videos to make a smaller course from them.
            </p>
          </section>
        </div>
      </div>

      <AddFromLibraryDialog
        open={addingFromLibrary}
        onClose={() => setAddingFromLibrary(false)}
        course={course}
      />
      <NewCourseDialog
        open={creatingSmall}
        onClose={() => setCreatingSmall(false)}
        videoIds={selectedInOrder}
      />
      <VideoPreviewDialog
        videoId={previewId}
        onClose={() => setPreviewId(null)}
      />
    </div>
  );
}
