import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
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
import { useCreateLibraryCourseMutation } from "../services/courseLibraryApi";
import { errorMessage } from "../utils/format";
import { courseEditorPath } from "../routes";

interface Props {
  open: boolean;
  onClose: () => void;
  /** For "Create small course": these videos, in this order. */
  videoIds?: string[];
}

export default function NewCourseDialog({
  open,
  onClose,
  videoIds = [],
}: Props) {
  const navigate = useNavigate();
  const [createCourse, { isLoading }] = useCreateLibraryCourseMutation();
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("0");
  const isSmallCourse = videoIds.length > 0;

  useEffect(() => {
    if (open) {
      setTitle("");
      setPrice("0");
    }
  }, [open]);

  const priceNumber = Number(price);
  const priceValid =
    price.trim() !== "" && Number.isInteger(priceNumber) && priceNumber >= 0;
  const canSubmit = title.trim().length > 0 && priceValid && !isLoading;

  const submit = async () => {
    if (!canSubmit) return;
    try {
      const created = await createCourse({
        title: title.trim(),
        price: priceNumber,
        ...(isSmallCourse ? { videoIds } : {}),
      }).unwrap();
      toast.success(
        isSmallCourse
          ? "Small course created. It stays hidden until you publish it."
          : "Course created. Add videos, then publish it.",
      );
      onClose();
      navigate(courseEditorPath(created.data._id));
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't create the course."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {isSmallCourse ? "Create small course" : "New course"}
            </DialogTitle>
            <DialogDescription>
              {isSmallCourse
                ? `A new course with the ${videoIds.length} selected video${videoIds.length === 1 ? "" : "s"}. The videos are shared, not copied.`
                : "Name and price it now; you can change both later."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <label
              htmlFor="new-course-title"
              className="text-xs font-semibold text-slate-600"
            >
              Course name
            </label>
            <Input
              id="new-course-title"
              autoFocus
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="new-course-price"
              className="text-xs font-semibold text-slate-600"
            >
              Price (taka)
            </label>
            <Input
              id="new-course-price"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
            {!priceValid && (
              <p className="text-xs font-medium text-rose-600">
                Enter whole taka, 0 or more.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {isLoading ? "Creating…" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
