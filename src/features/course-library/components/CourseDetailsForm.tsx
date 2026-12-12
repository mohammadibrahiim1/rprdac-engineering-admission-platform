import { useEffect, useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useUpdateLibraryCourseMutation } from "../services/courseLibraryApi";
import {
  DEPARTMENTS,
  type CourseDetail,
  type Department,
} from "../types/courseLibrary.types";
import { errorMessage } from "../utils/format";

const schema = z.object({
  title: z.string().trim().min(1, "Give the course a name.").max(200),
  description: z.string().trim().max(5000),
  price: z
    .number({ error: "Enter a price in taka (0 for free)." })
    .int("Whole taka only.")
    .min(0)
    .max(1_000_000),
  tagsText: z.string(),
  departments: z.array(z.enum(DEPARTMENTS)),
  allDepartments: z.boolean(),
  isPublished: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

/** "Thermo, Physics ,  thermo" -> ["thermo", "physics"] */
export function parseTags(text: string): string[] {
  const tags = text
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(tags)].slice(0, 30);
}

const toForm = (course: CourseDetail): FormValues => ({
  title: course.title,
  description: course.description ?? "",
  price: course.price,
  tagsText: course.tags.join(", "),
  departments: course.departments,
  allDepartments: course.allDepartments,
  isPublished: course.isPublished,
});

const label = "text-xs font-semibold text-slate-600";
const fieldError = "text-xs font-medium text-rose-600";

export default function CourseDetailsForm({
  course,
}: {
  course: CourseDetail;
}) {
  const [updateCourse, { isLoading }] = useUpdateLibraryCourseMutation();
  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: toForm(course),
  });

  // The page refreshes the course while videos convert. Take the new values
  // only when nothing is being edited, so unsaved changes aren't wiped.
  const shownId = useRef(course._id);
  const dirty = useRef(isDirty);
  dirty.current = isDirty;
  useEffect(() => {
    if (shownId.current !== course._id || !dirty.current) {
      shownId.current = course._id;
      reset(toForm(course));
    }
  }, [course, reset]);

  const allDepartments = watch("allDepartments");
  const isPublished = watch("isPublished");

  const onSubmit = handleSubmit(async (values) => {
    try {
      const saved = await updateCourse({
        id: course._id,
        body: {
          title: values.title,
          description: values.description,
          price: values.price,
          tags: parseTags(values.tagsText),
          departments: values.departments,
          allDepartments: values.allDepartments,
          isPublished: values.isPublished,
        },
      }).unwrap();
      reset(toForm(saved.data));
      toast.success("Course saved.");
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't save the course."));
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="course-title" className={label}>
          Course name
        </label>
        <Input id="course-title" {...register("title")} />
        {errors.title && <p className={fieldError}>{errors.title.message}</p>}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="course-description" className={label}>
          Description{" "}
          <span className="font-normal text-slate-400">(optional)</span>
        </label>
        <Textarea
          id="course-description"
          rows={3}
          {...register("description")}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="course-price" className={label}>
            Price (taka)
          </label>
          <Input
            id="course-price"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            {...register("price", { valueAsNumber: true })}
          />
          {errors.price ? (
            <p className={fieldError}>{errors.price.message}</p>
          ) : (
            <p className="text-xs text-slate-500">
              0 means free for everyone who can see it.
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="course-tags" className={label}>
            Search tags
          </label>
          <Input
            id="course-tags"
            placeholder="physics, thermodynamics, ME"
            {...register("tagsText")}
          />
          <p className="text-xs text-slate-500">Separate tags with commas.</p>
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className={label}>Free for current RPR students of</legend>
        <p className="text-xs text-slate-500">
          Active or Approved students of these departments watch without buying.
          Everyone else buys it, or gets it from an admin.
        </p>
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            className="size-4 rounded border-slate-300"
            {...register("allDepartments")}
          />
          All departments
        </label>
        <Controller
          control={control}
          name="departments"
          render={({ field }) => (
            <div
              className={cn(
                "flex flex-wrap gap-2",
                allDepartments && "pointer-events-none opacity-40",
              )}
            >
              {DEPARTMENTS.map((dept) => {
                const checked = field.value.includes(dept);
                const toggle = () =>
                  field.onChange(
                    checked
                      ? field.value.filter((d: Department) => d !== dept)
                      : [...field.value, dept],
                  );
                return (
                  <button
                    key={dept}
                    type="button"
                    aria-pressed={checked}
                    disabled={allDepartments}
                    onClick={toggle}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset transition",
                      checked
                        ? "bg-blue-600 text-white ring-blue-600"
                        : "bg-white text-slate-600 ring-slate-200 hover:ring-blue-400",
                    )}
                  >
                    {dept}
                  </button>
                );
              })}
            </div>
          )}
        />
      </fieldset>

      <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
        <input
          type="checkbox"
          className="mt-0.5 size-4 rounded border-slate-300"
          {...register("isPublished")}
        />
        <span>
          <span className="block text-sm font-semibold text-slate-800">
            Published
          </span>
          <span className="block text-xs text-slate-500">
            {isPublished
              ? "Students can see and watch this course."
              : "Hidden from students. People who already bought it can still watch."}
          </span>
        </span>
      </label>

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={!isDirty || isLoading}
          onClick={() => reset(toForm(course))}
        >
          Undo changes
        </Button>
        <Button type="submit" disabled={!isDirty || isLoading}>
          {isLoading ? "Saving…" : "Save course"}
        </Button>
      </div>
    </form>
  );
}
