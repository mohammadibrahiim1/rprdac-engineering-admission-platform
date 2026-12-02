import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
} from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import * as XLSX from "xlsx";

import {
  BulkExamMarksFormInput,
  BulkExamMarksFormValues,
  bulkExamMarksZodSchema,
  IExam,
  IStudent,
} from "../types/ExamMarksEntry.types";

import {
  CreateResultSheetRequest,
  StudentMarkPayloadItem,
} from "../types/Exam.types";

import { useGetBatchesQuery } from "@/features/control-panel/control-panel-services/batch/batchApi";
import { useLazyGetStudentsQuery } from "@/features/admin/studentPanel/services/api/studentApi";
import {
  useGetExamsQuery,
  useCreateResultSheetsMutation,
  useGetResultSheetsQuery,
} from "../services/examApi";
import { generateSessionOptions } from "@/features/admin/studentPanel/utils/sessionGenerator";

type ApiErrorShape = {
  data?: {
    errors?: { message?: string }[];
    message?: string;
  };
  message?: string;
};

type ExcelMarkRecord = {
  studentId: string;
  mcqAnswered?: number;
  mcqCorrect?: number;
  mcqIncorrect?: number;
  mcqMarks?: number;
  writtenMarks?: number;
};

type MarksSnapshot = {
  mcqAnswered: number;
  mcqCorrect: number;
  mcqIncorrect: number;
  mcqMarks: number;
  writtenMarks: number;
};

type RawStudentInput = {
  _id?: unknown;
  id?: unknown;
  studentId?: unknown;
  rollNo?: unknown;
  roll?: unknown;
  name?: unknown;
  phone?: unknown;
  guardianName?: unknown;
  guardianPhone?: unknown;
  guardianPhoneNumber?: unknown;
  batch?: unknown;
  session?: unknown;
  department?: unknown;
  source?: unknown;
};

type ExistingResultRecord = {
  _id?: string;
  studentId?: string;
  name?: string;
  phone?: string;
  guardianName?: string;
  guardianPhone?: string;
  batch?: string;
  session?: string;
  department?: string;
  source?: string;
  mcqAnswered?: number;
  mcqCorrect?: number;
  mcqIncorrect?: number;
  mcqMarks?: number;
  writtenMarks?: number;
};

type LookupStudent = IStudent & {
  guardianName: string;
  guardianPhone: string;
  session?: string;
};

type ExamMarksRow = BulkExamMarksFormValues["studentsMarks"][number] & {
  guardianName: string;
  guardianPhone: string;
  session?: string;
};

type StudentsApiResponse = unknown;

type ExamsApiResponse =
  | IExam[]
  | {
      success?: boolean;
      results?: number;
      exams?: IExam[];
      data?: IExam[];
    };

type BackendStudentFilter = {
  session?: string;
  batch?: string;
  studentId?: string;
  search?: string;
  startStudentId?: string;
  endStudentId?: string;
  studentIds?: string;
};

const toSafeNumber = (value: unknown, fallback = 0): number => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
};

const normalizeStudentId = (value: unknown): string =>
  String(value ?? "")
    .trim()
    .replace(/\s+/g, "")
    .toUpperCase();

const getCoreStudentId = (value: unknown): string => {
  const normalized = normalizeStudentId(value);
  if (!normalized) return "";
  const parts = normalized.split("-");
  return parts[parts.length - 1] || normalized;
};

const normalizeHeader = (value: unknown): string =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s_.-]+/g, "");

const parseExcelNumber = (
  value: unknown,
  columnName: string,
  studentId: string,
): number | undefined => {
  if (value === undefined || value === null || String(value).trim() === "") {
    return undefined;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`Invalid ${columnName} for Student ID: ${studentId}`);
  }
  return parsed;
};

const getErrorMessage = (err: unknown, fallback: string): string => {
  const errorObj = err as ApiErrorShape | undefined;
  return (
    errorObj?.data?.errors?.[0]?.message ||
    errorObj?.data?.message ||
    errorObj?.message ||
    fallback
  );
};

const hasEnteredAnyMarks = (student: {
  mcqAnswered?: unknown;
  mcqCorrect?: unknown;
  mcqIncorrect?: unknown;
  mcqMarks?: unknown;
  writtenMarks?: unknown;
}): boolean => {
  return (
    toSafeNumber(student.mcqAnswered, 0) > 0 ||
    toSafeNumber(student.mcqCorrect, 0) > 0 ||
    toSafeNumber(student.mcqIncorrect, 0) > 0 ||
    toSafeNumber(student.mcqMarks, 0) > 0 ||
    toSafeNumber(student.writtenMarks, 0) > 0
  );
};

const isMarksChangedFromSnapshot = (
  row: {
    mcqAnswered?: unknown;
    mcqCorrect?: unknown;
    mcqIncorrect?: unknown;
    mcqMarks?: unknown;
    writtenMarks?: unknown;
  },
  snap?: MarksSnapshot,
): boolean => {
  const currAnswered = toSafeNumber(row.mcqAnswered, 0);
  const currCorrect = toSafeNumber(row.mcqCorrect, 0);
  const currIncorrect = toSafeNumber(row.mcqIncorrect, 0);
  const currMcq = toSafeNumber(row.mcqMarks, 0);
  const currWritten = toSafeNumber(row.writtenMarks, 0);

  if (!snap) {
    return hasEnteredAnyMarks(row);
  }

  return (
    currAnswered !== snap.mcqAnswered ||
    currCorrect !== snap.mcqCorrect ||
    currIncorrect !== snap.mcqIncorrect ||
    currMcq !== snap.mcqMarks ||
    currWritten !== snap.writtenMarks
  );
};

const toIStudent = (student: RawStudentInput): LookupStudent => ({
  _id: String(student._id ?? student.id ?? ""),
  studentId: String(
    student.studentId ?? student.rollNo ?? student.roll ?? "",
  ).trim(),
  name: String(student.name ?? "").trim(),
  phone: String(student.phone ?? "").trim(),
  guardianName: String(student.guardianName ?? "").trim(),
  guardianPhone: String(
    student.guardianPhone ?? student.guardianPhoneNumber ?? "",
  ).trim(),
  batch: String(student.batch ?? "").trim(),
  session: String(student.session ?? "").trim(),
  department: String(student.department ?? "").trim(),
  source: student.source === "external" ? "external" : "internal",
});

const extractStudentsFromResponse = (
  response: StudentsApiResponse,
): LookupStudent[] => {
  if (Array.isArray(response)) {
    return response
      .map((item) => toIStudent((item ?? {}) as RawStudentInput))
      .filter((s) => Boolean(normalizeStudentId(s.studentId)));
  }

  if (!response || typeof response !== "object") {
    return [];
  }

  const payload = response as Record<string, unknown>;
  let rawList: unknown[] = [];

  if (Array.isArray(payload.data)) {
    rawList = payload.data;
  } else if (Array.isArray(payload.students)) {
    rawList = payload.students;
  } else if (payload.data && typeof payload.data === "object") {
    const nestedData = payload.data as Record<string, unknown>;
    if (Array.isArray(nestedData.students)) {
      rawList = nestedData.students;
    } else if (Array.isArray(nestedData.data)) {
      rawList = nestedData.data;
    }
  }

  return rawList
    .map((item) => toIStudent((item ?? {}) as RawStudentInput))
    .filter((s) => Boolean(normalizeStudentId(s.studentId)));
};

const extractResultSheetsFromResponse = (
  response: unknown,
): ExistingResultRecord[] => {
  if (Array.isArray(response)) {
    return response as ExistingResultRecord[];
  }
  if (!response || typeof response !== "object") {
    return [];
  }
  const payload = response as Record<string, unknown>;
  if (Array.isArray(payload.data)) {
    return payload.data as ExistingResultRecord[];
  }
  if (Array.isArray(payload.results)) {
    return payload.results as ExistingResultRecord[];
  }
  return [];
};

const validateExcelMarksAgainstExam = (
  excelStudentMap: Map<string, ExcelMarkRecord>,
  exam: IExam | null,
): string[] => {
  if (!exam) return [];

  const maxMcq = toSafeNumber(exam.mcqFullMarks, 0);
  const maxWritten = toSafeNumber(exam.writtenFullMarks, 0);
  const errors: string[] = [];

  for (const [studentId, record] of excelStudentMap.entries()) {
    const mcqMarks = toSafeNumber(record.mcqMarks, 0);
    const writtenMarks = toSafeNumber(record.writtenMarks, 0);

    if (mcqMarks > maxMcq) {
      errors.push(
        `Roll ${studentId}: MCQ marks ${mcqMarks} cannot exceed ${maxMcq}.`,
      );
    }

    if (writtenMarks > maxWritten) {
      errors.push(
        `Roll ${studentId}: Written marks ${writtenMarks} cannot exceed ${maxWritten}.`,
      );
    }
  }

  return errors;
};

export function useExamMarksEntry() {
  const [examBatchSearch, setExamBatchSearch] = useState("");
  const [studentSearchQuery, setStudentSearchQuery] = useState("");
  const [debouncedStudentId, setDebouncedStudentId] = useState("");
  const [startStudentId, setStartStudentId] = useState("");
  const [debouncedStartId, setDebouncedStartId] = useState("");
  const [endStudentId, setEndStudentId] = useState("");
  const [debouncedEndId, setDebouncedEndId] = useState("");
  const [session, setSession] = useState("");
  const [isBatchDropdownOpen, setIsBatchDropdownOpen] = useState(false);
  const [excelFileName, setExcelFileName] = useState("");

  const lastExcelMapRef = useRef<Map<string, ExcelMarkRecord> | null>(null);

  const requestCounterRef = useRef<number>(0);

  const initialMarksSnapshotRef = useRef<Map<string, MarksSnapshot>>(
    new Map<string, MarksSnapshot>(),
  );

  const getSnapshotMap = useCallback((): Map<string, MarksSnapshot> => {
    if (!(initialMarksSnapshotRef.current instanceof Map)) {
      initialMarksSnapshotRef.current = new Map<string, MarksSnapshot>();
    }
    return initialMarksSnapshotRef.current;
  }, []);

  const clearSnapshot = useCallback(() => {
    getSnapshotMap().clear();
  }, [getSnapshotMap]);

  const getExcelMap = useCallback((): Map<string, ExcelMarkRecord> | null => {
    return lastExcelMapRef.current instanceof Map
      ? lastExcelMapRef.current
      : null;
  }, []);

  const setExcelMap = useCallback(
    (map: Map<string, ExcelMarkRecord> | null) => {
      lastExcelMapRef.current = map;
    },
    [],
  );

  const clearExcelRef = useCallback(() => {
    setExcelMap(null);
  }, [setExcelMap]);

  const makeRowKey = useCallback(
    (
      studentId: unknown,
      rowBatch?: unknown,
      fallbackBatch?: string,
      rowSession?: unknown,
      fallbackSession?: string,
    ) => {
      const idPart = normalizeStudentId(studentId);
      const batchPart = String(rowBatch ?? fallbackBatch ?? "")
        .trim()
        .toLowerCase();
      const sessionPart = String(rowSession ?? fallbackSession ?? "")
        .trim()
        .toLowerCase();
      return `${idPart}__${batchPart}__${sessionPart}`;
    },
    [],
  );

  const saveSnapshotForRows = useCallback(
    (rows: ExamMarksRow[], activeBatch: string, activeSession: string) => {
      const nextSnap = new Map<string, MarksSnapshot>();
      for (const r of rows) {
        if (!normalizeStudentId(r.studentId)) continue;
        const key = makeRowKey(
          r.studentId,
          r.batch,
          activeBatch,
          r.session,
          activeSession,
        );
        nextSnap.set(key, {
          mcqAnswered: toSafeNumber(r.mcqAnswered, 0),
          mcqCorrect: toSafeNumber(r.mcqCorrect, 0),
          mcqIncorrect: toSafeNumber(r.mcqIncorrect, 0),
          mcqMarks: toSafeNumber(r.mcqMarks, 0),
          writtenMarks: toSafeNumber(r.writtenMarks, 0),
        });
      }
      initialMarksSnapshotRef.current = nextSnap;
    },
    [makeRowKey],
  );

  const nextRequestId = useCallback((): number => {
    requestCounterRef.current += 1;
    return requestCounterRef.current;
  }, []);

  const isLatestRequest = useCallback((id: number): boolean => {
    return requestCounterRef.current === id;
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedStudentId(studentSearchQuery.trim());
      setDebouncedStartId(startStudentId.trim());
      setDebouncedEndId(endStudentId.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [studentSearchQuery, startStudentId, endStudentId]);

  const sessionOptions = useMemo(() => generateSessionOptions(), []);

  const { data: batches = [], isLoading: isBatchLoading } =
    useGetBatchesQuery(examBatchSearch);

  const form = useForm<
    BulkExamMarksFormInput,
    unknown,
    BulkExamMarksFormValues
  >({
    resolver: zodResolver(bulkExamMarksZodSchema),
    defaultValues: {
      batchId: "",
      examId: "",
      studentsMarks: [],
    },
  });

  const { fields, replace } = useFieldArray({
    control: form.control,
    name: "studentsMarks",
  });

  const selectedBatchId = form.watch("batchId");
  const selectedExamId = form.watch("examId");

  const selectedBatch = useMemo(() => {
    if (!selectedBatchId) return "";
    const foundBatch = (Array.isArray(batches) ? batches : []).find(
      (batch: { _id?: string; title?: string }) =>
        String(batch?._id) === String(selectedBatchId),
    );
    return foundBatch?.title || "";
  }, [selectedBatchId, batches]);

  const [triggerGetStudents, { isFetching: isStudentFetching }] =
    useLazyGetStudentsQuery();

  const {
    data: examsResponse,
    isLoading: isLoadingExams,
    refetch: refetchExams,
  } = useGetExamsQuery(undefined, {
    skip: !selectedBatchId && !session.trim(),
  });

  const trimmedSession = session.trim();

  const {
    data: resultsResponse,
    isLoading: isLoadingResults,
    isFetching: isFetchingResults,
    refetch: refetchResults,
  } = useGetResultSheetsQuery(
    {
      studentId: debouncedStudentId || undefined,
      studentStartId: debouncedStartId || undefined,
      studentEndId: debouncedEndId || undefined,
      batch:
        selectedBatch && selectedBatch.toLowerCase() !== "all"
          ? selectedBatch
          : undefined,
      session:
        trimmedSession && trimmedSession.toLowerCase() !== "all"
          ? trimmedSession
          : undefined,
      examId:
        selectedExamId && selectedExamId !== "all" ? selectedExamId : undefined,
      page: 1,
      limit: "all",
    },
    {
      skip: !selectedExamId || selectedExamId === "all" || !trimmedSession,
    },
  );

  const [createResultSheets, { isLoading: isSubmitting }] =
    useCreateResultSheetsMutation();

  const exams: IExam[] = useMemo(() => {
    if (!examsResponse) return [];
    const payload = examsResponse as unknown as ExamsApiResponse;
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload.exams)) return payload.exams;
    if (Array.isArray(payload.data)) return payload.data;
    return [];
  }, [examsResponse]);

  const selectedExam = useMemo(
    () =>
      exams.find((exam) => String(exam._id) === String(selectedExamId)) || null,
    [exams, selectedExamId],
  );

  const existingResultsMap = useMemo(() => {
    const list = extractResultSheetsFromResponse(resultsResponse);
    const map = new Map<string, ExistingResultRecord>();

    for (const item of list) {
      if (
        trimmedSession &&
        item.session &&
        String(item.session).trim().toLowerCase() !==
          trimmedSession.toLowerCase()
      ) {
        continue;
      }

      const fullId = normalizeStudentId(item.studentId);
      const coreId = getCoreStudentId(item.studentId);

      if (fullId) map.set(fullId, item);
      if (coreId) map.set(coreId, item);
    }
    return map;
  }, [resultsResponse, trimmedSession]);

  const existingResultsMapRef = useRef(existingResultsMap);
  useEffect(() => {
    existingResultsMapRef.current = existingResultsMap;
  }, [existingResultsMap]);

  // ─── Hydrate previous marks from Result Sheet ─────────────────────────────
  useEffect(() => {
    if (!selectedExamId || !trimmedSession || isFetchingResults) return;

    const activeExcel = getExcelMap();
    if (activeExcel && activeExcel.size > 0) return;

    const currentRows = (form.getValues("studentsMarks") ||
      []) as ExamMarksRow[];

    if (currentRows.length === 0) return;
    if (existingResultsMap.size === 0) return;

    const snapMap = getSnapshotMap();
    let hasUpdates = false;

    currentRows.forEach((row, index) => {
      const fullId = normalizeStudentId(row.studentId);
      const coreId = getCoreStudentId(row.studentId);

      const prev =
        existingResultsMap.get(fullId) || existingResultsMap.get(coreId);

      if (!prev) return;

      const prevAnswered = toSafeNumber(prev.mcqAnswered, 0);
      const prevCorrect = toSafeNumber(prev.mcqCorrect, 0);
      const prevIncorrect = toSafeNumber(prev.mcqIncorrect, 0);
      const prevMcq = toSafeNumber(prev.mcqMarks, 0);
      const prevWritten = toSafeNumber(prev.writtenMarks, 0);

      // Only update if the current values are still 0 (or different from previous)
      const currentMcq = toSafeNumber(row.mcqMarks, 0);
      const currentWritten = toSafeNumber(row.writtenMarks, 0);

      if (
        currentMcq === 0 &&
        currentWritten === 0 &&
        (prevMcq > 0 || prevWritten > 0)
      ) {
        form.setValue(`studentsMarks.${index}.mcqAnswered`, prevAnswered, {
          shouldDirty: false,
          shouldValidate: false,
        });
        form.setValue(`studentsMarks.${index}.mcqCorrect`, prevCorrect, {
          shouldDirty: false,
          shouldValidate: false,
        });
        form.setValue(`studentsMarks.${index}.mcqIncorrect`, prevIncorrect, {
          shouldDirty: false,
          shouldValidate: false,
        });
        form.setValue(`studentsMarks.${index}.mcqMarks`, prevMcq, {
          shouldDirty: false,
          shouldValidate: false,
        });
        form.setValue(`studentsMarks.${index}.writtenMarks`, prevWritten, {
          shouldDirty: false,
          shouldValidate: false,
        });

        const key = makeRowKey(
          row.studentId,
          row.batch,
          selectedBatch,
          row.session,
          trimmedSession,
        );

        snapMap.set(key, {
          mcqAnswered: prevAnswered,
          mcqCorrect: prevCorrect,
          mcqIncorrect: prevIncorrect,
          mcqMarks: prevMcq,
          writtenMarks: prevWritten,
        });

        hasUpdates = true;
      }
    });

    // Force re-render of the form if we updated values
    if (hasUpdates) {
      // This triggers a re-render so the number inputs show the new values
      form.trigger();
    }
  }, [
    selectedExamId,
    trimmedSession,
    resultsResponse,
    isFetchingResults,
    existingResultsMap,
    selectedBatch,
    form,
    makeRowKey,
    getExcelMap,
    getSnapshotMap,
  ]);

  const fetchAndPopulateStudents = useCallback(
    async (
      filter: BackendStudentFilter,
      options?: {
        excelMap?: Map<string, ExcelMarkRecord> | null;
        preserveExistingMarks?: boolean;
        showToast?: boolean;
      },
    ) => {
      const reqId = nextRequestId();
      const excelMap = options?.excelMap ?? null;
      const preserveExistingMarks = options?.preserveExistingMarks ?? true;
      const showToast = options?.showToast ?? true;

      const activeSession = (filter.session ?? trimmedSession).trim();
      if (!activeSession) {
        replace([]);
        clearSnapshot();
        return;
      }

      const queryArgs: Record<string, string | number> = {
        session: activeSession,
        limit: "all",
      };

      if (filter.batch?.trim()) queryArgs.batch = filter.batch.trim();
      if (filter.studentId?.trim()) {
        queryArgs.studentId = normalizeStudentId(filter.studentId);
      }
      if (filter.search?.trim()) queryArgs.search = filter.search.trim();
      if (filter.startStudentId?.trim()) {
        queryArgs.startStudentId = normalizeStudentId(filter.startStudentId);
      }
      if (filter.endStudentId?.trim()) {
        queryArgs.endStudentId = normalizeStudentId(filter.endStudentId);
      }
      if (filter.studentIds?.trim()) {
        queryArgs.studentIds = filter.studentIds.trim();
      }

      const response = (await triggerGetStudents(
        queryArgs as Parameters<typeof triggerGetStudents>[0],
      ).unwrap()) as StudentsApiResponse;

      if (!isLatestRequest(reqId)) return;

      const rawStudents = extractStudentsFromResponse(response);

      const uniqueStudentMap = new Map<string, LookupStudent>();
      for (const st of rawStudents) {
        const key = makeRowKey(
          st.studentId,
          st.batch,
          filter.batch,
          st.session,
          activeSession,
        );
        if (!uniqueStudentMap.has(key)) {
          uniqueStudentMap.set(key, st);
        }
      }
      const fetchedStudents = Array.from(uniqueStudentMap.values());

      const fallbackBatch = filter.batch?.trim() || "";

      // Always use the latest results map
      const prevResultsMap = existingResultsMapRef.current;

      // ── Excel mode ───────────────────────────────────────────────────────
      if (excelMap && excelMap.size > 0) {
        const dbStudentByCoreId = new Map<string, LookupStudent>();
        for (const student of fetchedStudents) {
          const coreId = getCoreStudentId(student.studentId);
          if (coreId && !dbStudentByCoreId.has(coreId)) {
            dbStudentByCoreId.set(coreId, student);
          }
        }

        const mergedRows: ExamMarksRow[] = [];
        const missingIds: string[] = [];

        for (const [excelCoreId, excelRecord] of excelMap.entries()) {
          const normalizedId = normalizeStudentId(excelCoreId);
          const dbStudent = dbStudentByCoreId.get(normalizedId);

          if (!dbStudent) {
            missingIds.push(normalizedId);
            continue;
          }

          const prevResult =
            prevResultsMap.get(normalizeStudentId(dbStudent.studentId)) ||
            prevResultsMap.get(normalizedId);

          mergedRows.push({
            studentId: dbStudent.studentId,
            name: dbStudent.name,
            phone: dbStudent.phone || "",
            guardianName: dbStudent.guardianName || "",
            guardianPhone: dbStudent.guardianPhone || "",
            batch: dbStudent.batch || fallbackBatch,
            session: dbStudent.session || activeSession,
            department: dbStudent.department || "",
            source: dbStudent.source === "external" ? "external" : "internal",
            mcqAnswered:
              excelRecord.mcqAnswered !== undefined
                ? toSafeNumber(excelRecord.mcqAnswered, 0)
                : toSafeNumber(prevResult?.mcqAnswered, 0),
            mcqCorrect:
              excelRecord.mcqCorrect !== undefined
                ? toSafeNumber(excelRecord.mcqCorrect, 0)
                : toSafeNumber(prevResult?.mcqCorrect, 0),
            mcqIncorrect:
              excelRecord.mcqIncorrect !== undefined
                ? toSafeNumber(excelRecord.mcqIncorrect, 0)
                : toSafeNumber(prevResult?.mcqIncorrect, 0),
            mcqMarks:
              excelRecord.mcqMarks !== undefined
                ? toSafeNumber(excelRecord.mcqMarks, 0)
                : toSafeNumber(prevResult?.mcqMarks, 0),
            writtenMarks:
              excelRecord.writtenMarks !== undefined
                ? toSafeNumber(excelRecord.writtenMarks, 0)
                : toSafeNumber(prevResult?.writtenMarks, 0),
          });
        }

        if (mergedRows.length === 0) {
          replace([]);
          clearSnapshot();
          throw new Error(
            "Excel-এর কোনো Roll No নির্বাচিত session-এর student-এর সঙ্গে মিলেনি।",
          );
        }

        replace(mergedRows);
        saveSnapshotForRows(mergedRows, fallbackBatch, activeSession);

        if (showToast) {
          toast.success(
            `${mergedRows.length} জন student-এর তথ্য ও marks লোড হয়েছে।`,
            {
              description:
                missingIds.length > 0
                  ? `${missingIds.length}টি Roll No এই session-এ পাওয়া যায়নি: ${missingIds
                      .slice(0, 8)
                      .join(", ")}${missingIds.length > 8 ? "…" : ""}`
                  : "Excel-এর সব Roll No selected session-এর student-দের সাথে মিলেছে।",
            },
          );
        }
        return;
      }

      // ── Normal load ──────────────────────────────────────────────────────
      if (fetchedStudents.length === 0) {
        replace([]);
        clearSnapshot();
        if (showToast) {
          toast.info("প্রদত্ত তথ্য অনুযায়ী কোনো student পাওয়া যায়নি।");
        }
        return;
      }

      const currentFormRows = preserveExistingMarks
        ? ((form.getValues("studentsMarks") || []) as ExamMarksRow[])
        : [];

      const localRowMap = new Map<string, ExamMarksRow>();
      for (const r of currentFormRows) {
        const k = makeRowKey(
          r.studentId,
          r.batch,
          fallbackBatch,
          r.session,
          activeSession,
        );
        localRowMap.set(k, r);
      }

      const snapMap = getSnapshotMap();

      const rows: ExamMarksRow[] = fetchedStudents.map((student) => {
        const fullId = normalizeStudentId(student.studentId);
        const coreId = getCoreStudentId(student.studentId);
        const rowKey = makeRowKey(
          student.studentId,
          student.batch,
          fallbackBatch,
          student.session,
          activeSession,
        );

        const localExisting = localRowMap.get(rowKey);
        const localSnap = snapMap.get(rowKey);
        const prevResult =
          prevResultsMap.get(fullId) || prevResultsMap.get(coreId);

        const wasLocallyModified =
          localExisting && isMarksChangedFromSnapshot(localExisting, localSnap);

        return {
          studentId: student.studentId,
          name: student.name,
          phone: student.phone || "",
          guardianName: student.guardianName || "",
          guardianPhone: student.guardianPhone || "",
          batch: student.batch || fallbackBatch,
          session: student.session || activeSession,
          department: student.department || "",
          source: student.source === "external" ? "external" : "internal",

          // Prefer previous Result Sheet marks
          mcqAnswered: wasLocallyModified
            ? toSafeNumber(localExisting?.mcqAnswered, 0)
            : toSafeNumber(prevResult?.mcqAnswered, 0),
          mcqCorrect: wasLocallyModified
            ? toSafeNumber(localExisting?.mcqCorrect, 0)
            : toSafeNumber(prevResult?.mcqCorrect, 0),
          mcqIncorrect: wasLocallyModified
            ? toSafeNumber(localExisting?.mcqIncorrect, 0)
            : toSafeNumber(prevResult?.mcqIncorrect, 0),
          mcqMarks: wasLocallyModified
            ? toSafeNumber(localExisting?.mcqMarks, 0)
            : toSafeNumber(prevResult?.mcqMarks, 0),
          writtenMarks: wasLocallyModified
            ? toSafeNumber(localExisting?.writtenMarks, 0)
            : toSafeNumber(prevResult?.writtenMarks, 0),
        };
      });

      replace(rows);
      saveSnapshotForRows(rows, fallbackBatch, activeSession);

      if (showToast) {
        toast.success(`${rows.length} জন student লোড হয়েছে।`);
      }
    },
    [
      nextRequestId,
      isLatestRequest,
      trimmedSession,
      triggerGetStudents,
      replace,
      clearSnapshot,
      makeRowKey,
      saveSnapshotForRows,
      getSnapshotMap,
      form,
    ],
  );

  const syncStudentsFromBackend = useCallback(
    async (
      targetSession: string,
      batchTitle: string,
      excelStudentMap: Map<string, ExcelMarkRecord>,
      options?: { showToast?: boolean },
    ) => {
      const cleanSession = targetSession.trim();
      const cleanBatch = batchTitle.trim();

      if (!cleanSession) {
        throw new Error("Session নির্বাচন করা বাধ্যতামূলক।");
      }

      if (!selectedExam) {
        throw new Error("প্রথমে একটি Exam নির্বাচন করুন।");
      }

      const validationErrors = validateExcelMarksAgainstExam(
        excelStudentMap,
        selectedExam,
      );

      if (validationErrors.length > 0) {
        throw new Error(
          `Exam maximum marks অতিক্রম করেছে:\n${validationErrors
            .slice(0, 8)
            .join("\n")}`,
        );
      }

      const excelIds = Array.from(excelStudentMap.keys())
        .map((id) => normalizeStudentId(id))
        .filter(Boolean);

      await fetchAndPopulateStudents(
        {
          session: cleanSession,
          ...(cleanBatch ? { batch: cleanBatch } : {}),
          ...(excelIds.length > 0 ? { studentIds: excelIds.join(",") } : {}),
        },
        {
          excelMap: excelStudentMap,
          preserveExistingMarks: false,
          showToast: options?.showToast ?? true,
        },
      );
    },
    [selectedExam, fetchAndPopulateStudents],
  );

  useEffect(() => {
    const excelMap = getExcelMap();
    if (!excelMap || !selectedExam) return;

    const errors = validateExcelMarksAgainstExam(excelMap, selectedExam);
    if (errors.length > 0) {
      nextRequestId();
      clearExcelRef();
      replace([]);
      clearSnapshot();
      setExcelFileName("");
      toast.error(
        `Selected exam-এর maximum marks অতিক্রম করেছে:\n${errors
          .slice(0, 5)
          .join("\n")}`,
      );
    }
  }, [
    selectedExam,
    replace,
    nextRequestId,
    clearExcelRef,
    clearSnapshot,
    getExcelMap,
  ]);

  useEffect(() => {
    const cleanBatch = selectedBatch.trim();
    const excelMap = getExcelMap();

    if (!trimmedSession) {
      nextRequestId();
      clearExcelRef();
      replace([]);
      clearSnapshot();
      setExcelFileName("");
      return;
    }

    if (excelMap && excelMap.size > 0) {
      syncStudentsFromBackend(trimmedSession, cleanBatch, excelMap).catch(
        (err: unknown) => {
          replace([]);
          clearSnapshot();
          toast.error(
            getErrorMessage(err, "Session অনুযায়ী student লোড করা যায়নি।"),
          );
        },
      );
      return;
    }

    fetchAndPopulateStudents(
      {
        session: trimmedSession,
        ...(cleanBatch ? { batch: cleanBatch } : {}),
        ...(debouncedStartId ? { startStudentId: debouncedStartId } : {}),
        ...(debouncedEndId ? { endStudentId: debouncedEndId } : {}),
        ...(debouncedStudentId
          ? { studentId: debouncedStudentId, search: debouncedStudentId }
          : {}),
      },
      {
        excelMap: null,
        preserveExistingMarks: true,
        showToast: false,
      },
    ).catch((err: unknown) => {
      replace([]);
      clearSnapshot();
      toast.error(
        getErrorMessage(err, "Session অনুযায়ী student লোড করা যায়নি।"),
      );
    });
  }, [
    trimmedSession,
    selectedBatchId,
    selectedBatch,
    debouncedStudentId,
    debouncedStartId,
    debouncedEndId,
    replace,
    syncStudentsFromBackend,
    fetchAndPopulateStudents,
    nextRequestId,
    clearExcelRef,
    clearSnapshot,
    getExcelMap,
  ]);

  const filteredStudents = useMemo(() => {
    const indexedFields = fields.map((field, index) => ({
      ...(field as ExamMarksRow),
      _formIndex: index,
    }));

    const query = studentSearchQuery.trim().toLowerCase();
    if (!query) return indexedFields;

    return indexedFields.filter((student) => {
      return (
        student.name?.toLowerCase().includes(query) ||
        student.studentId?.toLowerCase().includes(query) ||
        student.phone?.toLowerCase().includes(query) ||
        student.guardianName?.toLowerCase().includes(query) ||
        student.guardianPhone?.toLowerCase().includes(query)
      );
    });
  }, [fields, studentSearchQuery]);

  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      toast.error("Please upload an .xlsx Excel file.");
      e.target.value = "";
      return;
    }

    if (!trimmedSession) {
      toast.error("প্রথমে একটি Session সিলেক্ট করুন।");
      e.target.value = "";
      return;
    }

    if (!selectedExam) {
      toast.error("প্রথমে একটি Exam নির্বাচন করুন।");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = async (event) => {
      try {
        const buffer = event.target?.result;
        if (!(buffer instanceof ArrayBuffer)) {
          throw new Error("Unable to read Excel file.");
        }

        const workbook = XLSX.read(buffer, {
          type: "array",
          cellDates: false,
        });

        const firstSheetName = workbook.SheetNames[0];
        const worksheet = firstSheetName
          ? workbook.Sheets[firstSheetName]
          : undefined;

        if (!worksheet) {
          throw new Error("Excel file contains no worksheet.");
        }

        const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
          header: 1,
          defval: "",
          raw: true,
          blankrows: true,
        });

        if (rows.length < 2) {
          throw new Error("Excel file contains no student records.");
        }

        let headerRowIndex = -1;
        for (let i = 0; i < Math.min(rows.length, 10); i++) {
          const cells = (rows[i] ?? []).map((cell) => normalizeHeader(cell));
          if (
            cells.some((header) =>
              [
                "rollno",
                "roll",
                "rollnumber",
                "studentid",
                "studentcode",
                "id",
              ].includes(header),
            )
          ) {
            headerRowIndex = i;
            break;
          }
        }

        if (headerRowIndex === -1) {
          throw new Error(
            'Roll No column not found. Expected header like "Roll No".',
          );
        }

        const headerRow = rows[headerRowIndex] ?? [];
        const headerMap = new Map<string, number>();

        headerRow.forEach((value, columnIndex) => {
          const header = normalizeHeader(value);
          if (header && !headerMap.has(header)) {
            headerMap.set(header, columnIndex);
          }
        });

        const findColumn = (aliases: string[]): number | undefined => {
          for (const alias of aliases) {
            const column = headerMap.get(alias);
            if (column !== undefined) return column;
          }
          return undefined;
        };

        const studentIdColumn = findColumn([
          "rollno",
          "roll",
          "rollnumber",
          "studentid",
          "studentcode",
          "id",
        ]);
        const answeredColumn = findColumn([
          "mcqanswered",
          "totalanswered",
          "answered",
        ]);
        const correctColumn = findColumn([
          "mcqcorrect",
          "mcqright",
          "correct",
          "right",
        ]);
        const incorrectColumn = findColumn([
          "mcqincorrect",
          "mcqwrong",
          "incorrect",
          "wrong",
        ]);
        const marksColumn = findColumn([
          "mcqmarks",
          "mcqscore",
          "marks",
          "score",
        ]);
        const writtenColumn = findColumn([
          "nondeptmarks",
          "writtenmarks",
          "written",
          "nondept",
        ]);

        if (studentIdColumn === undefined) {
          throw new Error("Roll No / Student ID column is missing.");
        }

        if (
          answeredColumn === undefined &&
          correctColumn === undefined &&
          incorrectColumn === undefined &&
          marksColumn === undefined &&
          writtenColumn === undefined
        ) {
          throw new Error("No marks columns found in Excel.");
        }

        const excelStudentMap = new Map<string, ExcelMarkRecord>();
        const excelErrors: string[] = [];

        const getRowValue = (row: unknown[], columnIndex: number): unknown =>
          row[columnIndex] ?? "";

        for (
          let rowIndex = headerRowIndex + 1;
          rowIndex < rows.length;
          rowIndex++
        ) {
          const row = rows[rowIndex] ?? [];
          const rowNumber = rowIndex + 1;
          const rawStudentId = getRowValue(row, studentIdColumn);

          if (
            rawStudentId === null ||
            rawStudentId === undefined ||
            String(rawStudentId).trim() === ""
          ) {
            continue;
          }

          const coreId = getCoreStudentId(rawStudentId);
          if (!coreId) continue;

          if (excelStudentMap.has(coreId)) {
            excelErrors.push(`Duplicate Roll No ${coreId} at row ${rowNumber}`);
            continue;
          }

          try {
            excelStudentMap.set(coreId, {
              studentId: coreId,
              mcqAnswered:
                answeredColumn !== undefined
                  ? parseExcelNumber(
                      getRowValue(row, answeredColumn),
                      "MCQ Answered",
                      coreId,
                    )
                  : undefined,
              mcqCorrect:
                correctColumn !== undefined
                  ? parseExcelNumber(
                      getRowValue(row, correctColumn),
                      "MCQ Correct",
                      coreId,
                    )
                  : undefined,
              mcqIncorrect:
                incorrectColumn !== undefined
                  ? parseExcelNumber(
                      getRowValue(row, incorrectColumn),
                      "MCQ Incorrect",
                      coreId,
                    )
                  : undefined,
              mcqMarks:
                marksColumn !== undefined
                  ? parseExcelNumber(
                      getRowValue(row, marksColumn),
                      "MCQ Marks",
                      coreId,
                    )
                  : undefined,
              writtenMarks:
                writtenColumn !== undefined
                  ? parseExcelNumber(
                      getRowValue(row, writtenColumn),
                      "Written Marks",
                      coreId,
                    )
                  : undefined,
            });
          } catch (err: unknown) {
            excelErrors.push(
              `Row ${rowNumber}: ${getErrorMessage(err, "Invalid Excel data")}`,
            );
          }
        }

        if (excelErrors.length > 0) {
          throw new Error(excelErrors.slice(0, 8).join("\n"));
        }

        if (excelStudentMap.size === 0) {
          throw new Error("No valid student records found in Excel.");
        }

        const markErrors = validateExcelMarksAgainstExam(
          excelStudentMap,
          selectedExam,
        );

        if (markErrors.length > 0) {
          throw new Error(
            `Exam maximum marks exceeded:\n${markErrors
              .slice(0, 8)
              .join("\n")}`,
          );
        }

        setExcelMap(excelStudentMap);
        setExcelFileName(file.name);

        await syncStudentsFromBackend(
          trimmedSession,
          selectedBatch,
          excelStudentMap,
        );
      } catch (err: unknown) {
        toast.error(getErrorMessage(err, "Excel upload failed."));
      } finally {
        e.target.value = "";
      }
    };

    reader.onerror = () => {
      toast.error("Failed to read Excel file.");
      e.target.value = "";
    };

    reader.readAsArrayBuffer(file);
  };

  const handleClearForm = () => {
    nextRequestId();
    clearExcelRef();
    clearSnapshot();

    form.reset({
      batchId: "",
      examId: "",
      studentsMarks: [],
    });

    replace([]);
    setExcelFileName("");
    setStudentSearchQuery("");
    setDebouncedStudentId("");
    setStartStudentId("");
    setDebouncedStartId("");
    setEndStudentId("");
    setDebouncedEndId("");
    setSession("");
    setExamBatchSearch("");
    setIsBatchDropdownOpen(false);

    toast.info("Form cleared successfully.");
  };

  const handleFormSubmit = async (values: BulkExamMarksFormValues) => {
    try {
      if (!selectedExam) {
        toast.error("Please select an exam.");
        return;
      }

      if (!trimmedSession) {
        toast.error("Please select an academic session.");
        return;
      }

      const allRows = (values.studentsMarks ?? []) as ExamMarksRow[];
      if (!allRows.length) {
        toast.error("No student data available to submit.");
        return;
      }

      const activeExcel = getExcelMap();
      const isExcelMode = Boolean(activeExcel && activeExcel.size > 0);
      const snapMap = getSnapshotMap();

      const changedRows = allRows.filter((student) => {
        if (!normalizeStudentId(student.studentId)) return false;
        const key = makeRowKey(
          student.studentId,
          student.batch,
          selectedBatch,
          student.session,
          trimmedSession,
        );
        const snap = snapMap.get(key);
        return isMarksChangedFromSnapshot(student, snap);
      });

      const candidateRows =
        changedRows.length > 0
          ? changedRows
          : isExcelMode
            ? allRows.filter(
                (student) =>
                  Boolean(normalizeStudentId(student.studentId)) &&
                  hasEnteredAnyMarks(student),
              )
            : [];

      if (!candidateRows.length) {
        toast.error(
          "যেকোনো একজন student-এর marks পরিবর্তন বা entry করে তারপর submit করুন।",
        );
        return;
      }

      const uniqueRowsMap = new Map<string, ExamMarksRow>();
      for (const row of candidateRows) {
        const key = makeRowKey(
          row.studentId,
          row.batch,
          selectedBatch,
          row.session,
          trimmedSession,
        );
        if (!normalizeStudentId(row.studentId)) continue;
        uniqueRowsMap.set(key, row);
      }

      const rowsToSubmit = Array.from(uniqueRowsMap.values());

      const examFullMarks = toSafeNumber(selectedExam.fullMarks, 0);
      const maxMcqMarks = toSafeNumber(selectedExam.mcqFullMarks, 0);
      const maxWrittenMarks = toSafeNumber(selectedExam.writtenFullMarks, 0);

      if (examFullMarks <= 0) {
        toast.error("Invalid exam full marks.");
        return;
      }

      const formattedStudentsMarks: StudentMarkPayloadItem[] = rowsToSubmit.map(
        (student) => {
          const mcqMarks = toSafeNumber(student.mcqMarks);
          const writtenMarks = toSafeNumber(student.writtenMarks);

          if (mcqMarks > maxMcqMarks) {
            throw new Error(
              `${student.studentId}: MCQ marks cannot exceed ${maxMcqMarks}.`,
            );
          }

          if (writtenMarks > maxWrittenMarks) {
            throw new Error(
              `${student.studentId}: Written marks cannot exceed ${maxWrittenMarks}.`,
            );
          }

          const studentBatch = String(
            student.batch ?? selectedBatch ?? "",
          ).trim();

          if (!studentBatch) {
            throw new Error(
              `${student.studentId}: Student batch information is missing.`,
            );
          }

          const rowSession = String(student.session ?? trimmedSession).trim();

          return {
            studentId: student.studentId.trim(),
            name: String(student.name ?? "").trim(),
            phone: String(student.phone ?? "").trim(),
            guardianName: String(student.guardianName ?? "").trim(),
            guardianPhone: String(student.guardianPhone ?? "").trim(),
            batch: studentBatch,
            session: rowSession,
            department: String(student.department ?? "").trim(),
            source: student.source === "external" ? "external" : "internal",
            mcqAnswered: toSafeNumber(student.mcqAnswered),
            mcqCorrect: toSafeNumber(student.mcqCorrect),
            mcqIncorrect: toSafeNumber(student.mcqIncorrect),
            mcqMarks,
            writtenMarks,
            fullMarks: examFullMarks,
          } as StudentMarkPayloadItem;
        },
      );

      const currentBatchId = String(values.batchId ?? "").trim();

      const payload: CreateResultSheetRequest = {
        examId: values.examId,
        fullMarks: examFullMarks,
        studentsMarks: formattedStudentsMarks,
        session: trimmedSession,
        ...(currentBatchId
          ? {
              batchId: currentBatchId,
              ...(selectedBatch ? { batch: selectedBatch } : {}),
            }
          : {}),
      };

      const response = await createResultSheets(payload).unwrap();

      // Update snapshot after successful submit
      for (const submitted of formattedStudentsMarks) {
        const key = makeRowKey(
          submitted.studentId,
          submitted.batch,
          selectedBatch,
          (submitted as { session?: string }).session,
          trimmedSession,
        );
        snapMap.set(key, {
          mcqAnswered: toSafeNumber(submitted.mcqAnswered, 0),
          mcqCorrect: toSafeNumber(submitted.mcqCorrect, 0),
          mcqIncorrect: toSafeNumber(submitted.mcqIncorrect, 0),
          mcqMarks: toSafeNumber(submitted.mcqMarks, 0),
          writtenMarks: toSafeNumber(submitted.writtenMarks, 0),
        });
      }

      const countSent = formattedStudentsMarks.length;
      toast.success(
        response.message ||
          `Successfully processed result sheets for ${countSent} students.`,
        {
          description: `Processed: ${response.meta?.totalProcessed ?? countSent}, Inserted: ${response.meta?.insertedCount ?? 0}, Updated: ${response.meta?.updatedCount ?? 0}`,
        },
      );

      if (selectedExamId) {
        refetchResults();
      }
    } catch (err: unknown) {
      console.error("RESULT SHEET SUBMISSION FAILED:", err);
      toast.error(getErrorMessage(err, "Failed to submit exam marks."));
    }
  };

  const handleInvalidSubmit = (errors: typeof form.formState.errors) => {
    console.error("FORM VALIDATION FAILED:", errors);

    const firstStudentError = Array.isArray(errors.studentsMarks)
      ? errors.studentsMarks.find(Boolean)
      : undefined;

    const firstMessage =
      errors.examId?.message ||
      errors.batchId?.message ||
      (firstStudentError as { studentId?: { message?: string } } | undefined)
        ?.studentId?.message ||
      "Form validation failed. Check required fields.";

    toast.error(String(firstMessage));
  };

  return {
    form,
    fields,
    allFieldsLength: fields.length,
    students: filteredStudents,

    batches,
    exams,
    selectedExam,

    isBatchLoading,
    isStudentLoading:
      isStudentFetching || isLoadingResults || isFetchingResults,
    isLoadingExams,
    isSubmitting,

    examBatchSearch,
    setExamBatchSearch,

    studentSearchQuery,
    setStudentSearchQuery,

    startStudentId,
    setStartStudentId,

    endStudentId,
    setEndStudentId,

    session,
    setSession,
    sessionOptions,

    isBatchDropdownOpen,
    setIsBatchDropdownOpen,

    refetchExams,
    refetchResults,

    handleExcelUpload,

    excelFileName,
    handleClearForm,

    onSubmit: form.handleSubmit(handleFormSubmit, handleInvalidSubmit),
  };
}
