import type { FC, ReactNode } from "react";
import { Controller, type FieldValues } from "react-hook-form";
import { useSelector } from "react-redux";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import {
  Search,
  X,
  CheckCircle2,
  BookOpen,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Layers3,
  ChevronRight,
  ClipboardList,
  ArrowLeft,
  CalendarDays,
  Check,
} from "lucide-react";

import type { ExamBatch } from "../types/Exam.types";
import { useExamForm } from "../hooks/useExamForm";

// Shadcn UI Components
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

export const generateSessionOptions = (): string[] => {
  const currentYear = new Date().getFullYear();
  const sessions: string[] = [];

  for (let i = -2; i <= 3; i++) {
    const year = currentYear + i;
    sessions.push(`${year}-${year + 1}`);
  }

  return sessions;
};

interface PostExamFormProps {
  batches?: ExamBatch[];
}

interface RootState {
  auth?: {
    user?: {
      name?: string;
      userName?: string;
      fullName?: string;
      userType?: string;
      role?: string;
    };
  };
}

const cardClass = "rounded-2xl border border-slate-200/80 bg-white shadow-none";
const inputClass =
  "h-10 rounded-lg border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus-visible:ring-indigo-500/30";

const FieldError: FC<{ children?: ReactNode }> = ({ children }) => {
  if (!children) return null;
  return (
    <p className="text-[11px] font-medium text-rose-600" role="alert">
      {children}
    </p>
  );
};

export const PostExamForm: FC<PostExamFormProps> = ({
  batches: propBatches,
}) => {
  const {
    form,
    batches: fetchedBatches,
    filteredBatches,
    editingExamId,
    examBatchSearch,
    setExamBatchSearch,
    saving,
    cancelEdit,
    isBatchLoading,
    examType,
    fullMarks,
    mcqFullMarks,
    batchIds,
    isStructureLocked,
    isAllSelected,
    writtenFullMarksInput,
    handleExamTypeChange,
    handleBatchCheckboxChange,
    selectAllBatches,
    clearAllBatches,
    getBatchNames,
    handleFormSubmit,
    sessionOptions: hookSessionOptions,
  } = useExamForm();

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = form;

  const availableBatches =
    propBatches && propBatches.length > 0 ? propBatches : fetchedBatches;

  const resolvedSessions =
    hookSessionOptions && hookSessionOptions.length > 0
      ? hookSessionOptions
      : generateSessionOptions();

  // Retrieve logged-in user info from Redux store securely
  const currentUser = useSelector((state: RootState) => state?.auth?.user);
  const loggedInName =
    currentUser?.userName ||
    currentUser?.fullName ||
    currentUser?.name ||
    "Ebrahim Rahman";
  const loggedInUserType =
    currentUser?.userType || currentUser?.role || "Exam coordinator";

  const userInitials = loggedInName
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const selectedStudentsCount = availableBatches
    .filter((batch) => batchIds.includes(String(batch._id ?? batch.id ?? "")))
    .reduce(
      (sum, batch) =>
        sum + (Number(batch.students ?? batch.studentCount ?? 0) || 0),
      0,
    );

  const numericFullMarks = Number(fullMarks) || 0;
  const numericMcqMarks = Number(mcqFullMarks) || 0;
  const numericWrittenMarks =
    Number(writtenFullMarksInput) ||
    Math.max(0, numericFullMarks - numericMcqMarks);

  const onSubmitForm = async (data: FieldValues) => {
    await handleFormSubmit(data as never);
  };

  return (
    <div className="min-h-screen bg-[#f6f7fb] text-slate-900">
      <main className="mx-auto max-w-full px-4 pb-1 pt-3 sm:px-5 sm:pt-4 lg:px-5">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <ClipboardList className="size-4.75" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <h1 className="text-[22px] font-bold tracking-[-0.04em] text-slate-950 sm:text-[25px]">
                    {editingExamId ? "Edit exam setup" : "Create an exam"}
                  </h1>
                  <Badge className="rounded-full border-0 bg-indigo-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest text-indigo-700 hover:bg-indigo-50">
                    Assessment workspace
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Set the exam details, choose batches, and configure the marks.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <AnimatePresence mode="wait">
                <motion.span
                  key={saving ? "saving" : "ready"}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className={`flex items-center gap-1 text-[10px] font-medium ${
                    saving ? "text-emerald-700" : "text-slate-400"
                  }`}
                >
                  <span
                    className={`size-1.5 rounded-full ${
                      saving ? "bg-emerald-500" : "bg-slate-300"
                    }`}
                  />
                  {saving ? "Saving..." : "Draft"}
                </motion.span>
              </AnimatePresence>

              {editingExamId && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={cancelEdit}
                  className="h-8 gap-1.5 rounded-lg border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-600 shadow-none"
                >
                  <X className="size-3.5" />
                  Cancel edit
                </Button>
              )}

              <Link to={"/dashboard/exam/all"}>
                <Button
                  type="button"
                  variant="outline"
                  onClick={cancelEdit}
                  className="h-8 gap-1.5 rounded-lg border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-600 shadow-none"
                >
                  <ArrowLeft className="size-3.5" />
                  Back to exams
                </Button>
              </Link>
            </div>
          </div>

          <AnimatePresence>
            {saving && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-3 overflow-hidden"
              >
                <div
                  className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
                  role="status"
                >
                  <CheckCircle2 className="size-4" />
                  Saving exam setup...
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <form
            onSubmit={handleSubmit(onSubmitForm)}
            className="grid items-start gap-3.5 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,.85fr)]"
          >
            <div className="flex flex-col gap-3.5">
              {/* Exam Details Card */}
              <Card className={cardClass}>
                <CardHeader className="flex flex-row items-center gap-2.5 border-b border-slate-100 px-4 py-3">
                  <div className="flex size-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <ClipboardList className="size-4" />
                  </div>
                  <CardTitle className="text-[13px] font-bold tracking-tight">
                    Exam details
                  </CardTitle>
                  <span className="ml-auto text-[10px] text-slate-400">
                    Fields marked * are required
                  </span>
                </CardHeader>

                <CardContent className="grid gap-x-4 gap-y-3 px-4 py-3.5 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="title"
                      className="text-[11px] font-semibold text-slate-700"
                    >
                      Exam name <span className="text-rose-500">*</span>
                    </Label>
                    <Input
                      id="title"
                      placeholder="e.g. Mid-term examination"
                      className={inputClass}
                      aria-invalid={!!errors.title}
                      {...register("title", {
                        required: "Please enter an exam name.",
                        validate: (value) =>
                          String(value ?? "").trim().length > 0 ||
                          "Exam name cannot be empty.",
                      })}
                    />
                    <FieldError>
                      {errors.title?.message as ReactNode}
                    </FieldError>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="subject"
                      className="text-[11px] font-semibold text-slate-700"
                    >
                      Subject <span className="text-rose-500">*</span>
                    </Label>
                    <div className="relative">
                      <BookOpen className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
                      <Input
                        id="subject"
                        placeholder="e.g. Mathematics"
                        className={`${inputClass} pl-9`}
                        aria-invalid={!!errors.subject}
                        {...register("subject", {
                          required: "Please enter a subject.",
                          validate: (value) =>
                            String(value ?? "").trim().length > 0 ||
                            "Subject cannot be empty.",
                        })}
                      />
                    </div>
                    <FieldError>
                      {errors.subject?.message as ReactNode}
                    </FieldError>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="session"
                      className="text-[11px] font-semibold text-slate-700"
                    >
                      Academic session <span className="text-rose-500">*</span>
                    </Label>
                    <Controller
                      name="session"
                      control={control}
                      rules={{ required: "Select an academic session." }}
                      render={({ field }) => (
                        <Select
                          value={String(field.value ?? "")}
                          onValueChange={field.onChange}
                        >
                          <SelectTrigger
                            id="session"
                            className={`${inputClass} w-full`}
                          >
                            <SelectValue placeholder="Select session" />
                          </SelectTrigger>
                          <SelectContent>
                            {resolvedSessions.map((sessionItem) => (
                              <SelectItem key={sessionItem} value={sessionItem}>
                                {sessionItem}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                    <FieldError>
                      {errors.session?.message as ReactNode}
                    </FieldError>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="date"
                      className="text-[11px] font-semibold text-slate-700"
                    >
                      Exam date <span className="text-rose-500">*</span>
                    </Label>
                    <div className="relative">
                      <CalendarDays className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
                      <Input
                        id="date"
                        type="date"
                        className={`${inputClass} pl-9`}
                        aria-invalid={!!errors.date}
                        {...register("date", {
                          required: "Choose an exam date.",
                        })}
                      />
                    </div>
                    <FieldError>{errors.date?.message as ReactNode}</FieldError>
                  </div>
                </CardContent>
              </Card>

              {/* Target Batches Card */}
              <Card className={cardClass}>
                <CardHeader className="flex flex-row items-center gap-2.5 border-b border-slate-100 px-4 py-3">
                  <div className="flex size-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                    <GraduationCap className="size-4" />
                  </div>
                  <div>
                    <CardTitle className="text-[13px] font-bold tracking-tight">
                      Target batches
                    </CardTitle>
                    <p className="mt-0.5 text-[10px] text-slate-500">
                      Choose the students who will take this exam.
                    </p>
                  </div>
                  <Badge
                    variant="secondary"
                    className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600"
                  >
                    {batchIds.length} selected
                  </Badge>
                </CardHeader>

                <CardContent className="px-4 py-3">
                  <input
                    type="hidden"
                    {...register("batchIds", {
                      validate: (selected: string[] = []) =>
                        selected.length > 0 ||
                        "Select at least one batch to continue.",
                    })}
                  />

                  <div className="mb-2 flex gap-2">
                    <div className="relative min-w-0 flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
                      <Input
                        aria-label="Search batches"
                        placeholder="Search batches..."
                        value={examBatchSearch}
                        onChange={(event) =>
                          setExamBatchSearch(event.target.value)
                        }
                        className={`${inputClass} pl-9`}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isAllSelected}
                      className="h-10 rounded-lg border-slate-200 px-3 text-[10px] font-semibold shadow-none"
                      onClick={selectAllBatches}
                    >
                      Select all
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={batchIds.length === 0}
                      className="h-10 rounded-lg border-slate-200 px-3 text-[10px] font-semibold text-slate-500 shadow-none"
                      onClick={clearAllBatches}
                    >
                      Clear
                    </Button>
                  </div>

                  <div className="overflow-hidden rounded-lg border border-slate-200">
                    {isBatchLoading ? (
                      <p className="px-3 py-4 text-center text-xs text-slate-500">
                        Please wait...
                      </p>
                    ) : filteredBatches?.length ? (
                      filteredBatches?.slice(0, 3)?.map((batch, index) => {
                        const id = String(batch._id ?? batch.id ?? index);
                        const title = String(
                          batch.title ?? batch.name ?? `Batch ${index + 1}`,
                        );
                        const studentsCount =
                          Number(batch.students ?? batch.studentCount ?? 0) ||
                          0;
                        const checked = batchIds?.includes(id);

                        return (
                          <motion.label
                            key={id}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: index * 0.02 }}
                            className="flex min-h-9 cursor-pointer items-center gap-2.5 border-b border-slate-100 px-2.5 py-1.5 last:border-0 hover:bg-slate-50/80"
                          >
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(isChecked) =>
                                handleBatchCheckboxChange(
                                  id,
                                  Boolean(isChecked),
                                )
                              }
                              aria-label={`Select ${title}`}
                            />
                            <span
                              className={`flex size-6 shrink-0 items-center justify-center rounded-md ${
                                batch.color || "bg-indigo-50 text-indigo-600"
                              }`}
                            >
                              <GraduationCap className="size-3.5" />
                            </span>
                            <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-slate-800">
                              {title}
                            </span>
                            <span className="shrink-0 text-[10px] text-slate-400">
                              {studentsCount} students
                            </span>
                          </motion.label>
                        );
                      })
                    ) : (
                      <p className="px-3 py-4 text-center text-xs text-slate-500">
                        No batches match “{examBatchSearch}”.
                      </p>
                    )}
                  </div>

                  <div className="mt-2 flex items-center justify-between rounded-lg bg-indigo-50/70 px-3 py-2">
                    <span className="text-[10px] font-semibold text-indigo-950">
                      Students selected{" "}
                      <span className="font-normal text-indigo-700/70">
                        · {batchIds.length}{" "}
                        {batchIds.length === 1 ? "batch" : "batches"}
                        {getBatchNames(batchIds)
                          ? ` (${getBatchNames(batchIds)})`
                          : ""}
                      </span>
                    </span>
                    <span className="text-sm font-bold tabular-nums text-indigo-700">
                      {selectedStudentsCount}
                    </span>
                  </div>

                  <FieldError>
                    {errors.batchIds?.message as ReactNode}
                  </FieldError>
                </CardContent>
              </Card>
            </div>

            {/* Right Column: Marks Structure */}
            <aside className="xl:sticky xl:top-4">
              <Card className={cardClass}>
                <CardHeader className="flex flex-row items-center gap-2.5 border-b border-slate-100 px-4 py-3">
                  <div className="flex size-7 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                    <Layers3 className="size-4" />
                  </div>
                  <div>
                    <CardTitle className="text-[13px] font-bold tracking-tight">
                      Marks structure
                    </CardTitle>
                    <p className="mt-0.5 text-[10px] text-slate-500">
                      Define how the total score is split.
                    </p>
                  </div>
                </CardHeader>

                <CardContent className="flex flex-col gap-3.5 px-4 py-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex min-w-0 flex-col gap-1.5">
                      <Label className="text-[11px] font-semibold text-slate-700">
                        Exam type
                      </Label>
                      <Controller
                        name="examType"
                        control={control}
                        render={({ field }) => (
                          <Select
                            value={String(field.value ?? "combined")}
                            disabled={isStructureLocked}
                            onValueChange={(value) => {
                              field.onChange(value);
                              handleExamTypeChange(value as never);
                            }}
                          >
                            <SelectTrigger className={`${inputClass} w-full`}>
                              <SelectValue placeholder="Select type" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="written">
                                Written only
                              </SelectItem>
                              <SelectItem value="mcq">MCQ only</SelectItem>
                              <SelectItem value="combined">
                                MCQ + written
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </div>

                    <div className="flex min-w-0 flex-col gap-1.5">
                      <Label
                        htmlFor="fullMarks"
                        className="text-[11px] font-semibold text-slate-700"
                      >
                        Total marks
                      </Label>
                      <div className="relative">
                        <Input
                          id="fullMarks"
                          type="number"
                          min={1}
                          disabled={isStructureLocked}
                          value={fullMarks}
                          onChange={(event) => {
                            const val = Math.max(
                              1,
                              Number(event.target.value) || 0,
                            );
                            setValue("fullMarks", val, { shouldDirty: true });
                          }}
                          className={`${inputClass} pr-12 font-semibold`}
                        />
                        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] font-medium text-slate-400">
                          PTS
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex min-w-0 flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <Label
                          htmlFor="mcqMarks"
                          className="text-[11px] font-semibold text-slate-700"
                        >
                          MCQ
                        </Label>
                        {examType === "written" && (
                          <span className="text-[9px] font-medium text-slate-400">
                            AUTO
                          </span>
                        )}
                      </div>
                      <Input
                        id="mcqMarks"
                        type="number"
                        min={0}
                        max={numericFullMarks}
                        value={numericMcqMarks}
                        disabled={examType === "written" || isStructureLocked}
                        onChange={(event) => {
                          const amount = Math.max(
                            0,
                            Math.min(
                              Number(event.target.value) || 0,
                              numericFullMarks,
                            ),
                          );
                          setValue("mcqFullMarks", amount, {
                            shouldDirty: true,
                          });
                          setValue(
                            "writtenFullMarks",
                            Math.max(0, numericFullMarks - amount),
                            { shouldDirty: true },
                          );
                        }}
                        className={`${inputClass} ${
                          examType === "written" || isStructureLocked
                            ? "bg-slate-50 text-slate-400"
                            : ""
                        }`}
                      />
                    </div>

                    <div className="flex min-w-0 flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <Label
                          htmlFor="writtenMarks"
                          className="text-[11px] font-semibold text-slate-700"
                        >
                          Written
                        </Label>
                        {examType === "mcq" && (
                          <span className="text-[9px] font-medium text-slate-400">
                            AUTO
                          </span>
                        )}
                      </div>
                      <Input
                        id="writtenMarks"
                        type="number"
                        min={0}
                        max={numericFullMarks}
                        value={numericWrittenMarks}
                        disabled={examType === "mcq" || isStructureLocked}
                        onChange={(event) => {
                          const amount = Math.max(
                            0,
                            Math.min(
                              Number(event.target.value) || 0,
                              numericFullMarks,
                            ),
                          );
                          setValue("writtenFullMarks", amount, {
                            shouldDirty: true,
                          });
                          setValue(
                            "mcqFullMarks",
                            Math.max(0, numericFullMarks - amount),
                            { shouldDirty: true },
                          );
                        }}
                        className={`${inputClass} ${
                          examType === "mcq" || isStructureLocked
                            ? "bg-slate-50 text-slate-400"
                            : ""
                        }`}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-3 py-2.5">
                    <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold text-indigo-950">
                      <Sparkles className="size-3.5 text-indigo-600" />
                      Marks breakdown
                    </div>
                    <div className="grid grid-cols-3 divide-x divide-indigo-100 text-center">
                      <div>
                        <p className="text-[9px] text-slate-500">MCQ</p>
                        <p className="text-xs font-bold tabular-nums text-slate-900">
                          {numericMcqMarks}
                        </p>
                      </div>
                      <div>
                        <p className="text-[9px] text-slate-500">Written</p>
                        <p className="text-xs font-bold tabular-nums text-slate-900">
                          {numericWrittenMarks}
                        </p>
                      </div>
                      <div>
                        <p className="text-[9px] text-slate-500">Total</p>
                        <p className="text-xs font-bold tabular-nums text-indigo-700">
                          {numericMcqMarks + numericWrittenMarks}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                    <ShieldCheck className="size-3.5 shrink-0 text-emerald-600" />
                    The split always matches the total marks.
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-1.5 text-[10px] text-slate-400">
                      <Sparkles className="size-3.5 text-indigo-400" />
                      Ready to save as a draft
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        reset();
                        setExamBatchSearch("");
                      }}
                      className="h-8 rounded-lg px-2 text-[10px] font-semibold text-slate-500 hover:text-slate-900"
                    >
                      <X className="size-3" />
                      Reset
                    </Button>
                  </div>

                  <Button
                    type="submit"
                    disabled={isSubmitting || saving}
                    className="h-10 w-full rounded-lg bg-indigo-600 text-xs font-bold text-white shadow-sm shadow-indigo-200 hover:bg-indigo-700"
                  >
                    {isSubmitting || saving ? (
                      "Saving…"
                    ) : (
                      <>
                        <Check className="size-3.5" />
                        {editingExamId
                          ? "Update exam setup"
                          : "Save exam setup"}
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>
            </aside>
          </form>

          <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[9px] text-slate-400">
            <ShieldCheck className="size-3" />
            Assessment details are visible to authorized staff only.
          </div>
        </motion.div>
      </main>
    </div>
  );
};
