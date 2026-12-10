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
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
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
      `Batch: ${batchName}  |  Exam: ${examName}  |  Session: ${session}  |  Generated: ${generatedDate}`,
    ],
    [], // Blank separator row
    [
      "Rank",
      "Student Name",
      "Student ID",
      "Student Phone",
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
  const dataRows = results.map((item) => {
    const percentageValue = Number(item.percentage ?? item.total ?? 0);

    return [
      sanitizeExcelCell(`#${item.rank}`),
      sanitizeExcelCell(item.name || "—"),
      sanitizeExcelCell(item.studentId || "—"),
      sanitizeExcelCell(item.phone || "—"),
      sanitizeExcelCell(item.guardianName || "—"),
      sanitizeExcelCell(item.guardianPhone || "—"),
      sanitizeExcelCell(item.batch || "—"),
      sanitizeExcelCell(item.exam || "—"),
      sanitizeExcelCell(item.date || "—"),
      sanitizeExcelCell(Number(item.mcq ?? 0)),
      sanitizeExcelCell(Number(item.correct ?? 0)),
      sanitizeExcelCell(Number(item.incorrect ?? 0)),
      sanitizeExcelCell(Number(item.written ?? 0)),
      sanitizeExcelCell(Number(item.total ?? 0)),
      sanitizeExcelCell(`${percentageValue}%`),
      sanitizeExcelCell(item.remarks || "—"),
    ];
  });

  const worksheetData = [...reportHeaderRows, ...dataRows];
  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);

  // Merge Title & Subtitle across all 16 columns (index 0 to 15)
  worksheet["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 15 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 15 } },
  ];

  // Set column widths aligned with the 16 columns
  worksheet["!cols"] = [
    { wch: 8 }, // Rank
    { wch: 24 }, // Student Name
    { wch: 15 }, // Student ID
    { wch: 16 }, // Student Phone
    { wch: 22 }, // Guardian Name
    { wch: 16 }, // Guardian Phone
    { wch: 14 }, // Batch
    { wch: 22 }, // Examination
    { wch: 14 }, // Exam Date
    { wch: 12 }, // MCQ Score
    { wch: 10 }, // Correct
    { wch: 10 }, // Wrong
    { wch: 14 }, // Written Score
    { wch: 13 }, // Total Score
    { wch: 15 }, // Percentage (%)
    { wch: 24 }, // Remarks
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Result Sheet");

  const safeFileName = fileName.endsWith(".xlsx")
    ? fileName
    : `${fileName}.xlsx`;

  XLSX.writeFile(workbook, safeFileName);
}
