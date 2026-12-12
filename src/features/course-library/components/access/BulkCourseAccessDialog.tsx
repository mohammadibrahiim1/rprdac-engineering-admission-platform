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
import { Textarea } from "@/components/ui/textarea";
import { useListLibraryCoursesQuery } from "../../services/courseLibraryApi";
import {
  useGiveCourseAccessMutation,
  useRemoveCourseAccessMutation,
} from "../../services/accessApi";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { errorMessage, formatTaka } from "../../utils/format";

export type BulkAccessMode = "give" | "remove";

interface Props {
  mode: BulkAccessMode | null;
  studentIds: string[];
  onClose: () => void;
}

const PAGE_SIZE = 50;
/** Backend limit per request. */
const MAX_COURSES = 50;

const plural = (n: number, word: string) =>
  `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;

export default function BulkCourseAccessDialog({
  mode,
  studentIds,
  onClose,
}: Props) {
  const open = mode !== null;
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<Map<string, string>>(new Map());
  const [note, setNote] = useState("");
  const q = useDebouncedValue(search.trim(), 300);
  const [give, { isLoading: isGiving }] = useGiveCourseAccessMutation();
  const [remove, { isLoading: isRemoving }] = useRemoveCourseAccessMutation();
  const isSaving = isGiving || isRemoving;

  useEffect(() => {
    if (open) {
      setSearch("");
      setPage(1);
      setPicked(new Map());
      setNote("");
    }
  }, [open]);
  useEffect(() => setPage(1), [q]);

  const { data, isFetching, error } = useListLibraryCoursesQuery(
    { q, page, limit: PAGE_SIZE },
    { skip: !open },
  );
  const courses = data?.data ?? [];
  const totalPages = data?.meta.totalPages ?? 1;

  const toggle = (id: string, title: string) =>
    setPicked((prev) => {
      const next = new Map(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < MAX_COURSES) next.set(id, title);
      else toast.error(`Pick at most ${MAX_COURSES} courses at a time.`);
      return next;
    });

  const submit = async () => {
    const body = { studentIds, courseIds: [...picked.keys()] };
    try {
      if (mode === "give") {
        const res = await give(
          note.trim() ? { ...body, note: note.trim() } : body,
        ).unwrap();
        toast.success(
          `Course access given (${res.data.added.toLocaleString()} new).`,
        );
      } else {
        const res = await remove(body).unwrap();
        toast.success(`Removed ${plural(res.data.removed, "admin grant")}.`);
      }
      onClose();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't change the access."));
    }
  };

  const giving = mode === "give";
  const studentsText = plural(studentIds.length, "student");

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {giving ? "Give course access" : "Remove course access"} to{" "}
            {studentsText}
          </DialogTitle>
          <DialogDescription>
            {giving
              ? "They can watch these courses while the course is published and they are Active or Approved."
              : "Only removes access an admin gave. Students who bought a course keep it, and free department access stays."}
          </DialogDescription>
        </DialogHeader>

        <Input
          placeholder="Search courses by name or tag"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="max-h-[45vh] overflow-y-auto rounded-xl border border-slate-200">
          {error ? (
            <p className="p-4 text-sm text-rose-600">
              {errorMessage(error, "Couldn't load the courses.")}
            </p>
          ) : courses.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">
              {isFetching ? "Loading…" : "No courses match."}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {courses.map((course) => (
                <li key={course._id}>
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-slate-50">
                    <input
                      type="checkbox"
                      className="size-4 rounded border-slate-300"
                      checked={picked.has(course._id)}
                      onChange={() => toggle(course._id, course.title)}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">
                      {course.title}
                    </span>
                    {!course.isPublished && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500">
                        Draft
                      </span>
                    )}
                    <span className="text-xs tabular-nums text-slate-500">
                      {formatTaka(course.price)}
                    </span>
                  </label>
                </li>
              ))}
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

        {picked.size > 0 && (
          <p className="text-xs text-slate-600">
            <span className="font-medium">Picked:</span>{" "}
            {[...picked.values()].join(", ")}
          </p>
        )}

        {giving && (
          <Textarea
            placeholder="Note (optional), e.g. why they get it"
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={giving ? "default" : "destructive"}
            disabled={picked.size === 0 || studentIds.length === 0 || isSaving}
            onClick={() => void submit()}
          >
            {isSaving
              ? "Saving…"
              : `${giving ? "Give" : "Remove"} ${plural(picked.size, "course")} ${giving ? "to" : "from"} ${studentsText}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
