import { useState, useMemo, useCallback, useEffect } from "react";
import { useForm } from "react-hook-form";
import {
  useGetResultSheetsQuery,
  useGetExamsQuery,
  useUpdateStudentResultMutation,
  useDeleteResultSheetsMutation,
} from "../services/examApi";
import { exportResultSheetToExcel } from "../utils/exportResultSheetExcel";
import { useGetBatchesQuery } from "@/features/control-panel/control-panel-services/batch/batchApi";
import {
  BatchItem,
  ExamItem,
  ResultFilterFormValues,
  ResultSheetMeta,
  StudentResultItem,
} from "../types/ResultSheet.types";

const isValidObjectId = (value: string): boolean =>
  /^[a-fA-F0-9]{24}$/.test(value.trim());

// Extended result item type to include all Mongoose ResultSheet fields for display & editing
export interface ExtendedStudentResultItem extends StudentResultItem {
  mcqMarks: number;
  writtenMarks: number;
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

interface ExceededStudentInfo {
  studentId: string;
  studentName?: string;
  obtained: number;
  fullMarks: number;
}

interface UpdateStudentResultResponse {
  success: boolean;
  message?: string;
  meta?: {
    totalRequested?: number;
    updatedCount?: number;
    exceededCount?: number;
    exceededStudents?: ExceededStudentInfo[];
    notFoundIds?: string[];
  };
  data?: unknown;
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
    id: toSafeText(record._id) || toSafeText(record.id) || "",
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
    mcqMarks: mcq,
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
    writtenMarks: written,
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
  mcqMarks: Number(item.mcqMarks ?? item.mcq ?? 0),
  writtenMarks: Number(item.writtenMarks ?? item.written ?? 0),
  remarks: item.remarks ?? "",
});

const formatExceededList = (list: ExceededStudentInfo[]): string =>
  list
    .map((s) =>
      s.studentName
        ? `${s.studentName} (ID: ${s.studentId} — ${s.obtained}/${s.fullMarks})`
        : `ID: ${s.studentId} (${s.obtained}/${s.fullMarks})`,
    )
    .join(", ");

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

  // Result Sheet Selection (row.id / _id), Inline Editing & Delete States
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingRows, setEditingRows] = useState<
    Record<string, EditableRowFields>
  >({});
  const [deletingId, setDeletingId] = useState<string | null>(null);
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

  const [updateStudentResult, { isLoading: isSaving }] =
    useUpdateStudentResultMutation();

  const [deleteResultSheets, { isLoading: isDeleting }] =
    useDeleteResultSheetsMutation();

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
      results.filter(
        (item) => item.remarks === "Excellent" || item.remarks === "Best",
      ).length,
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
    setSelectedIds([]);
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
  // SELECTION, INLINE EDITING & DELETE DERIVED FLAGS & HANDLERS
  // ============================================================================

  const isEditingAny = useMemo(
    () => Object.keys(editingRows).length > 0,
    [editingRows],
  );

  const editedCount = useMemo(
    () => Object.keys(editingRows).length,
    [editingRows],
  );

  const selectedCount = selectedIds.length;
  const hasSelectedRows = selectedCount > 0;

  // Uses unique row.id (_id) so selection works safely for both Bulk Edit and Bulk Delete
  const allVisibleSelected = useMemo(
    () =>
      results.length > 0 && results.every((r) => selectedIds.includes(r.id)),
    [results, selectedIds],
  );

  const toggleSelectAll = useCallback(() => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(results.map((r) => r.id));
    }
  }, [allVisibleSelected, results]);

  const toggleSelectRow = useCallback((rowId: string) => {
    setSelectedIds((prev) =>
      prev.includes(rowId)
        ? prev.filter((id) => id !== rowId)
        : [...prev, rowId],
    );
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedIds([]);
  }, []);

  const startSingleEdit = useCallback((item: ExtendedStudentResultItem) => {
    setFeedback(null);
    setEditingRows({ [item.studentId]: toEditableFields(item) });
  }, []);

  const startBulkEdit = useCallback(
    (onlySelected: boolean) => {
      setFeedback(null);
      const targetList = onlySelected
        ? results.filter((r) => selectedIds.includes(r.id))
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

  const cancelEditing = useCallback(() => {
    setEditingRows({});
    setFeedback(null);
  }, []);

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

  const handleSaveUpdates = useCallback(async () => {
    setFeedback(null);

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

    const validUpdates: Array<Record<string, unknown>> = [];
    const exceededStudents: ExceededStudentInfo[] = [];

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

      if (!hasChanges) continue;

      const nextMcq = Number(draft.mcqMarks ?? orig.mcqMarks);
      const nextWritten = Number(draft.writtenMarks ?? orig.writtenMarks);
      const nextFullMarks = Number(draft.fullMarks ?? orig.fullMarks);
      const nextObtained = Number((nextMcq + nextWritten).toFixed(2));

      if (nextObtained > nextFullMarks) {
        exceededStudents.push({
          studentId: targetStudentId,
          studentName: original.name,
          obtained: nextObtained,
          fullMarks: nextFullMarks,
        });
        continue;
      }

      validUpdates.push(diff);
    }

    if (validUpdates.length === 0) {
      if (exceededStudents.length > 0) {
        setFeedback({
          type: "error",
          message: `0 student(s) updated. ${exceededStudents.length} student(s) exceeded full marks and were NOT updated: ${formatExceededList(exceededStudents)}`,
        });
      } else {
        setFeedback({
          type: "error",
          message: "No changes detected to save.",
        });
      }
      return;
    }

    const payload =
      validUpdates.length === 1
        ? {
            session: activeSession,
            examId: activeExamId,
            ...validUpdates[0],
          }
        : {
            session: activeSession,
            examId: activeExamId,
            updates: validUpdates,
          };

    try {
      const responseData = (await updateStudentResult(
        payload,
      ).unwrap()) as UpdateStudentResultResponse;

      if (!responseData.success) {
        throw new Error(
          responseData.message || "Failed to update result sheets.",
        );
      }

      const updatedCount =
        responseData.meta?.updatedCount ?? validUpdates.length;

      const combinedExceededMap = new Map<string, ExceededStudentInfo>();
      exceededStudents.forEach((s) => combinedExceededMap.set(s.studentId, s));
      (responseData.meta?.exceededStudents ?? []).forEach((s) =>
        combinedExceededMap.set(s.studentId, s),
      );

      const allExceeded = Array.from(combinedExceededMap.values());
      const exceededCount = allExceeded.length;
      const exceededStudentIdSet = new Set(allExceeded.map((s) => s.studentId));

      setEditingRows((prev) => {
        const next: Record<string, EditableRowFields> = {};
        for (const [id, row] of Object.entries(prev)) {
          if (exceededStudentIdSet.has(id)) {
            next[id] = row;
          }
        }
        return next;
      });

      const exceededRowIdSet = new Set(
        results
          .filter((r) => exceededStudentIdSet.has(r.studentId))
          .map((r) => r.id),
      );
      setSelectedIds((prev) => prev.filter((id) => exceededRowIdSet.has(id)));

      if (exceededCount > 0) {
        setFeedback({
          type: "error",
          message: `${updatedCount} student(s) updated successfully. ${exceededCount} student(s) exceeded full marks and were NOT updated: ${formatExceededList(allExceeded)}`,
        });
      } else {
        setFeedback({
          type: "success",
          message:
            responseData.message ||
            `Successfully updated ${updatedCount} student result sheet(s).`,
        });
      }

      await refresh();
    } catch (err: unknown) {
      const apiError = err as { data?: { message?: string }; message?: string };
      const message =
        apiError?.data?.message ||
        apiError?.message ||
        "Something went wrong while updating.";

      setFeedback({
        type: "error",
        message,
      });
    }
  }, [
    editingRows,
    results,
    selectedExamId,
    session,
    refresh,
    updateStudentResult,
  ]);

  // Single Delete Handler
  const handleSingleDelete = useCallback(
    async (rowId: string) => {
      const cleanId = rowId?.trim();
      if (!cleanId) {
        setFeedback({
          type: "error",
          message: "Invalid result sheet ID. Unable to delete.",
        });
        return;
      }

      setFeedback(null);
      setDeletingId(cleanId);

      try {
        const responseData = await deleteResultSheets({
          ids: [cleanId],
        }).unwrap();

        if (!responseData.success) {
          throw new Error(
            responseData.message || "Failed to delete result sheet.",
          );
        }

        const deletedItem = results.find((r) => r.id === cleanId);
        if (deletedItem) {
          setEditingRows((prev) => {
            const next = { ...prev };
            delete next[deletedItem.studentId];
            return next;
          });
        }

        setSelectedIds((prev) => prev.filter((id) => id !== cleanId));
        setFeedback({
          type: "success",
          message: responseData.message || "Result sheet deleted successfully.",
        });

        await refresh();
      } catch (err: unknown) {
        const apiError = err as {
          data?: { message?: string };
          message?: string;
        };
        setFeedback({
          type: "error",
          message:
            apiError?.data?.message ||
            apiError?.message ||
            "Failed to delete result sheet.",
        });
      } finally {
        setDeletingId(null);
      }
    },
    [deleteResultSheets, results, refresh],
  );

  // Bulk Delete Handler
  const handleBulkDelete = useCallback(async () => {
    const validIds = Array.from(
      new Set(selectedIds.map((id) => id?.trim()).filter(Boolean)),
    );

    if (validIds.length === 0) {
      setFeedback({
        type: "error",
        message: "Please select at least one result sheet to delete.",
      });
      return;
    }

    setFeedback(null);

    try {
      const responseData = await deleteResultSheets({
        ids: validIds,
      }).unwrap();

      if (!responseData.success) {
        throw new Error(
          responseData.message || "Failed to delete selected result sheets.",
        );
      }

      const deletedCount = responseData.meta?.deletedCount ?? validIds.length;
      const deletedSet = new Set(validIds);

      setEditingRows((prev) => {
        const next = { ...prev };
        results.forEach((r) => {
          if (deletedSet.has(r.id)) {
            delete next[r.studentId];
          }
        });
        return next;
      });

      setSelectedIds([]);
      setFeedback({
        type: "success",
        message:
          responseData.message ||
          `Successfully deleted ${deletedCount} result sheet(s).`,
      });

      await refresh();
    } catch (err: unknown) {
      const apiError = err as {
        data?: { message?: string };
        message?: string;
      };
      setFeedback({
        type: "error",
        message:
          apiError?.data?.message ||
          apiError?.message ||
          "Failed to delete selected result sheets.",
      });
    }
  }, [selectedIds, deleteResultSheets, results, refresh]);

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
    // Selection, Edit & Delete exports
    selectedIds,
    selectedCount,
    hasSelectedRows,
    editingRows,
    isEditingAny,
    editedCount,
    allVisibleSelected,
    isSaving,
    isDeleting,
    deletingId,
    feedback,
    setFeedback,
    toggleSelectAll,
    toggleSelectRow,
    clearSelection,
    startSingleEdit,
    startBulkEdit,
    cancelEditing,
    handleFieldChange,
    handleSaveUpdates,
    handleSingleDelete,
    handleBulkDelete,
  };
}
