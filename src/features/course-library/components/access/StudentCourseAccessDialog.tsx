import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useGetStudentCourseAccessQuery,
  useGiveCourseAccessMutation,
  useRemoveCourseAccessMutation,
  type StudentCourseAccess,
} from "../../services/accessApi";
import { errorMessage, formatTaka } from "../../utils/format";

export interface AccessStudent {
  _id: string;
  name: string;
  studentId?: string;
}

interface Props {
  student: AccessStudent | null;
  onClose: () => void;
}

const CAN_WATCH_STATUSES = ["active", "approved"];

/** One line saying whether, and why, the student can watch the course. */
function accessLabel(
  course: StudentCourseAccess,
  studentCanWatch: boolean,
): { text: string; tone: string } {
  if (course.bought) {
    return { text: "Bought", tone: "bg-emerald-50 text-emerald-700" };
  }
  if (course.canWatch === "admin") {
    return { text: "Given by admin", tone: "bg-blue-50 text-blue-700" };
  }
  if (course.canWatch === "department") {
    return {
      text: course.givenByAdmin
        ? "Free for their department (also given by admin)"
        : "Free for their department",
      tone: "bg-sky-50 text-sky-700",
    };
  }
  if (course.givenByAdmin) {
    const why = !course.isPublished
      ? "course isn't published"
      : !studentCanWatch
        ? "student isn't Active or Approved"
        : "not allowed now";
    return {
      text: `Given by admin, paused: ${why}`,
      tone: "bg-amber-50 text-amber-700",
    };
  }
  return { text: "No access", tone: "bg-slate-100 text-slate-600" };
}

export default function StudentCourseAccessDialog({ student, onClose }: Props) {
  const open = student !== null;
  const { data, isFetching, error } = useGetStudentCourseAccessQuery(
    student?._id ?? "",
    { skip: !open },
  );
  const [give] = useGiveCourseAccessMutation();
  const [remove] = useRemoveCourseAccessMutation();
  const [busyCourse, setBusyCourse] = useState<string | null>(null);

  const info = data?.data.student;
  const courses = data?.data.courses ?? [];
  const studentCanWatch = CAN_WATCH_STATUSES.includes(
    info?.admissionStatus ?? "",
  );

  const change = async (course: StudentCourseAccess) => {
    if (!student) return;
    setBusyCourse(course._id);
    const body = { studentIds: [student._id], courseIds: [course._id] };
    try {
      if (course.givenByAdmin) {
        await remove(body).unwrap();
        toast.success(`Removed access to ${course.title}.`);
      } else {
        await give(body).unwrap();
        toast.success(`Gave access to ${course.title}.`);
      }
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't change the access."));
    } finally {
      setBusyCourse(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Course access: {student?.name}</DialogTitle>
          <DialogDescription>
            {info ? (
              <>
                Status{" "}
                <span className="font-medium capitalize text-slate-700">
                  {info.admissionStatus ?? "unknown"}
                </span>
                {" · "}Department{" "}
                <span className="font-medium text-slate-700">
                  {info.department || "not set"}
                </span>
                {!studentCanWatch &&
                  ". Only Active or Approved students can watch courses they didn't buy."}
              </>
            ) : (
              "Loading…"
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] overflow-y-auto rounded-xl border border-slate-200">
          {error ? (
            <p className="p-4 text-sm text-rose-600">
              {errorMessage(error, "Couldn't load this student's access.")}
            </p>
          ) : courses.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">
              {isFetching ? "Loading…" : "No courses yet."}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {courses.map((course) => {
                const label = accessLabel(course, studentCanWatch);
                return (
                  <li
                    key={course._id}
                    className="flex items-center gap-3 px-3 py-2.5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-slate-800">
                          {course.title}
                        </span>
                        {!course.isPublished && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500">
                            Draft
                          </span>
                        )}
                        <span className="text-xs text-slate-400">
                          {formatTaka(course.price)}
                        </span>
                      </span>
                      <span
                        className={`mt-1 inline-block rounded px-1.5 py-0.5 text-xs ${label.tone}`}
                      >
                        {label.text}
                      </span>
                    </span>
                    {!course.bought && (
                      <Button
                        size="sm"
                        variant={course.givenByAdmin ? "outline" : "default"}
                        disabled={busyCourse !== null}
                        onClick={() => void change(course)}
                      >
                        {busyCourse === course._id
                          ? "Saving…"
                          : course.givenByAdmin
                            ? "Remove"
                            : "Give"}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <p className="text-xs text-slate-500">
          Bought courses can't be taken away here. Free department access
          follows each course's department settings.
        </p>
      </DialogContent>
    </Dialog>
  );
}
