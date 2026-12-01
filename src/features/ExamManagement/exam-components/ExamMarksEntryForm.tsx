import { useMemo, useRef, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Loader2,
  FileSpreadsheet,
  Search,
  CheckCircle2,
  GraduationCap,
  Upload,
  X,
  Check,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { useExamMarksEntry } from "../hooks/useExamMarksEntry";

type StudentRowItem = {
  _formIndex: number;
  studentId?: string;
  name?: string;
  phone?: string;
  guardianName?: string;
  guardianPhone?: string;
  department?: string;
  batch?: string;
  source?: string;
  mcqAnswered?: number;
  mcqCorrect?: number;
  mcqIncorrect?: number;
  mcqMarks?: number;
  writtenMarks?: number;
};

type BatchOption = {
  _id?: string;
  id?: string;
  title?: string;
  name?: string;
  session?: string;
};

type ExamOption = {
  _id?: string;
  id?: string;
  title?: string;
  name?: string;
  batchId?: string;
  batch?: string;
  session?: string;
  mcqFullMarks?: number;
  writtenFullMarks?: number;
  fullMarks?: number;
};

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="mb-1.5 block text-xs font-medium text-slate-700">
      {children}
    </label>
  );
}

const toNum = (val: unknown): number => {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
};

export function ExamMarksEntryForm() {
  const {
    form,
    allFieldsLength,
    batches,
    exams,
    students,
    selectedExam,
    excelFileName,
    isBatchLoading,
    isStudentLoading,
    isLoadingExams,
    isSubmitting,
    studentSearchQuery,
    setStudentSearchQuery,
    startStudentId,
    setStartStudentId,
    endStudentId,
    setEndStudentId,
    session,
    setSession,
    sessionOptions,
    handleExcelUpload,
    handleClearForm,
    onSubmit,
  } = useExamMarksEntry();

  const {
    register,
    setValue,
    watch,
    getValues,
    formState: { errors },
  } = form;

  const selectedBatchId = watch("batchId");
  const selectedExamId = watch("examId");
  const watchedStudentsMarks = watch("studentsMarks");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [draftSaved, setDraftSaved] = useState(false);
  const [saved, setSaved] = useState(false);

  const normalizedBatches = useMemo<BatchOption[]>(() => {
    if (!Array.isArray(batches)) return [];
    return batches as BatchOption[];
  }, [batches]);

  const filteredExams = useMemo<ExamOption[]>(() => {
    if (!Array.isArray(exams)) return [];
    const list = exams as ExamOption[];

    if (!selectedBatchId) return list;

    return list.filter((exam) => {
      const examBatchId =
        typeof exam.batchId === "object" && exam.batchId !== null
          ? String((exam.batchId as { _id?: string })._id ?? "")
          : String(exam.batchId ?? exam.batch ?? "");
      return !examBatchId || examBatchId === String(selectedBatchId);
    });
  }, [exams, selectedBatchId]);

  const filteredStudents = useMemo<StudentRowItem[]>(() => {
    const list = (Array.isArray(students) ? students : []) as StudentRowItem[];
    const startVal = startStudentId.trim().toLowerCase();
    const endVal = endStudentId.trim().toLowerCase();

    if (!startVal && !endVal) return list;

    const extractDigits = (idStr?: string) => {
      const match = String(idStr ?? "").match(/\d+/g);
      return match ? Number(match[match.length - 1]) : NaN;
    };

    const startNum = Number(startVal);
    const endNum = Number(endVal);
    const hasNumericRange =
      startVal !== "" &&
      endVal !== "" &&
      Number.isFinite(startNum) &&
      Number.isFinite(endNum);

    return list.filter((student) => {
      const sid = String(student.studentId ?? "").toLowerCase();

      if (hasNumericRange) {
        const currentNum = extractDigits(student.studentId);
        if (!Number.isFinite(currentNum)) return false;
        const min = Math.min(startNum, endNum);
        const max = Math.max(startNum, endNum);
        return currentNum >= min && currentNum <= max;
      }

      if (startVal && endVal) {
        return sid >= startVal && sid <= endVal;
      }
      if (startVal) {
        return sid.includes(startVal);
      }
      if (endVal) {
        return sid.includes(endVal);
      }
      return true;
    });
  }, [students, startStudentId, endStudentId]);

  const maxMcqMarks = selectedExam?.mcqFullMarks ?? 50;
  const maxWrittenMarks = selectedExam?.writtenFullMarks ?? 50;

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 2500);
    return () => clearTimeout(timer);
  }, [saved]);

  useEffect(() => {
    if (!draftSaved) return;
    const timer = setTimeout(() => setDraftSaved(false), 2500);
    return () => clearTimeout(timer);
  }, [draftSaved]);

  const handleBatchChange = (value: string) => {
    setValue("batchId", value === "__all__" ? "" : value, {
      shouldValidate: true,
      shouldDirty: true,
    });
    setValue("examId", "", {
      shouldValidate: true,
      shouldDirty: true,
    });
    setStudentSearchQuery("");
    setStartStudentId("");
    setEndStudentId("");
  };

  const handleExamChange = (value: string) => {
    setValue("examId", value, {
      shouldValidate: true,
      shouldDirty: true,
    });
  };

  const handleReset = () => {
    handleClearForm();
    setDraftSaved(false);
    setSaved(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDraft = () => {
    try {
      const currentValues = getValues();
      localStorage.setItem(
        "exam_marks_entry_draft_v1",
        JSON.stringify({
          session,
          batchId: currentValues.batchId,
          examId: currentValues.examId,
          studentsMarks: currentValues.studentsMarks,
          savedAt: new Date().toISOString(),
        }),
      );
      setDraftSaved(true);
    } catch {
      setDraftSaved(false);
    }
  };

  const handleSubmitWrapper = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    await onSubmit(event);
    if (!isSubmitting && Object.keys(errors).length === 0) {
      setSaved(true);
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 capitalize">
      <main className="mx-auto max-w-full px-4 pb-10 pt-8 sm:px-5 lg:px-5">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: "easeOut" }}
        >
          <form onSubmit={handleSubmitWrapper} noValidate>
            <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                  Exam marks entry
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Record and review student scores.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                onClick={handleReset}
                className="h-8 self-start px-2 text-xs text-slate-500 sm:self-auto"
              >
                Reset
              </Button>
            </div>

            <Card className="overflow-visible rounded-xl border-slate-200 bg-white shadow-none">
              <CardHeader className="border-b border-slate-100 px-4 py-3 sm:px-5">
                <CardTitle className="text-sm font-medium">
                  Exam details
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 sm:p-5">
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div>
                    <FieldLabel>
                      Academic session <span className="text-rose-500">*</span>
                    </FieldLabel>
                    <Select
                      value={session}
                      onValueChange={(value) => setSession(value)}
                    >
                      <SelectTrigger className="h-10 w-full rounded-lg border-slate-200 bg-white text-xs">
                        <SelectValue placeholder="Choose session" />
                      </SelectTrigger>
                      <SelectContent>
                        {(Array.isArray(sessionOptions) &&
                        sessionOptions.length > 0
                          ? sessionOptions
                          : ["2024–2025", "2023–2024", "2022–2023"]
                        ).map((opt) => {
                          const optionValue =
                            typeof opt === "string"
                              ? opt
                              : String(
                                  (opt as { value?: string; label?: string })
                                    .value ??
                                    (opt as { label?: string }).label ??
                                    "",
                                );
                          const optionLabel =
                            typeof opt === "string"
                              ? opt
                              : String(
                                  (opt as { label?: string; value?: string })
                                    .label ??
                                    (opt as { value?: string }).value ??
                                    "",
                                );
                          if (!optionValue) return null;
                          return (
                            <SelectItem key={optionValue} value={optionValue}>
                              {optionLabel}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <FieldLabel>
                      Select batch{" "}
                      <span className="font-normal text-slate-400">
                        (optional)
                      </span>
                    </FieldLabel>
                    <Select
                      value={selectedBatchId || "__all__"}
                      onValueChange={handleBatchChange}
                      disabled={isBatchLoading}
                    >
                      <SelectTrigger className="h-10 w-full rounded-lg border-slate-200 bg-white text-xs">
                        <SelectValue
                          placeholder={
                            isBatchLoading
                              ? "Loading batches..."
                              : "Choose batch"
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__all__">All batches</SelectItem>
                        {normalizedBatches?.map((b, idx) => {
                          const bId = String(b._id ?? b.id ?? idx);
                          const bTitle = String(b.title ?? b.name ?? bId);
                          return (
                            <SelectItem key={bId} value={bId}>
                              {bTitle}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <FieldLabel>
                      Examination <span className="text-rose-500">*</span>
                    </FieldLabel>
                    <Select
                      value={selectedExamId || ""}
                      onValueChange={handleExamChange}
                      disabled={isLoadingExams}
                    >
                      <SelectTrigger className="h-10 w-full rounded-lg border-slate-200 bg-white text-xs">
                        <SelectValue
                          placeholder={
                            isLoadingExams ? "Loading exams..." : "Choose exam"
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {filteredExams?.map((ex, idx) => {
                          const eId = String(ex._id ?? ex.id ?? idx);
                          const eTitle = String(ex.title ?? ex.name ?? eId);
                          return (
                            <SelectItem key={eId} value={eId}>
                              {eTitle}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                    {errors?.examId && (
                      <p className="mt-1 text-[11px] text-rose-500">
                        {String(errors.examId.message ?? "Exam is required")}
                      </p>
                    )}
                  </div>

                  <div>
                    <FieldLabel>Import MCQ answers</FieldLabel>
                    <input
                      ref={fileInputRef}
                      id="excel-upload"
                      type="file"
                      accept=".xlsx"
                      className="sr-only"
                      onChange={handleExcelUpload}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex h-10 w-full items-center gap-2 rounded-lg border border-dashed border-[#cbd9d2] bg-[#f8faf8] px-3 text-left text-xs transition-colors hover:border-[#7ba192] hover:bg-[#f1f6f2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#548073]"
                    >
                      <span className="flex size-6 items-center justify-center rounded-md bg-white text-[#548073] shadow-sm">
                        <Upload className="size-3.5" />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-slate-600">
                        {excelFileName || "Choose .xlsx file"}
                      </span>
                      <FileSpreadsheet className="size-4 shrink-0 text-[#7b9a8e]" />
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>

            <section className="mt-6" aria-labelledby="students-heading">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 id="students-heading" className="text-sm font-semibold">
                  Student marks
                </h2>
                <span className="text-xs text-slate-500">
                  {filteredStudents.length} students
                </span>
              </div>

              <Card className="overflow-hidden rounded-xl border-slate-200/80 bg-white shadow-[0_2px_8px_rgba(15,23,42,.025)]">
                <div className="flex flex-col gap-2 border-b border-slate-100 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
                  <div className="relative w-full sm:max-w-[320px]">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
                    <Input
                      value={studentSearchQuery}
                      onChange={(event) =>
                        setStudentSearchQuery(event.target.value)
                      }
                      placeholder="Search students"
                      aria-label="Search students"
                      className="h-9 rounded-md border-slate-200 pl-9 pr-8 text-sm placeholder:text-slate-400"
                    />
                    {studentSearchQuery && (
                      <button
                        type="button"
                        aria-label="Clear search"
                        onClick={() => setStudentSearchQuery("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      value={startStudentId}
                      onChange={(event) =>
                        setStartStudentId(event.target.value)
                      }
                      placeholder="From ID"
                      aria-label="Student ID range start"
                      className="h-9 w-24 rounded-md border-slate-200 text-xs"
                    />
                    <span className="text-xs text-slate-400">to</span>
                    <Input
                      value={endStudentId}
                      onChange={(event) => setEndStudentId(event.target.value)}
                      placeholder="To ID"
                      aria-label="Student ID range end"
                      className="h-9 w-24 rounded-md border-slate-200 text-xs"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <Table className="min-w-245">
                    <TableHeader>
                      <TableRow className="border-slate-100 bg-slate-50/70 hover:bg-slate-50/70">
                        <TableHead className="h-10 pl-5 text-xs font-medium text-slate-500">
                          Student
                        </TableHead>
                        <TableHead className="h-10 text-xs font-medium text-slate-500">
                          Guardian
                        </TableHead>
                        <TableHead className="h-10 text-xs font-medium text-slate-500">
                          Department
                        </TableHead>
                        <TableHead className="h-10 text-center text-xs font-medium text-slate-500">
                          Answered
                        </TableHead>
                        <TableHead className="h-10 text-center text-xs font-medium text-slate-500">
                          Correct
                        </TableHead>
                        <TableHead className="h-10 text-center text-xs font-medium text-slate-500">
                          Incorrect
                        </TableHead>
                        <TableHead className="h-10 text-center text-xs font-medium text-slate-500">
                          MCQ / {maxMcqMarks}
                        </TableHead>
                        <TableHead className="h-10 text-center text-xs font-medium text-slate-500">
                          Written / {maxWrittenMarks}
                        </TableHead>
                        <TableHead className="h-10 pr-5 text-right text-xs font-medium text-slate-500">
                          Total
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {isStudentLoading ? (
                        <TableRow>
                          <TableCell colSpan={9} className="h-40 text-center">
                            <div className="inline-flex items-center gap-2 text-xs text-slate-500">
                              <Loader2 className="size-4 animate-spin text-[#32695d]" />
                              Please wait...
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : filteredStudents.length > 0 ? (
                        filteredStudents.map((student) => {
                          const formIdx = student._formIndex;
                          const rowWatched = watchedStudentsMarks?.[formIdx];
                          const mcqVal = toNum(
                            rowWatched?.mcqMarks ?? student.mcqMarks,
                          );
                          const writtenVal = toNum(
                            rowWatched?.writtenMarks ?? student.writtenMarks,
                          );

                          return (
                            <motion.tr
                              key={`${student.studentId ?? formIdx}-${formIdx}`}
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              className="border-b border-slate-100 transition-colors hover:bg-slate-50/50"
                            >
                              <TableCell className="py-3 pl-5">
                                <div className="min-w-0">
                                  <p className="whitespace-nowrap text-sm font-medium text-slate-800">
                                    {student.name || "—"}
                                  </p>
                                  <p className="mt-0.5 whitespace-nowrap font-mono text-xs text-slate-400">
                                    {student.studentId || "—"}
                                  </p>
                                </div>
                              </TableCell>
                              <TableCell>
                                <div>
                                  <p className="whitespace-nowrap text-xs font-medium text-slate-600">
                                    {student.guardianName || "—"}
                                  </p>
                                  <p className="mt-0.5 whitespace-nowrap text-xs text-slate-400">
                                    {student.guardianPhone || "—"}
                                  </p>
                                </div>
                              </TableCell>
                              <TableCell>
                                <div>
                                  <p className="text-xs font-medium text-slate-600">
                                    {student.department || "—"}
                                  </p>
                                  <p className="mt-0.5 whitespace-nowrap text-xs text-slate-400">
                                    {student.batch || "—"}
                                  </p>
                                </div>
                              </TableCell>

                              <TableCell className="text-center">
                                <Input
                                  type="number"
                                  min="0"
                                  step="1"
                                  aria-label={`${student.name ?? "Student"} answered`}
                                  {...register(
                                    `studentsMarks.${formIdx}.mcqAnswered`,
                                    {
                                      valueAsNumber: true,
                                    },
                                  )}
                                  className="mx-auto h-8 w-14 rounded-md border-slate-200 bg-white px-1 text-center text-sm tabular-nums"
                                />
                              </TableCell>

                              <TableCell className="text-center">
                                <Input
                                  type="number"
                                  min="0"
                                  step="1"
                                  aria-label={`${student.name ?? "Student"} correct`}
                                  {...register(
                                    `studentsMarks.${formIdx}.mcqCorrect`,
                                    {
                                      valueAsNumber: true,
                                    },
                                  )}
                                  className="mx-auto h-8 w-14 rounded-md border-slate-200 bg-white px-1 text-center text-sm tabular-nums"
                                />
                              </TableCell>

                              <TableCell className="text-center">
                                <Input
                                  type="number"
                                  min="0"
                                  step="1"
                                  aria-label={`${student.name ?? "Student"} incorrect`}
                                  {...register(
                                    `studentsMarks.${formIdx}.mcqIncorrect`,
                                    {
                                      valueAsNumber: true,
                                    },
                                  )}
                                  className="mx-auto h-8 w-14 rounded-md border-slate-200 bg-white px-1 text-center text-sm tabular-nums"
                                />
                              </TableCell>

                              <TableCell className="text-center">
                                <Input
                                  type="number"
                                  min="0"
                                  max={maxMcqMarks}
                                  step="any"
                                  aria-label={`${student.name ?? "Student"} mcq marks`}
                                  {...register(
                                    `studentsMarks.${formIdx}.mcqMarks`,
                                    {
                                      valueAsNumber: true,
                                    },
                                  )}
                                  className="mx-auto h-8 w-14 rounded-md border-slate-200 bg-white px-1 text-center text-sm tabular-nums"
                                />
                              </TableCell>

                              <TableCell className="text-center">
                                <Input
                                  type="number"
                                  min="0"
                                  max={maxWrittenMarks}
                                  step="any"
                                  aria-label={`${student.name ?? "Student"} written marks`}
                                  {...register(
                                    `studentsMarks.${formIdx}.writtenMarks`,
                                    {
                                      valueAsNumber: true,
                                    },
                                  )}
                                  className="mx-auto h-8 w-14 rounded-md border-slate-200 bg-white px-1 text-center text-sm tabular-nums"
                                />
                              </TableCell>

                              <TableCell className="pr-5 text-right">
                                <span className="font-mono text-sm font-semibold tabular-nums text-slate-700">
                                  {mcqVal + writtenVal}
                                </span>
                              </TableCell>
                            </motion.tr>
                          );
                        })
                      ) : (
                        <TableRow>
                          <TableCell colSpan={9} className="h-40 text-center">
                            <div className="mx-auto flex max-w-xs flex-col items-center">
                              <p className="text-sm font-medium text-slate-700">
                                No students found
                              </p>
                              <p className="mt-1 text-xs text-slate-400">
                                Try another name or ID.
                              </p>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="mt-2 text-xs"
                                onClick={() => {
                                  setStudentSearchQuery("");
                                  setStartStudentId("");
                                  setEndStudentId("");
                                }}
                              >
                                Clear filters
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
                  <span>
                    Showing {filteredStudents.length} of {allFieldsLength}{" "}
                    students
                  </span>
                  {selectedExam && (
                    <span className="inline-flex items-center gap-1 text-[#32695d]">
                      <CheckCircle2 className="size-3.5" />
                      Full marks:{" "}
                      {selectedExam.fullMarks ?? maxMcqMarks + maxWrittenMarks}
                    </span>
                  )}
                </div>
              </Card>
            </section>

            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleDraft}
                className="h-9 rounded-md border-slate-200 px-3 text-xs text-slate-600"
              >
                {draftSaved ? "Draft saved" : "Save draft"}
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-9 rounded-md bg-[#1e554a] px-4 text-xs font-medium text-white hover:bg-[#19473e]"
              >
                {isSubmitting ? (
                  <>
                    <Loader2
                      className="size-3.5 animate-spin"
                      data-icon="inline-start"
                    />
                    Submitting...
                  </>
                ) : saved ? (
                  <>
                    <Check data-icon="inline-start" />
                    Saved
                  </>
                ) : (
                  "Submit marks"
                )}
              </Button>
            </div>
          </form>
        </motion.div>
      </main>
    </div>
  );
}
