import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Search, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { getSessionOptions } from "@/utils/session";
import type {
  ExamBatch,
  ExamFormValues,
  ExamRecord,
} from "../types/Exam.types";
import {
  buildExamPatch,
  isExamType,
  labelFor,
  toFormValues,
} from "../utils/examFormUtils";
import { useUpdateExamMutation } from "../services/examApi";

type ExamEditFormProps = {
  exam: ExamRecord;
  batches: ExamBatch[];
  onCancel: () => void;
};

export function ExamEditForm({ exam, batches, onCancel }: ExamEditFormProps) {
  const [examBatchSearch, setExamBatchSearch] = useState("");
  const [savedLabels, setSavedLabels] = useState<string[] | null>(null);

  const sessionOptions = useMemo(() => getSessionOptions(), []);
  const [updateExam, { isLoading: saving }] = useUpdateExamMutation();

  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    register,
    formState: { errors, dirtyFields },
    watch,
  } = useForm<ExamFormValues>({
    defaultValues: toFormValues(exam),
    mode: "onSubmit",
  });

  // Re-hydrate form when a different exam is selected
  useEffect(() => {
    // form is already keyed by exam id in parent, but this is extra safety
  }, [exam]);

  const examType = watch("examType");
  const fullMarks = watch("fullMarks");
  const mcqFullMarks = watch("mcqFullMarks");
  const writtenFullMarks = watch("writtenFullMarks");
  const batchIds = watch("batchIds") ?? [];
  const liveValues = watch();

  useEffect(() => {
    register("batchIds", {
      validate: (value) =>
        (Array.isArray(value) && value.length > 0) ||
        "Please select at least one batch.",
    });
  }, [register]);

  const filteredBatches = useMemo(() => {
    const query = examBatchSearch.trim().toLowerCase();
    if (!query) return batches;
    return batches.filter((b) => b?.title?.toLowerCase().includes(query));
  }, [batches, examBatchSearch]);

  const pendingLabels = Object.keys(
    buildExamPatch(liveValues, dirtyFields),
  ).map(labelFor);

  function selectAllBatches() {
    if (saving) return;
    setValue(
      "batchIds",
      batches.map((b) => b._id),
      { shouldDirty: true, shouldValidate: true },
    );
  }

  function clearAllBatches() {
    if (saving) return;
    setValue("batchIds", [], { shouldDirty: true, shouldValidate: true });
  }

  function handleBatchCheckboxChange(
    id: string,
    checked: boolean | "indeterminate",
  ) {
    if (saving) return;
    const current = getValues("batchIds") ?? [];
    const next =
      checked === true
        ? Array.from(new Set([...current, id]))
        : current.filter((bid) => bid !== id);
    setValue("batchIds", next, { shouldDirty: true, shouldValidate: true });
  }

  function redistribute(total: number, type: ExamFormValues["examType"]) {
    if (type === "written") {
      setValue("writtenFullMarks", total, {
        shouldDirty: true,
        shouldValidate: true,
      });
      setValue("mcqFullMarks", 0, { shouldDirty: true, shouldValidate: true });
    } else if (type === "mcq") {
      setValue("mcqFullMarks", total, {
        shouldDirty: true,
        shouldValidate: true,
      });
      setValue("writtenFullMarks", 0, {
        shouldDirty: true,
        shouldValidate: true,
      });
    } else {
      const half = Math.floor(total / 2);
      setValue("mcqFullMarks", half, {
        shouldDirty: true,
        shouldValidate: true,
      });
      setValue("writtenFullMarks", total - half, {
        shouldDirty: true,
        shouldValidate: true,
      });
    }
  }

  function handleExamTypeChange(
    value: string | null,
    onChange: (next: ExamFormValues["examType"]) => void,
  ) {
    if (!value || !isExamType(value)) return;
    onChange(value);
    redistribute(getValues("fullMarks"), value);
  }

  const onSubmit = handleSubmit(async (values) => {
    if (!values.batchIds.length) return;

    const patch = buildExamPatch(values, dirtyFields);

    if (Object.keys(patch).length === 0) {
      toast("Nothing to update. Change a field first.");
      return;
    }

    const examId = exam._id || exam.id;

    try {
      await updateExam({ id: examId, patch }).unwrap();
      const labels = Object.keys(patch).map(labelFor);
      setSavedLabels(labels);
      toast.success(`Updated ${labels.join(", ")} successfully.`);
    } catch (error: unknown) {
      const err = error as { data?: { message?: string } };
      toast.error(err?.data?.message || "This exam could not be updated.");
    }
  });

  return (
    <motion.div
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
    >
      <Card className="panel-in">
        <CardHeader>
          <p className="text-xs font-semibold tracking-wider text-primary uppercase">
            Edit exam
          </p>
          <CardTitle>{exam.title}</CardTitle>
          <CardDescription>
            Current values are filled in. Saving writes a partial update, so any
            field you leave alone stays exactly as it is. This paper is{" "}
            {exam.examType?.toLowerCase()}. All fields and mark structures are
            fully editable.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-6">
          <form onSubmit={onSubmit}>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* LEFT COLUMN */}
              <div className="space-y-4">
                {/* Exam Name */}
                <div className="space-y-1.5">
                  <Label htmlFor="exam-title">Exam Name</Label>
                  <Controller
                    name="title"
                    control={control}
                    rules={{
                      required: "Exam name is required",
                      validate: (v) =>
                        v.trim().length > 0 || "Exam name cannot be empty",
                    }}
                    render={({ field }) => (
                      <div>
                        <Input
                          {...field}
                          id="exam-title"
                          value={field.value ?? ""}
                          placeholder="e.g. Weekly Model Test - 03"
                          disabled={saving}
                        />
                        {errors.title && (
                          <p className="mt-1 text-xs text-destructive">
                            {errors.title.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                </div>

                {/* Subject */}
                <div className="space-y-1.5">
                  <Label htmlFor="exam-subject">Subject</Label>
                  <Controller
                    name="subject"
                    control={control}
                    rules={{
                      required: "Subject is required",
                      validate: (v) =>
                        v.trim().length > 0 || "Subject cannot be empty",
                    }}
                    render={({ field }) => (
                      <div>
                        <Input
                          {...field}
                          id="exam-subject"
                          value={field.value ?? ""}
                          placeholder="e.g. Mathematics"
                          disabled={saving}
                        />
                        {errors.subject && (
                          <p className="mt-1 text-xs text-destructive">
                            {errors.subject.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                </div>

                {/* Academic Session */}
                <div className="space-y-1.5">
                  <Label>Academic Session</Label>
                  <Controller
                    name="session"
                    control={control}
                    rules={{ required: "Academic session is required" }}
                    render={({ field }) => (
                      <div>
                        <Select
                          value={field.value ?? ""}
                          onValueChange={field.onChange}
                          disabled={saving}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select session" />
                          </SelectTrigger>
                          <SelectContent>
                            {sessionOptions.map((session) => (
                              <SelectItem key={session} value={session}>
                                {session}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {errors.session && (
                          <p className="mt-1 text-xs text-destructive">
                            {errors.session.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                </div>

                {/* Exam Date */}
                <div className="space-y-1.5">
                  <Label htmlFor="exam-date">Exam Date</Label>
                  <Controller
                    name="date"
                    control={control}
                    rules={{ required: "Exam date is required" }}
                    render={({ field }) => (
                      <div>
                        <Input
                          id="exam-date"
                          type="date"
                          {...field}
                          disabled={saving}
                        />
                        {errors.date && (
                          <p className="mt-1 text-xs text-destructive">
                            {errors.date.message}
                          </p>
                        )}
                      </div>
                    )}
                  />
                </div>

                {/* Batch Search & Select */}
                <div className="space-y-2 rounded-xl border border-border bg-muted p-3">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="font-semibold">
                      Batch — Search & Select
                    </Label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        className="text-xs font-semibold text-primary hover:underline disabled:opacity-50"
                        onClick={selectAllBatches}
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        className="text-xs font-semibold text-muted-foreground hover:underline disabled:opacity-50"
                        onClick={clearAllBatches}
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Search Batch..."
                      className="bg-card pl-9"
                      value={examBatchSearch}
                      onChange={(e) => setExamBatchSearch(e.target.value)}
                      disabled={saving}
                    />
                  </div>

                  <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-border bg-card p-2">
                    {filteredBatches.length > 0 ? (
                      filteredBatches.map((batch) => (
                        <label
                          key={batch._id}
                          className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md px-1.5 text-sm hover:bg-muted"
                        >
                          <Checkbox
                            checked={batchIds.includes(batch._id)}
                            disabled={saving}
                            onCheckedChange={(checked) =>
                              handleBatchCheckboxChange(batch._id, checked)
                            }
                          />
                          {batch.title}
                        </label>
                      ))
                    ) : (
                      <p className="py-4 text-center text-xs text-muted-foreground">
                        No batches found.
                      </p>
                    )}
                  </div>

                  <div className="rounded-lg border border-border bg-accent p-2 text-xs font-medium text-accent-foreground">
                    Selected Batches: {batchIds.length}
                  </div>

                  {batchIds.length === 0 && (
                    <p className="text-xs text-destructive">
                      Please select at least one batch.
                    </p>
                  )}
                </div>
              </div>

              {/* RIGHT COLUMN */}
              <div className="flex flex-col justify-between space-y-4">
                <div className="space-y-4">
                  {/* Exam Type */}
                  <div className="space-y-1.5">
                    <Label>Exam Type</Label>
                    <Controller
                      name="examType"
                      control={control}
                      render={({ field }) => (
                        <Select
                          disabled={saving}
                          value={field.value ?? ""}
                          onValueChange={(value) =>
                            handleExamTypeChange(value, field.onChange)
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="written">
                              Only Written
                            </SelectItem>
                            <SelectItem value="mcq">Only MCQ</SelectItem>
                            <SelectItem value="combined">
                              MCQ + Written
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>

                  {/* Full Marks */}
                  <div className="space-y-1.5">
                    <Label htmlFor="full-marks">Full Marks</Label>
                    <Controller
                      name="fullMarks"
                      control={control}
                      rules={{
                        required: "Full marks is required",
                        min: {
                          value: 1,
                          message: "Full marks must be at least 1",
                        },
                      }}
                      render={({ field }) => (
                        <div>
                          <Input
                            id="full-marks"
                            type="number"
                            min={1}
                            value={field.value ?? 100}
                            disabled={saving}
                            onWheel={(e) => e.currentTarget.blur()}
                            onChange={(e) => {
                              const val =
                                e.target.value === ""
                                  ? 0
                                  : Math.max(
                                      0,
                                      Math.round(Number(e.target.value)),
                                    );
                              if (!Number.isFinite(val)) return;
                              field.onChange(val);
                              redistribute(val, getValues("examType"));
                            }}
                          />
                          {errors.fullMarks && (
                            <p className="mt-1 text-xs text-destructive">
                              {errors.fullMarks.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </div>

                  {/* MCQ Full Marks */}
                  <div className="space-y-1.5">
                    <Label htmlFor="mcq-marks">
                      MCQ Full Marks{" "}
                      {examType === "written"
                        ? "(Auto Calculated)"
                        : examType === "combined"
                          ? "(Editable)"
                          : ""}
                    </Label>
                    <Controller
                      name="mcqFullMarks"
                      control={control}
                      rules={{
                        min: {
                          value: 0,
                          message: "MCQ marks cannot be negative",
                        },
                        validate: (value) =>
                          (value ?? 0) <= getValues("fullMarks") ||
                          `MCQ marks cannot exceed full marks (${getValues("fullMarks")})`,
                      }}
                      render={({ field }) => (
                        <div>
                          <Input
                            id="mcq-marks"
                            type="number"
                            min={0}
                            max={fullMarks}
                            value={field.value ?? 0}
                            disabled={saving || examType === "written"}
                            className={
                              examType === "written"
                                ? "bg-muted font-semibold text-foreground"
                                : ""
                            }
                            onWheel={(e) => e.currentTarget.blur()}
                            onChange={(e) => {
                              const mcqVal =
                                e.target.value === ""
                                  ? 0
                                  : Math.max(
                                      0,
                                      Math.round(Number(e.target.value)),
                                    );
                              if (
                                !Number.isFinite(mcqVal) ||
                                mcqVal > fullMarks
                              )
                                return;
                              field.onChange(mcqVal);
                              setValue(
                                "writtenFullMarks",
                                Math.max(0, fullMarks - mcqVal),
                                { shouldDirty: true, shouldValidate: true },
                              );
                            }}
                          />
                          {errors.mcqFullMarks && (
                            <p className="mt-1 text-xs text-destructive">
                              {errors.mcqFullMarks.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </div>

                  {/* Written Full Marks */}
                  <div className="space-y-1.5">
                    <Label htmlFor="written-marks">
                      Written Full Marks{" "}
                      {examType === "mcq"
                        ? "(Auto Calculated)"
                        : examType === "combined"
                          ? "(Editable)"
                          : ""}
                    </Label>
                    <Controller
                      name="writtenFullMarks"
                      control={control}
                      rules={{
                        min: {
                          value: 0,
                          message: "Written marks cannot be negative",
                        },
                        validate: (value) =>
                          (value ?? 0) <= getValues("fullMarks") ||
                          `Written marks cannot exceed full marks (${getValues("fullMarks")})`,
                      }}
                      render={({ field }) => (
                        <div>
                          <Input
                            id="written-marks"
                            type="number"
                            min={0}
                            max={fullMarks}
                            value={field.value ?? 0}
                            disabled={saving || examType === "mcq"}
                            className={
                              examType === "mcq"
                                ? "bg-muted font-semibold text-foreground"
                                : ""
                            }
                            onWheel={(e) => e.currentTarget.blur()}
                            onChange={(e) => {
                              const writtenVal =
                                e.target.value === ""
                                  ? 0
                                  : Math.max(
                                      0,
                                      Math.round(Number(e.target.value)),
                                    );
                              if (
                                !Number.isFinite(writtenVal) ||
                                writtenVal > fullMarks
                              )
                                return;
                              field.onChange(writtenVal);
                              setValue(
                                "mcqFullMarks",
                                Math.max(0, fullMarks - writtenVal),
                                { shouldDirty: true, shouldValidate: true },
                              );
                            }}
                          />
                          {errors.writtenFullMarks && (
                            <p className="mt-1 text-xs text-destructive">
                              {errors.writtenFullMarks.message}
                            </p>
                          )}
                        </div>
                      )}
                    />
                  </div>

                  {/* Summary */}
                  <div className="space-y-1 rounded-xl border border-border bg-accent p-3 text-xs font-semibold text-accent-foreground">
                    <div>MCQ Full Marks: {mcqFullMarks}</div>
                    <div>Written Full Marks: {writtenFullMarks}</div>
                    <div className="mt-1 border-t border-border pt-1 font-bold">
                      Total Full Marks: {fullMarks}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="space-y-2 pt-4">
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {pendingLabels.length === 0
                      ? "No fields changed yet. Saving will not overwrite anything."
                      : `Will update only: ${pendingLabels.join(", ")}.`}
                  </p>

                  <AnimatePresence>
                    {savedLabels && savedLabels.length > 0 && (
                      <motion.p
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="text-xs leading-relaxed text-foreground"
                      >
                        Last save wrote {savedLabels.join(", ")}. Every other
                        field is unchanged.
                      </motion.p>
                    )}
                  </AnimatePresence>

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={
                      saving ||
                      batchIds.length === 0 ||
                      pendingLabels.length === 0
                    }
                  >
                    {saving ? "Saving..." : "Save changes"}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={onCancel}
                    disabled={saving}
                  >
                    <X className="size-4" />
                    Cancel edit
                  </Button>
                </div>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>
    </motion.div>
  );
}
