import { useState, useMemo, useCallback, useEffect } from "react";
import { useForm } from "react-hook-form";
import { useGetResultSheetsQuery, useGetExamsQuery } from "../services/examApi";
import { exportResultSheetToExcel } from "../utils/exportResultSheetExcel";
import { useGetBatchesQuery } from "@/features/control-panel/control-panel-services/batch/batchApi";
import {
  BatchItem,
  ExamItem,
  ResultFilterFormValues,
  ResultSheetMeta,
  StudentResultItem,
} from "../types/ResultSheet.types";

// Extended result item type to include all Mongoose ResultSheet fields for display & editing
export interface ExtendedStudentResultItem extends StudentResultItem {
  department?: string;
  source?: "internal" | "external";
  fullMarks?: number;
  mcqAnswered?: number;
}

// Editable fields supported by the backend PATCH /result-sheets endpoint
export interface EditableRowFields {
  batch: string;
  department: string;
  source: "internal" | "external";
  fullMarks: number;
  mcqAnswered: number;
  mcqCorrect: number;
  mcqIncorrect: number;
  mcqMarks: number;
  writtenMarks: number;
  remarks: string;
}

export interface UpdateFeedback {
  type: "success" | "error";
  message: string;
}

const toSafeText = (value: unknown, fallback = ""): string => {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (typeof obj.title === "string") return obj.title;
    if (typeof obj.name === "string") return obj.name;
  }
  return fallback;
};

const normalizeResultItem = (
  item: unknown,
  fallbackRank: number,
): ExtendedStudentResultItem => {
  const record = (item && typeof item === "object" ? item : {}) as Record<
    string,
    unknown
  >;

  const examObj =
    record.examId && typeof record.examId === "object"
      ? (record.examId as Record<string, unknown>)
      : null;

  const studentObj =
    record.student && typeof record.student === "object"
      ? (record.student as Record<string, unknown>)
      : null;

  const guardianObj =
    record.guardian && typeof record.guardian === "object"
      ? (record.guardian as Record<string, unknown>)
      : null;

  const mcq = Number(record.mcq ?? record.mcqMarks ?? 0) || 0;
  const written = Number(record.written ?? record.writtenMarks ?? 0) || 0;
  const total =
    Number(
      record.total ??
        record.totalObtainedMarks ??
        record.totalMarks ??
        mcq + written,
    ) || 0;
  const rawRemarks = toSafeText(record.remarks);

  const remarks: StudentResultItem["remarks"] =
    rawRemarks ||
    (total >= 75 ? "Excellent" : total >= 60 ? "Good" : "Needs Focus");

  return {
    id: toSafeText(record._id) || toSafeText(record.id) || String(fallbackRank),
    name:
      toSafeText(record.name) ||
      toSafeText(record.studentName) ||
      toSafeText(studentObj?.name, "Unknown Student"),
    studentId: toSafeText(record.studentId) || toSafeText(record.roll, "N/A"),
    phone: toSafeText(record.phone),
    guardianName:
      toSafeText(record.guardianName) ||
      toSafeText(guardianObj?.name) ||
      toSafeText(studentObj?.guardianName, "N/A"),
    guardianPhone:
      toSafeText(record.guardianPhone) ||
      toSafeText(record.guardianMobile) ||
      toSafeText(guardianObj?.phone) ||
      toSafeText(studentObj?.guardianPhone, "N/A"),
    batch: toSafeText(record.batch) || toSafeText(record.batchTitle, "N/A"),
    session: toSafeText(record.session) || toSafeText(studentObj?.session, ""),
    department: toSafeText(record.department, ""),
    source: record.source === "external" ? "external" : "internal",
    exam:
      toSafeText(examObj?.title) ||
      toSafeText(record.examTitle) ||
      toSafeText(record.exam, "N/A"),
    examId: toSafeText(examObj?._id) || toSafeText(record.examId),
    date:
      toSafeText(examObj?.date) ||
      toSafeText(record.date) ||
      toSafeText(record.examDate),
    mcq,
    mcqAnswered: Number(record.mcqAnswered ?? 0) || 0,
    correct:
      Number(
        record.correct ?? record.mcqCorrect ?? record.correctAnswers ?? 0,
      ) || 0,
    incorrect:
      Number(
        record.incorrect ?? record.mcqIncorrect ?? record.wrongAnswers ?? 0,
      ) || 0,
    written,
    total,
    fullMarks: Number(record.fullMarks ?? 100) || 100,
    percentage: Number(record.percentage ?? total) || 0,
    rank:
      Number(record.meritPosition ?? record.rank ?? fallbackRank) ||
      fallbackRank,
    remarks,
  };
};

// Maps a normalized result row into an editable draft object for inline editing
const toEditableFields = (
  item: ExtendedStudentResultItem,
): EditableRowFields => ({
  batch: item.batch ?? "",
  department: item.department ?? "",
  source: item.source === "external" ? "external" : "internal",
  fullMarks: Number(item.fullMarks ?? 100),
  mcqAnswered: Number(item.mcqAnswered ?? 0),
  mcqCorrect: Number(item.correct ?? 0),
  mcqIncorrect: Number(item.incorrect ?? 0),
  mcqMarks: Number(item.mcq ?? 0),
  writtenMarks: Number(item.written ?? 0),
  remarks: item.remarks ?? "",
});

export function useResultSheetList() {
  const filterForm = useForm<ResultFilterFormValues>({
    defaultValues: {
      studentId: "",
      studentStartId: "",
      studentEndId: "",
      batchTitle: "all",
      examId: "all",
      session: "all",
    },
  });

  const watchedFilters = filterForm.watch();
  const {
    studentId,
    studentStartId,
    studentEndId,
    batchTitle: selectedBatchTitle,
    examId: selectedExamId,
    session,
  } = watchedFilters;

  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number | "all">(10);
  const [mobileNav, setMobileNav] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [activeNav, setActiveNav] = useState<string>("Results");

  // ============================================================================
  // RESULT SHEET UPDATE STATES (Single & Bulk Inline Editing)
  // ============================================================================

  // Stores studentIds currently checked via table row checkboxes for bulk actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Holds draft edits keyed by studentId so multiple rows can be edited at once
  const [editingRows, setEditingRows] = useState<
    Record<string, EditableRowFields>
  >({});

  // Tracks active PATCH API request state to disable inputs/buttons while saving
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Stores success or error banner feedback after a PATCH update attempt
  const [feedback, setFeedback] = useState<UpdateFeedback | null>(null);

  const [debouncedStudentId, setDebouncedStudentId] =
    useState<string>(studentId);
  const [debouncedStartId, setDebouncedStartId] =
    useState<string>(studentStartId);
  const [debouncedEndId, setDebouncedEndId] = useState<string>(studentEndId);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedStudentId(studentId);
      setDebouncedStartId(studentStartId);
      setDebouncedEndId(studentEndId);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [studentId, studentStartId, studentEndId]);

  // 1. Batches
  const { data: batchesResponse, isLoading: isLoadingBatches } =
    useGetBatchesQuery("");

  const batches: BatchItem[] = useMemo(() => {
    const raw =
      (batchesResponse as { data?: unknown })?.data ?? batchesResponse ?? [];
    if (!Array.isArray(raw)) return [];
    return raw.map((item: unknown, idx: number) => {
      const record = (item && typeof item === "object" ? item : {}) as Record<
        string,
        unknown
      >;
      const title =
        toSafeText(record.title) ||
        toSafeText(record.name) ||
        `Batch ${idx + 1}`;
      return {
        _id: toSafeText(record._id) || toSafeText(record.id) || title,
        title,
      };
    });
  }, [batchesResponse]);

  // 2. Exams
  const {
    data: examsResponse,
    isLoading: isLoadingExams,
    refetch: refetchExams,
  } = useGetExamsQuery(undefined);

  const exams: ExamItem[] = useMemo(() => {
    const raw =
      (examsResponse as { data?: unknown })?.data ?? examsResponse ?? [];
    if (!Array.isArray(raw)) return [];
    return raw.map((item: unknown, idx: number) => {
      const record = (item && typeof item === "object" ? item : {}) as Record<
        string,
        unknown
      >;
      return {
        _id: toSafeText(record._id) || toSafeText(record.id) || String(idx),
        title: toSafeText(record.title, "Untitled Exam"),
        date: toSafeText(record.date) || toSafeText(record.examDate),
        session: toSafeText(record.session),
      };
    });
  }, [examsResponse]);

  // 3. Paginated & Filtered Result Sheets from Backend
  const {
    data: resultsResponse,
    isLoading: isLoadingResults,
    isFetching: isFetchingResults,
    isError,
    error,
    refetch: refetchResults,
  } = useGetResultSheetsQuery({
    studentId: debouncedStudentId.trim() || undefined,
    studentStartId: debouncedStartId.trim() || undefined,
    studentEndId: debouncedEndId.trim() || undefined,
    batch: selectedBatchTitle !== "all" ? selectedBatchTitle : undefined,
    examId: selectedExamId !== "all" ? selectedExamId : undefined,
    session:
      session.trim() && session.trim().toLowerCase() !== "all"
        ? session.trim()
        : undefined,
    page: pageSize === "all" ? 1 : page,
    limit: pageSize,
  });

  const meta: ResultSheetMeta = useMemo(() => {
    const rawMeta = resultsResponse?.meta;
    const total = Number(rawMeta?.total ?? 0);
    const resolvedLimit: number | "all" =
      rawMeta?.limit === "all" || pageSize === "all"
        ? "all"
        : Math.max(1, Number(rawMeta?.limit ?? pageSize) || 5);

    const totalPages =
      resolvedLimit === "all"
        ? 1
        : Math.max(
            1,
            Number(rawMeta?.totalPages ?? Math.ceil(total / resolvedLimit)) ||
              1,
          );

    return {
      page: Number(rawMeta?.page ?? page) || 1,
      limit: resolvedLimit,
      total,
      totalPages,
    };
  }, [resultsResponse, page, pageSize]);

  useEffect(() => {
    if (page > meta.totalPages) {
      setPage(meta.totalPages);
    }
  }, [page, meta.totalPages]);

  const results: ExtendedStudentResultItem[] = useMemo(() => {
    const raw = resultsResponse?.data ?? [];
    if (!Array.isArray(raw)) return [];
    const numericLimit =
      typeof meta.limit === "number" ? meta.limit : raw.length;
    const startRank =
      meta.limit === "all" ? 1 : (meta.page - 1) * numericLimit + 1;
    return raw.map((item, idx) => normalizeResultItem(item, startRank + idx));
  }, [resultsResponse, meta.page, meta.limit]);

  // Dynamic session options derived from exams + results
  const sessionOptions: string[] = useMemo(() => {
    const set = new Set<string>();
    exams.forEach((e) => {
      if (e.session?.trim()) set.add(e.session.trim());
    });
    results.forEach((r) => {
      if (r.session?.trim()) set.add(r.session.trim());
    });
    return Array.from(set);
  }, [exams, results]);

  // Safe pagination range display (fixes NaN when limit === "all")
  const paginationRange = useMemo(() => {
    if (meta.total === 0 || results.length === 0) {
      return { start: 0, end: 0 };
    }
    if (meta.limit === "all" || pageSize === "all") {
      return { start: 1, end: meta.total };
    }
    const numericLimit = Number(pageSize) || 5;
    const start = (page - 1) * numericLimit + 1;
    const end = Math.min(start + results.length - 1, meta.total);
    return { start, end };
  }, [meta.total, meta.limit, page, pageSize, results.length]);

  const avg = useMemo(() => {
    if (!results.length) return 0;
    const sum = results.reduce(
      (acc, item) => acc + (item.percentage ?? item.total),
      0,
    );
    return Math.round(sum / results.length);
  }, [results]);

  const topPerformersCount = useMemo(
    () =>
      results?.filter(
        (item) => item.remarks === "Excellent" || item.remarks === "Best",
      )?.length,
    [results],
  );

  const latestAssessment = useMemo(() => {
    if (selectedExamId !== "all") {
      const found = exams.find((e) => e._id === selectedExamId);
      if (found) {
        return {
          title: found.title,
          date: found.date || "Published",
        };
      }
    }
    if (exams.length > 0) {
      return {
        title: exams[0].title,
        date: exams[0].date || "Published",
      };
    }
    if (results.length > 0) {
      return {
        title: results[0].exam,
        date: results[0].date || "Published",
      };
    }
    return { title: "No assessment", date: "—" };
  }, [exams, results, selectedExamId]);

  const handleFilterChange = useCallback(
    (field: keyof ResultFilterFormValues, value: string) => {
      filterForm.setValue(field, value);
      if (
        field !== "studentId" &&
        field !== "studentStartId" &&
        field !== "studentEndId"
      ) {
        setPage(1);
      }
    },
    [filterForm],
  );

  const resetFilters = useCallback(() => {
    filterForm.reset({
      studentId: "",
      studentStartId: "",
      studentEndId: "",
      batchTitle: "all",
      examId: "all",
      session: "all",
    });
    setDebouncedStudentId("");
    setDebouncedStartId("");
    setDebouncedEndId("");
    setPage(1);
  }, [filterForm]);

  const isFiltered =
    Boolean(studentId.trim()) ||
    Boolean(studentStartId.trim()) ||
    Boolean(studentEndId.trim()) ||
    (Boolean(session.trim()) && session.trim().toLowerCase() !== "all") ||
    selectedBatchTitle !== "all" ||
    selectedExamId !== "all";

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetchResults(), refetchExams()]);
    } finally {
      window.setTimeout(() => setRefreshing(false), 400);
    }
  }, [refetchResults, refetchExams]);

  const handleExportExcel = useCallback(() => {
    if (results.length === 0) return;
    setIsExporting(true);
    try {
      const selectedExamObj = exams.find((e) => e._id === selectedExamId);
      exportResultSheetToExcel({
        results,
        batchName:
          selectedBatchTitle === "all" ? "All Batches" : selectedBatchTitle,
        examName: selectedExamObj?.title || "All Exams",
        session:
          !session.trim() || session.trim().toLowerCase() === "all"
            ? "All Sessions"
            : session.trim(),
        fileName: "examination-results.xlsx",
      });
    } finally {
      setIsExporting(false);
    }
  }, [results, exams, selectedBatchTitle, selectedExamId, session]);

  // ============================================================================
  // RESULT SHEET UPDATE DERIVED FLAGS & HANDLERS
  // ============================================================================

  // True when at least one row is currently in inline edit mode
  const isEditingAny = useMemo(
    () => Object.keys(editingRows).length > 0,
    [editingRows],
  );

  // Number of rows currently staged for editing
  const editedCount = useMemo(
    () => Object.keys(editingRows).length,
    [editingRows],
  );

  // True when every visible row in the current page is selected
  const allVisibleSelected = useMemo(
    () =>
      results.length > 0 &&
      results.every((r) => selectedIds.includes(r.studentId)),
    [results, selectedIds],
  );

  // Toggles selection for all currently visible student rows
  const toggleSelectAll = useCallback(() => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(results.map((r) => r.studentId));
    }
  }, [allVisibleSelected, results]);

  // Toggles selection for a single student row by studentId
  const toggleSelectRow = useCallback((targetStudentId: string) => {
    setSelectedIds((prev) =>
      prev.includes(targetStudentId)
        ? prev.filter((id) => id !== targetStudentId)
        : [...prev, targetStudentId],
    );
  }, []);

  // Opens inline edit mode for a single student row
  const startSingleEdit = useCallback((item: ExtendedStudentResultItem) => {
    setFeedback(null);
    setEditingRows({ [item.studentId]: toEditableFields(item) });
  }, []);

  // Opens inline edit mode for either checked rows or all visible filtered rows
  const startBulkEdit = useCallback(
    (onlySelected: boolean) => {
      setFeedback(null);
      const targetList = onlySelected
        ? results.filter((r) => selectedIds.includes(r.studentId))
        : results;

      if (targetList.length === 0) return;

      const draftMap: Record<string, EditableRowFields> = {};
      targetList.forEach((item) => {
        draftMap[item.studentId] = toEditableFields(item);
      });
      setEditingRows(draftMap);
    },
    [results, selectedIds],
  );

  // Discards all unsaved inline edits and clears feedback
  const cancelEditing = useCallback(() => {
    setEditingRows({});
    setFeedback(null);
  }, []);

  // Updates a single field inside a student's staged edit draft
  const handleFieldChange = useCallback(
    <K extends keyof EditableRowFields>(
      targetStudentId: string,
      field: K,
      value: EditableRowFields[K],
    ) => {
      setEditingRows((prev) => {
        const current = prev[targetStudentId];
        if (!current) return prev;
        return {
          ...prev,
          [targetStudentId]: { ...current, [field]: value },
        };
      });
    },
    [],
  );

  // Computes diff-only PATCH payload and submits single or bulk updates to backend
  const handleSaveUpdates = useCallback(async () => {
    setFeedback(null);

    // Resolve required session & examId from active filters or fallback to row data
    const activeSession =
      session.trim() && session.trim().toLowerCase() !== "all"
        ? session.trim()
        : results[0]?.session || "";

    const activeExamId =
      selectedExamId !== "all" ? selectedExamId : results[0]?.examId || "";

    if (!activeSession || !activeExamId) {
      setFeedback({
        type: "error",
        message:
          "Please select a specific Session and Exam from the filters before saving updates.",
      });
      return;
    }

    // Build diff-only update objects so untouched fields are never overwritten
    const updates: Array<Record<string, unknown>> = [];

    for (const [targetStudentId, draft] of Object.entries(editingRows)) {
      const original = results.find((r) => r.studentId === targetStudentId);
      if (!original) continue;

      const orig = toEditableFields(original);
      const diff: Record<string, unknown> = { studentId: targetStudentId };
      let hasChanges = false;

      (Object.keys(draft) as Array<keyof EditableRowFields>).forEach((key) => {
        if (draft[key] !== orig[key]) {
          diff[key] = draft[key];
          hasChanges = true;
        }
      });

      if (hasChanges) {
        updates.push(diff);
      }
    }

    if (updates.length === 0) {
      setFeedback({
        type: "error",
        message: "No changes detected to save.",
      });
      return;
    }

    // Use single-student format for 1 update, or bulk updates array for multiple
    const payload =
      updates.length === 1
        ? {
            session: activeSession,
            examId: activeExamId,
            ...updates[0],
          }
        : {
            session: activeSession,
            examId: activeExamId,
            updates,
          };

    try {
      setIsSaving(true);
      // Note: Replace URL or swap with an RTK Query mutation from examApi if configured
      const response = await fetch("/api/v1/result-sheets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to update result sheets.");
      }

      setEditingRows({});
      setSelectedIds([]);
      setFeedback({
        type: "success",
        message:
          data.message || `Updated ${updates.length} student result sheet(s).`,
      });

      // Re-fetch results so auto-calculated total, percentage, remarks, and meritPosition appear
      await refresh();
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Something went wrong while updating.";
      setFeedback({
        type: "error",
        message,
      });
    } finally {
      setIsSaving(false);
    }
  }, [editingRows, results, selectedExamId, session, refresh]);

  return {
    studentId,
    studentStartId,
    studentEndId,
    session,
    sessionOptions,
    selectedBatchTitle,
    selectedExamId,
    isFiltered,
    handleFilterChange,
    resetFilters,
    batches,
    exams,
    results,
    meta,
    paginationRange,
    isLoading: isLoadingResults || isLoadingBatches || isLoadingExams,
    isFetching: isFetchingResults,
    isExporting,
    isError,
    error,
    avg,
    topPerformersCount,
    latestAssessment,
    page,
    setPage,
    pageSize,
    setPageSize,
    mobileNav,
    setMobileNav,
    refreshing,
    activeNav,
    setActiveNav,
    refresh,
    handleExportExcel,
    // Update exports
    selectedIds,
    editingRows,
    isEditingAny,
    editedCount,
    allVisibleSelected,
    isSaving,
    feedback,
    setFeedback,
    toggleSelectAll,
    toggleSelectRow,
    startSingleEdit,
    startBulkEdit,
    cancelEditing,
    handleFieldChange,
    handleSaveUpdates,
  };
}
