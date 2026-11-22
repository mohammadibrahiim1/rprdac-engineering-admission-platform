import * as XLSX from "xlsx";

export type StudentExportRecord = Record<string, unknown>;

export interface ExportResult {
  success: boolean;
  message?: string;
}

const EXCLUDED_KEYS = new Set<string>([
  "_id",
  "createdAt",
  "updatedAt",
  "__v",
  "studentPhoto",
]);

const MAX_CELL_LEN = 32_000;

const PRIORITY_KEYS: readonly string[] = [
  "name",
  "studentId",
  "phone",
  "batch",
  "session",
  "status",
];

const sanitizeCellValue = (val: unknown): string => {
  if (val === undefined || val === null || val === "") return "—";
  let str: string;
  if (typeof val === "object") {
    try {
      str = JSON.stringify(val);
    } catch {
      str = String(val);
    }
  } else {
    str = String(val);
  }
  return str.length > MAX_CELL_LEN ? `${str.slice(0, MAX_CELL_LEN)}…` : str;
};

export const getAllExportableFields = (
  students: StudentExportRecord[] = [],
): string[] => {
  if (!Array.isArray(students) || students.length === 0) return [];
  return Array.from(
    new Set(
      students.flatMap((s) =>
        s && typeof s === "object" ? Object.keys(s) : [],
      ),
    ),
  ).filter((k) => !EXCLUDED_KEYS.has(k));
};

export const exportStudentsToExcel = (
  students: StudentExportRecord[] = [],
  filename: string = "students",
  selectedKeys: string[] = [],
): ExportResult => {
  if (!Array.isArray(students) || students.length === 0) {
    return { success: false, message: "No data to export" };
  }

  try {
    // 1. Extract all valid keys present in the student records
    const allAvailableKeys = getAllExportableFields(students) || [];

    // 2. Use user-selected fields if provided (filtered to valid keys), otherwise fall back to all
    const validSelectedKeys = Array.isArray(selectedKeys)
      ? selectedKeys.filter((k) => allAvailableKeys.includes(k))
      : [];

    const baseKeysToUse =
      validSelectedKeys.length > 0 ? validSelectedKeys : allAvailableKeys;

    if (baseKeysToUse.length === 0) {
      return { success: false, message: "No valid fields available to export" };
    }

    // 3. Deduplicate and order columns so priority keys appear first
    const safePriorityKeys = Array.isArray(PRIORITY_KEYS) ? PRIORITY_KEYS : [];
    const orderedKeys: string[] = Array.from(
      new Set([
        ...safePriorityKeys.filter((k) => baseKeysToUse.includes(k)),
        ...baseKeysToUse.filter((k) => !safePriorityKeys.includes(k)),
      ]),
    );

    // 4. Format headers (camelCase / acronyms to Title Case)
    const headers: string[] = orderedKeys.map((k) =>
      k
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
        .replace(/^./, (s) => s.toUpperCase())
        .trim(),
    );

    // 5. Build 2D Array of Arrays (AOA) & track max column lengths in a single pass
    const colWidths: number[] = headers.map((header) => header.length + 4);
    const aoa: (string | number | boolean)[][] = [headers];

    students.forEach((student) => {
      const rowValues = orderedKeys.map((key, colIndex) => {
        const rawSanitized = sanitizeCellValue(student?.[key]);
        const cellValue =
          rawSanitized === null || rawSanitized === undefined
            ? ""
            : rawSanitized;

        const strLen = String(cellValue).length;
        if (strLen > colWidths[colIndex]) {
          colWidths[colIndex] = strLen;
        }

        return cellValue;
      });

      aoa.push(rowValues);
    });

    // 6. Create worksheet from AOA and apply column widths
    const worksheet = XLSX.utils.aoa_to_sheet(aoa);
    worksheet["!cols"] = colWidths.map((maxLen) => ({
      wch: Math.min(maxLen + 2, 50),
    }));

    // 7. Create workbook, append sheet, and trigger sanitized browser download
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Students");

    const safeFilename =
      String(filename || "students")
        .replace(/\.xlsx$/i, "")
        .replace(/[^a-zA-Z0-9_-]/g, "_") || "students";

    const date = new Date().toISOString().slice(0, 10);
    const fullFileName = `${safeFilename}_${date}.xlsx`;

    XLSX.writeFile(workbook, fullFileName);

    return { success: true };
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to export Excel file.";
    return {
      success: false,
      message,
    };
  }
};
