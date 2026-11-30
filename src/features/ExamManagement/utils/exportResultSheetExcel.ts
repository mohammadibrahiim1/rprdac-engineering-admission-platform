import * as XLSX from "xlsx";
import { StudentResultItem } from "../types/ResultSheet.types";

interface ExportResultSheetOptions {
  results: StudentResultItem[];
  batchName?: string;
  examName?: string;
  fileName?: string;
  session?: string;
}

const sanitizeExcelCell = (value: unknown): string | number => {
  if (typeof value === "number") return value;
  const str = String(value ?? "");
  // Excel formula injection prevention
  return /^[\s]*[=+\-@]/.test(str) ? `'${str}` : str;
};

export function exportResultSheetToExcel({
  results,
  batchName = "All Batches",
  examName = "All Exams",
  session = "All Sessions",
  fileName = "examination-results.xlsx",
}: ExportResultSheetOptions) {
  if (!results || results.length === 0) return;

  const generatedDate = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });

  // Report Header Section
  const reportHeaderRows = [
    ["RPR DUET ADMISSION CARE - EXAMINATION RESULT SHEET"],
    [
      `Batch: ${batchName}  |  Exam: ${examName} |Session: ${session}  |  |  Generated: ${generatedDate}`,
    ],
    [], // Blank separator row
    [
      "Rank",
      "Student Name",
      "Student ID",
      "Guardian Name",
      "Guardian Phone",
      "Batch",
      "Examination",
      "Exam Date",
      "MCQ Score",
      "Correct",
      "Wrong",
      "Written Score",
      "Total Score",
      "Percentage (%)",
      "Remarks",
    ],
  ];

  // Student Data Rows
  const dataRows = results.map((item) => [
    sanitizeExcelCell(`#${item.rank}`),
    sanitizeExcelCell(item.name),
    sanitizeExcelCell(item.studentId),
    sanitizeExcelCell(item.guardianName || "—"),
    sanitizeExcelCell(item.guardianPhone || "—"),
    sanitizeExcelCell(item.batch),
    sanitizeExcelCell(item.exam),
    sanitizeExcelCell(item.date),
    sanitizeExcelCell(item.mcq),
    sanitizeExcelCell(item.correct),
    sanitizeExcelCell(item.incorrect),
    sanitizeExcelCell(item.written),
    sanitizeExcelCell(item.total),
    sanitizeExcelCell(`${item.percentage ?? item.total}%`),
    sanitizeExcelCell(item.remarks),
  ]);

  const worksheetData = [...reportHeaderRows, ...dataRows];
  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);

  // Merge Title & Subtitle across all 13 columns
  worksheet["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 15 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 15 } },
  ];

  // Set clean column widths
  worksheet["!cols"] = [
    { wch: 8 },
    { wch: 24 },
    { wch: 15 },
    { wch: 22 },
    { wch: 16 },
    { wch: 14 },
    { wch: 14 },
    { wch: 22 },
    { wch: 14 },
    { wch: 12 },
    { wch: 10 },
    { wch: 10 },
    { wch: 14 },
    { wch: 13 },
    { wch: 15 },
    { wch: 15 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Result Sheet");

  XLSX.writeFile(workbook, fileName);
}
