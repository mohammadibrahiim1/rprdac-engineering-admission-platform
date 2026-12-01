import { useState, useEffect, useMemo, useRef, useCallback } from "react";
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

type RawStudentInput = {
  _id?: unknown;
  id?: unknown;
  studentId?: unknown;
  name?: unknown;
  phone?: unknown;
  guardianName?: unknown;
  guardianPhone?: unknown;
  guardianPhoneNumber?: unknown;
  batch?: unknown;
  department?: unknown;
  source?: unknown;
};

type LookupStudent = IStudent & {
  guardianName: string;
  guardianPhone: string;
};

type ExamMarksRow = BulkExamMarksFormValues["studentsMarks"][number] & {
  guardianName: string;
  guardianPhone: string;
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

/** EEE-9116 → 9116 */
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

const toIStudent = (student: RawStudentInput): LookupStudent => ({
  _id: String(student._id ?? student.id ?? ""),
  studentId: String(student.studentId ?? ""),
  name: String(student.name ?? ""),
  phone: String(student.phone ?? ""),
  guardianName: String(student.guardianName ?? ""),
  guardianPhone: String(
    student.guardianPhone ?? student.guardianPhoneNumber ?? "",
  ),
  batch: String(student.batch ?? ""),
  department: String(student.department ?? ""),
  source: student.source === "external" ? "external" : "internal",
});

const extractStudentsFromResponse = (
  response: StudentsApiResponse,
): LookupStudent[] => {
  if (Array.isArray(response)) {
    return response.map((item) => toIStudent((item ?? {}) as RawStudentInput));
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

  return rawList.map((item) => toIStudent((item ?? {}) as RawStudentInput));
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
  const [startStudentId, setStartStudentId] = useState("");
  const [endStudentId, setEndStudentId] = useState("");
  const [session, setSession] = useState("");
  const [isBatchDropdownOpen, setIsBatchDropdownOpen] = useState(false);
  const [excelFileName, setExcelFileName] = useState("");

  // ✅ FIXED — never use `useRef | null` or `useRef | (null > null)`
  const lastExcelMapRef = useRef<Map<string, ExcelMarkRecord> | null>(null);
  const requestCounterRef = useRef(0);

  const nextRequestId = useCallback((): number => {
    requestCounterRef.current += 1;
    return requestCounterRef.current;
  }, []);

  const isLatestRequest = useCallback((id: number): boolean => {
    return requestCounterRef.current === id;
  }, []);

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

      const queryArgs: Record<string, string | number> = {
        limit: "all",
      };

      if (filter.session?.trim()) queryArgs.session = filter.session.trim();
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

      const fetchedStudents = extractStudentsFromResponse(response);
      const fallbackBatch = filter.batch?.trim() || "";

      // ── Excel match path ──────────────────────────────────────────────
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
          const coreId = getCoreStudentId(excelCoreId);
          const dbStudent = dbStudentByCoreId.get(coreId);

          if (!dbStudent) {
            missingIds.push(coreId);
            continue;
          }

          mergedRows.push({
            studentId: dbStudent.studentId,
            name: dbStudent.name,
            phone: dbStudent.phone || "",
            guardianName: dbStudent.guardianName || "",
            guardianPhone: dbStudent.guardianPhone || "",
            batch: dbStudent.batch || fallbackBatch,
            department: dbStudent.department || "",
            source: dbStudent.source === "external" ? "external" : "internal",
            mcqAnswered: toSafeNumber(excelRecord.mcqAnswered, 0),
            mcqCorrect: toSafeNumber(excelRecord.mcqCorrect, 0),
            mcqIncorrect: toSafeNumber(excelRecord.mcqIncorrect, 0),
            mcqMarks: toSafeNumber(excelRecord.mcqMarks, 0),
            writtenMarks: toSafeNumber(excelRecord.writtenMarks, 0),
          });
        }

        if (mergedRows.length === 0) {
          replace([]);
          throw new Error(
            "Excel-এর কোনো Roll No নির্বাচিত ফিল্টারের student-এর সঙ্গে মিলেনি।",
          );
        }

        replace(mergedRows);

        if (showToast) {
          toast.success(
            `${mergedRows.length} জন student-এর তথ্য ও marks লোড হয়েছে।`,
            {
              description:
                missingIds.length > 0
                  ? `${missingIds.length}টি Roll No পাওয়া যায়নি: ${missingIds
                      .slice(0, 8)
                      .join(", ")}${missingIds.length > 8 ? "…" : ""}`
                  : "Excel-এর সব Roll No student-দের সাথে মিলেছে।",
            },
          );
        }
        return;
      }

      // ── Normal filter path (batch / session / range / search) ─────────
      if (fetchedStudents.length === 0) {
        replace([]);
        if (showToast) {
          toast.info("প্রদত্ত তথ্য অনুযায়ী কোনো student পাওয়া যায়নি।");
        }
        return;
      }

      const currentFormRows = preserveExistingMarks
        ? form.getValues("studentsMarks") || []
        : [];

      const existingMarksMap = new Map(
        currentFormRows.map((row) => [getCoreStudentId(row.studentId), row]),
      );

      const rows: ExamMarksRow[] = fetchedStudents.map((student) => {
        const existing = existingMarksMap.get(
          getCoreStudentId(student.studentId),
        );

        return {
          studentId: student.studentId,
          name: student.name,
          phone: student.phone || "",
          guardianName: student.guardianName || "",
          guardianPhone: student.guardianPhone || "",
          batch: student.batch || fallbackBatch,
          department: student.department || "",
          source: student.source === "external" ? "external" : "internal",
          mcqAnswered: existing ? toSafeNumber(existing.mcqAnswered, 0) : 0,
          mcqCorrect: existing ? toSafeNumber(existing.mcqCorrect, 0) : 0,
          mcqIncorrect: existing ? toSafeNumber(existing.mcqIncorrect, 0) : 0,
          mcqMarks: existing ? toSafeNumber(existing.mcqMarks, 0) : 0,
          writtenMarks: existing ? toSafeNumber(existing.writtenMarks, 0) : 0,
        };
      });

      replace(rows);

      if (showToast) {
        toast.success(`${rows.length} জন student লোড হয়েছে।`);
      }
    },
    [nextRequestId, isLatestRequest, triggerGetStudents, replace, form],
  );

  const syncStudentsFromBackend = useCallback(
    async (
      targetSession: string,
      batchTitle: string,
      excelStudentMap: Map<string, ExcelMarkRecord>,
      options?: { showToast?: boolean },
    ) => {
      const trimmedSession = targetSession.trim();
      const trimmedBatch = batchTitle.trim();

      if (!trimmedSession) {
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
        .map((id) => getCoreStudentId(id))
        .filter(Boolean);

      await fetchAndPopulateStudents(
        {
          session: trimmedSession,
          ...(trimmedBatch ? { batch: trimmedBatch } : {}),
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

  /** Search by single ID or start–end range */
  const handleSearchStudentsByIdOrRange = useCallback(
    async (override?: {
      startId?: string;
      endId?: string;
      studentIdOrQuery?: string;
    }) => {
      const startVal = (override?.startId ?? startStudentId).trim();
      const endVal = (override?.endId ?? endStudentId).trim();
      const queryVal = (
        override?.studentIdOrQuery ?? studentSearchQuery
      ).trim();
      const trimmedSession = session.trim();
      const trimmedBatch = selectedBatch.trim();

      if (
        !startVal &&
        !endVal &&
        !queryVal &&
        !trimmedSession &&
        !trimmedBatch
      ) {
        toast.error("Student ID, Start/End ID, Session অথবা Batch দিন।");
        return;
      }

      lastExcelMapRef.current = null;
      setExcelFileName("");

      try {
        await fetchAndPopulateStudents(
          {
            ...(trimmedSession ? { session: trimmedSession } : {}),
            ...(trimmedBatch ? { batch: trimmedBatch } : {}),
            ...(startVal ? { startStudentId: startVal } : {}),
            ...(endVal ? { endStudentId: endVal } : {}),
            ...(queryVal ? { studentId: queryVal, search: queryVal } : {}),
          },
          {
            excelMap: null,
            preserveExistingMarks: true,
            showToast: true,
          },
        );
      } catch (err: unknown) {
        toast.error(getErrorMessage(err, "Student খুঁজে পাওয়া যায়নি।"));
      }
    },
    [
      startStudentId,
      endStudentId,
      studentSearchQuery,
      session,
      selectedBatch,
      fetchAndPopulateStudents,
    ],
  );

  // Validate excel marks when exam changes
  useEffect(() => {
    const excelMap = lastExcelMapRef.current;
    if (!excelMap || !selectedExam) return;

    const errors = validateExcelMarksAgainstExam(excelMap, selectedExam);
    if (errors.length > 0) {
      nextRequestId();
      lastExcelMapRef.current = null;
      replace([]);
      setExcelFileName("");
      toast.error(
        `Selected exam-এর maximum marks অতিক্রম করেছে:\n${errors
          .slice(0, 5)
          .join("\n")}`,
      );
    }
  }, [selectedExam, replace, nextRequestId]);

  // Re-sync on session / batch change when excel is loaded
  useEffect(() => {
    const trimmedSession = session.trim();
    const trimmedBatch = selectedBatch.trim();
    const excelMap = lastExcelMapRef.current;

    if (excelMap && excelMap.size > 0) {
      if (!trimmedSession) {
        nextRequestId();
        lastExcelMapRef.current = null;
        replace([]);
        setExcelFileName("");
        return;
      }

      syncStudentsFromBackend(trimmedSession, trimmedBatch, excelMap).catch(
        (err: unknown) => {
          replace([]);
          toast.error(
            getErrorMessage(err, "Session অনুযায়ী student লোড করা যায়নি।"),
          );
        },
      );
      return;
    }

    // No excel: load by batch and/or session only when something is selected
    if (trimmedBatch || trimmedSession) {
      fetchAndPopulateStudents(
        {
          ...(trimmedSession ? { session: trimmedSession } : {}),
          ...(trimmedBatch ? { batch: trimmedBatch } : {}),
        },
        {
          excelMap: null,
          preserveExistingMarks: true,
          showToast: false,
        },
      ).catch((err: unknown) => {
        replace([]);
        toast.error(
          getErrorMessage(
            err,
            "Batch/Session অনুযায়ী student লোড করা যায়নি।",
          ),
        );
      });
    } else {
      nextRequestId();
      replace([]);
    }
  }, [
    session,
    selectedBatchId,
    selectedBatch,
    replace,
    syncStudentsFromBackend,
    fetchAndPopulateStudents,
    nextRequestId,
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

    if (!session.trim()) {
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

        lastExcelMapRef.current = excelStudentMap;
        setExcelFileName(file.name);

        await syncStudentsFromBackend(session, selectedBatch, excelStudentMap);
      } catch (err: unknown) {
        setExcelFileName("");
        lastExcelMapRef.current = null;
        toast.error(getErrorMessage(err, "Excel upload failed."));
      } finally {
        e.target.value = "";
      }
    };

    reader.onerror = () => {
      setExcelFileName("");
      lastExcelMapRef.current = null;
      toast.error("Failed to read Excel file.");
      e.target.value = "";
    };

    reader.readAsArrayBuffer(file);
  };

  const handleSessionBatchLookup = async () => {
    const trimmedSession = session.trim();
    const trimmedBatch = selectedBatch.trim();
    const startVal = startStudentId.trim();
    const endVal = endStudentId.trim();
    const queryVal = studentSearchQuery.trim();

    if (!trimmedSession && !trimmedBatch && !startVal && !endVal && !queryVal) {
      toast.error("প্রথমে Session, Batch অথবা Student ID / Range দিন।");
      return;
    }

    lastExcelMapRef.current = null;
    setExcelFileName("");

    try {
      await fetchAndPopulateStudents(
        {
          ...(trimmedSession ? { session: trimmedSession } : {}),
          ...(trimmedBatch ? { batch: trimmedBatch } : {}),
          ...(startVal ? { startStudentId: startVal } : {}),
          ...(endVal ? { endStudentId: endVal } : {}),
          ...(queryVal ? { studentId: queryVal, search: queryVal } : {}),
        },
        {
          excelMap: null,
          preserveExistingMarks: true,
          showToast: true,
        },
      );
    } catch (err: unknown) {
      replace([]);
      toast.error(
        getErrorMessage(err, "Session/Batch অনুযায়ী student লোড করা যায়নি।"),
      );
    }
  };

  const handleClearForm = () => {
    nextRequestId();

    form.reset({
      batchId: "",
      examId: "",
      studentsMarks: [],
    });

    lastExcelMapRef.current = null;

    replace([]);
    setExcelFileName("");
    setStudentSearchQuery("");
    setStartStudentId("");
    setEndStudentId("");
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

      if (!values.studentsMarks?.length) {
        toast.error("No student data available to submit.");
        return;
      }

      const examFullMarks = toSafeNumber(selectedExam.fullMarks, 0);
      const maxMcqMarks = toSafeNumber(selectedExam.mcqFullMarks, 0);
      const maxWrittenMarks = toSafeNumber(selectedExam.writtenFullMarks, 0);

      if (examFullMarks <= 0) {
        toast.error("Invalid exam full marks.");
        return;
      }

      const studentIds = values.studentsMarks.map((student) =>
        normalizeStudentId(student.studentId),
      );

      if (new Set(studentIds).size !== studentIds.length) {
        toast.error("Duplicate student IDs found in the table.");
        return;
      }

      const formattedStudentsMarks: StudentMarkPayloadItem[] =
        values.studentsMarks.map((student) => {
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

          const studentBatch = String(student.batch ?? "").trim();

          if (!studentBatch) {
            throw new Error(
              `${student.studentId}: Student batch information is missing.`,
            );
          }

          return {
            studentId: student.studentId.trim(),
            name: student.name.trim(),
            phone: student.phone?.trim() ?? "",
            guardianName: student.guardianName?.trim() ?? "",
            guardianPhone: student.guardianPhone?.trim() ?? "",
            batch: studentBatch,
            department: student.department?.trim() ?? "",
            source: student.source,
            mcqAnswered: toSafeNumber(student.mcqAnswered),
            mcqCorrect: toSafeNumber(student.mcqCorrect),
            mcqIncorrect: toSafeNumber(student.mcqIncorrect),
            mcqMarks,
            writtenMarks,
            fullMarks: examFullMarks,
          };
        });

      const currentBatchId = String(values.batchId ?? "").trim();

      const payload: CreateResultSheetRequest = {
        examId: values.examId,
        fullMarks: examFullMarks,
        studentsMarks: formattedStudentsMarks,
        ...(currentBatchId
          ? {
              batchId: currentBatchId,
              ...(selectedBatch ? { batch: selectedBatch } : {}),
            }
          : {}),
      };

      const response = await createResultSheets(payload).unwrap();

      toast.success(
        response.message || "Result sheet submitted successfully.",
        {
          description: `Processed: ${response.meta.totalProcessed}, Inserted: ${response.meta.insertedCount}, Updated: ${response.meta.updatedCount}`,
        },
      );

      replace(
        values.studentsMarks.map((student) => ({
          ...student,
          mcqAnswered: 0,
          mcqCorrect: 0,
          mcqIncorrect: 0,
          mcqMarks: 0,
          writtenMarks: 0,
        })),
      );

      setStudentSearchQuery("");
    } catch (err: unknown) {
      console.error("RESULT SHEET SUBMISSION FAILED:", err);
      toast.error(getErrorMessage(err, "Failed to submit exam marks."));
    }
  };

  const handleInvalidSubmit = (errors: typeof form.formState.errors) => {
    console.error("FORM VALIDATION FAILED:", errors);
    toast.error("Form validation failed. Check the console.");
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
    isStudentLoading: isStudentFetching,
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

    handleExcelUpload,
    handleSessionBatchLookup,
    handleSearchStudentsByIdOrRange,

    excelFileName,
    handleClearForm,

    onSubmit: form.handleSubmit(handleFormSubmit, handleInvalidSubmit),
  };
}
