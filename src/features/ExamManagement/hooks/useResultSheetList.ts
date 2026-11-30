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
): StudentResultItem => {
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
  const total = Number(record.total ?? record.totalMarks ?? mcq + written) || 0;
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
    correct: Number(record.correct ?? record.correctAnswers ?? 0) || 0,
    incorrect: Number(record.incorrect ?? record.wrongAnswers ?? 0) || 0,
    written,
    total,
    percentage: Number(record.percentage ?? total) || total,
    rank:
      Number(record.meritPosition ?? record.rank ?? fallbackRank) ||
      fallbackRank,
    remarks,
  };
};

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
  const [pageSize, setPageSize] = useState<number | "all">(5);
  const [mobileNav, setMobileNav] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [activeNav, setActiveNav] = useState<string>("Results");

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

  const results: StudentResultItem[] = useMemo(() => {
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
    () => results?.filter((item) => item.remarks === "Excellent")?.length,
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
  };
}
