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

/**
 * Backend student response.
 * Guardian information comes from the database, not from Excel.
 */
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

/**
 * Extended student type for this hook.
 */
type LookupStudent = IStudent & {
  guardianName: string;
  guardianPhone: string;
};

/**
 * Keep guardian fields in React Hook Form field-array rows.
 */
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

/**
 * EEE-9116 -> 9116
 * 9116 -> 9116
 */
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

/**
 * Convert backend student response to frontend student object.
 */
const toIStudent = (student: RawStudentInput): LookupStudent => ({
  _id: String(student._id ?? student.id ?? ""),
  studentId: String(student.studentId ?? ""),
  name: String(student.name ?? ""),
  phone: String(student.phone ?? ""),

  // Guardian fields from backend database
  guardianName: String(student.guardianName ?? ""),
  guardianPhone: String(
    student.guardianPhone ?? student.guardianPhoneNumber ?? "",
  ),

  batch: String(student.batch ?? ""),
  department: String(student.department ?? ""),
  source: student.source === "external" ? "external" : "internal",
});

/**
 * Extract students from different possible API response structures.
 *
 * Supported:
 * [students]
 * { data: [students] }
 * { students: [students] }
 * { data: { students: [students] } }
 * { data: { data: [students] } }
 */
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

/**
 * Validate Excel marks against the selected exam.
 *
 * Marks may be lower than the exam maximum.
 * Marks cannot be higher than the exam maximum.
 */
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

  const lastExcelMapRef = useRef<Map<string, ExcelMarkRecord> | null>(null);

  const syncRequestIdRef = useRef(0);

  const bumpSyncRequestId = useCallback((): number => {
    syncRequestIdRef.current += 1;
    return syncRequestIdRef.current;
  }, []);

  const getSyncRequestId = useCallback((): number => {
    return syncRequestIdRef.current;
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

    if (Array.isArray(payload)) {
      return payload;
    }

    if (Array.isArray(payload.exams)) {
      return payload.exams;
    }

    if (Array.isArray(payload.data)) {
      return payload.data;
    }

    return [];
  }, [examsResponse]);

  const selectedExam = useMemo(
    () =>
      exams.find((exam) => String(exam._id) === String(selectedExamId)) || null,
    [exams, selectedExamId],
  );

  /**
   * Fetch students and merge Excel marks with database student data.
   */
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

      // Validate marks before making the API request.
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

      const requestId = bumpSyncRequestId();

      const excelIds = Array.from(excelStudentMap.keys())
        .map((id) => normalizeStudentId(id))
        .filter(Boolean);

      const queryArgs: Record<string, unknown> = {
        session: trimmedSession,
        limit: "all",
      };

      if (trimmedBatch) {
        queryArgs.batch = trimmedBatch;
      }

      if (excelIds.length > 0) {
        queryArgs.studentIds = excelIds.join(",");
      }

      const response = (await triggerGetStudents(
        queryArgs as Parameters<typeof triggerGetStudents>[0],
      ).unwrap()) as StudentsApiResponse;

      // Ignore stale API responses.
      if (requestId !== getSyncRequestId()) {
        return;
      }

      const fetchedStudents = extractStudentsFromResponse(response);

      if (fetchedStudents.length === 0) {
        replace([]);

        throw new Error(
          `এই session (${trimmedSession})${
            trimmedBatch ? ` / batch (${trimmedBatch})` : ""
          }-এ কোনো student পাওয়া যায়নি।`,
        );
      }

      const dbStudentByCoreId = new Map<string, LookupStudent>();

      for (const student of fetchedStudents) {
        const coreId = getCoreStudentId(student.studentId);

        if (coreId && !dbStudentByCoreId.has(coreId)) {
          dbStudentByCoreId.set(coreId, student);
        }
      }

      const mergedRows: ExamMarksRow[] = [];
      const missingIds: string[] = [];

      for (const [excelCoreId, excelRecord] of excelStudentMap) {
        const normalizedExcelId = normalizeStudentId(excelCoreId);

        const dbStudent = dbStudentByCoreId.get(normalizedExcelId);

        if (!dbStudent) {
          missingIds.push(normalizedExcelId);
          continue;
        }

        mergedRows.push({
          studentId: dbStudent.studentId,
          name: dbStudent.name,
          phone: dbStudent.phone || "",

          // Guardian information from database
          guardianName: dbStudent.guardianName || "",
          guardianPhone: dbStudent.guardianPhone || "",

          batch: dbStudent.batch || trimmedBatch,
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
          "Excel-এর কোনো Roll No নির্বাচিত session-এর student-এর সঙ্গে মিলেনি।",
        );
      }

      replace(mergedRows);

      if (options?.showToast !== false) {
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
    },
    [
      selectedExam,
      bumpSyncRequestId,
      getSyncRequestId,
      replace,
      triggerGetStudents,
    ],
  );

  /**
   * If exam changes, validate previously uploaded Excel marks again.
   */
  useEffect(() => {
    const excelMap = lastExcelMapRef.current;

    if (!excelMap || !selectedExam) return;

    const errors = validateExcelMarksAgainstExam(excelMap, selectedExam);

    if (errors.length > 0) {
      bumpSyncRequestId();
      lastExcelMapRef.current = null;
      replace([]);
      setExcelFileName("");

      toast.error(
        `Selected exam-এর maximum marks অতিক্রম করেছে:\n${errors
          .slice(0, 5)
          .join("\n")}`,
      );
    }
  }, [selectedExam, replace, bumpSyncRequestId]);

  /**
   * Re-sync uploaded Excel when session or batch changes.
   */
  useEffect(() => {
    if (!session.trim()) {
      bumpSyncRequestId();
      lastExcelMapRef.current = null;
      replace([]);
      setExcelFileName("");
      return;
    }

    const excelMap = lastExcelMapRef.current;

    if (excelMap && excelMap.size > 0) {
      syncStudentsFromBackend(session, selectedBatch, excelMap).catch(
        (err: unknown) => {
          replace([]);

          toast.error(
            getErrorMessage(err, "Session অনুযায়ী student লোড করা যায়নি।"),
          );
        },
      );
    }
  }, [
    session,
    selectedBatchId,
    selectedBatch,
    replace,
    syncStudentsFromBackend,
    bumpSyncRequestId,
  ]);

  /**
   * Student search.
   */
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

  /**
   * Excel upload and parsing.
   */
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

            if (column !== undefined) {
              return column;
            }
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

        // Validate marks before saving the Excel map.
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

  /**
   * Load all students by session and optional batch.
   * This works without uploading Excel.
   */
  const handleSessionBatchLookup = async () => {
    const trimmedSession = session.trim();
    const trimmedBatch = selectedBatch.trim();

    if (!trimmedSession) {
      toast.error("প্রথমে Session নির্বাচন করুন।");
      return;
    }

    const requestId = bumpSyncRequestId();

    try {
      const queryArgs: Record<string, unknown> = {
        session: trimmedSession,
        limit: "all",
      };

      if (trimmedBatch) {
        queryArgs.batch = trimmedBatch;
      }

      const response = (await triggerGetStudents(
        queryArgs as Parameters<typeof triggerGetStudents>[0],
      ).unwrap()) as StudentsApiResponse;

      if (requestId !== getSyncRequestId()) return;

      const fetchedStudents = extractStudentsFromResponse(response);

      if (!fetchedStudents.length) {
        replace([]);
        toast.info("এই Session / Batch-এ কোনো student পাওয়া যায়নি।");
        return;
      }

      const rows: ExamMarksRow[] = fetchedStudents.map((student) => ({
        studentId: student.studentId,
        name: student.name,
        phone: student.phone || "",

        // Guardian information from database
        guardianName: student.guardianName || "",
        guardianPhone: student.guardianPhone || "",

        batch: student.batch || trimmedBatch,
        department: student.department || "",
        source: student.source === "external" ? "external" : "internal",

        mcqAnswered: 0,
        mcqCorrect: 0,
        mcqIncorrect: 0,
        mcqMarks: 0,
        writtenMarks: 0,
      }));

      replace(rows);

      toast.success(`${fetchedStudents.length} জন student লোড হয়েছে।`);
    } catch (err: unknown) {
      if (requestId !== getSyncRequestId()) return;

      replace([]);

      toast.error(
        getErrorMessage(err, "Session অনুযায়ী student লোড করা যায়নি।"),
      );
    }
  };

  /**
   * Clear form.
   */
  const handleClearForm = () => {
    bumpSyncRequestId();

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

  /**
   * Submit exam marks.
   */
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

      // Exam-এর actual full marks
      const examFullMarks = toSafeNumber(selectedExam.fullMarks, 0);
      const maxMcqMarks = toSafeNumber(selectedExam.mcqFullMarks, 0);
      const maxWrittenMarks = toSafeNumber(selectedExam.writtenFullMarks, 0);

      if (examFullMarks <= 0) {
        toast.error("Invalid exam full marks.");
        return;
      }

      // Duplicate student ID validation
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

            // প্রতিটি student-এর নিজের batch
            batch: studentBatch,

            department: student.department?.trim() ?? "",
            source: student.source,

            mcqAnswered: toSafeNumber(student.mcqAnswered),
            mcqCorrect: toSafeNumber(student.mcqCorrect),
            mcqIncorrect: toSafeNumber(student.mcqIncorrect),
            mcqMarks,
            writtenMarks,

            // প্রতিটি result-এর full marks
            fullMarks: examFullMarks,
          };
        });

      const selectedBatchId = String(values.batchId ?? "").trim();

      // Batch select করা থাকলেই top-level batch তথ্য যাবে।
      const payload: CreateResultSheetRequest = {
        examId: values.examId,
        fullMarks: examFullMarks,
        studentsMarks: formattedStudentsMarks,

        ...(selectedBatchId
          ? {
              batchId: selectedBatchId,
              ...(selectedBatch ? { batch: selectedBatch } : {}),
            }
          : {}),
      };

      console.log("RESULT SHEET SUBMISSION:", payload);

      const response = await createResultSheets(payload).unwrap();

      console.log("RESULT SHEET CREATED:", response);

      toast.success(
        response.message || "Result sheet submitted successfully.",
        {
          description: `Processed: ${response.meta.totalProcessed}, Inserted: ${response.meta.insertedCount}, Updated: ${response.meta.updatedCount}`,
        },
      );

      // Successful submission-এর পর marks reset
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

    excelFileName,
    handleClearForm,

    onSubmit: form.handleSubmit(handleFormSubmit, handleInvalidSubmit),
  };
}
