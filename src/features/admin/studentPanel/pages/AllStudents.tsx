import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import * as XLSX from "xlsx";
import { toast } from "sonner";

import {
  Users,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Download,
  RefreshCw,
  UserPlus,
  Trash2,
  Loader2,
  FileText,
  Printer,
  X,
  KeyRound,
  UserCog,
} from "lucide-react";
import { Link } from "react-router-dom";
import useStudentManager from "../hooks/useStudentManager";
import { generatePhoneSheetPDF } from "../utils/generatePhoneSheetPDF";
import StudentTable from "../components/AllStudents/StudentTable";
import { StudentStatCard } from "../components/AllStudents/StudentStatCard";
import { StudentSessionCard } from "../components/AllStudents/StudentSessionCard";
import { StudentFilterBar } from "../components/AllStudents/StudentFilterBar";

import { generateAttendanceSheetPDF } from "../utils/generateAttendanceSheetPDF";
import { useAppSelector } from "@/hooks/storeHooks";
import StudentCourseAccessDialog, {
  type AccessStudent,
} from "@/features/course-library/components/access/StudentCourseAccessDialog";
import BulkCourseAccessDialog, {
  type BulkAccessMode,
} from "@/features/course-library/components/access/BulkCourseAccessDialog";
import BulkStatusDialog from "@/features/course-library/components/access/BulkStatusDialog";

const ADMIN_TYPES = ["admin", "superadmin"];

const pageVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.04 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3 } },
};

// Grouped and sorted Export Columns
const EXPORT_COLUMNS = [
  // --- Student Information ---
  { key: "serial", label: "Serial" },
  { key: "studentId", label: "Student Id" },
  { key: "sid", label: "Sid" },
  { key: "userType", label: "User Type" },
  { key: "admissionStatus", label: "Admission Status" },
  { key: "trackingId", label: "Tracking Id" },
  { key: "admissionSource", label: "Admission Source" },
  { key: "name", label: "Name" },
  { key: "nameInBangla", label: "Name In Bangla" },
  { key: "phone", label: "Phone" },
  { key: "studentWhatsAppNum", label: "Student Whats App Num" },
  { key: "bloodGroup", label: "Blood Group" },
  { key: "instituteName", label: "Institute Name" },
  { key: "session", label: "Session" },
  { key: "batch", label: "Batch" },
  { key: "newBatch", label: "New Batch" },
  { key: "oldBatch", label: "Old Batch" },
  { key: "department", label: "Department" },
  { key: "sscBoard", label: "Ssc Board" },
  { key: "sscGpa", label: "Ssc Gpa" },
  { key: "sscGroup", label: "Ssc Group" },
  { key: "sscPassingYear", label: "Ssc Passing Year" },
  { key: "diplomaBoard", label: "Diploma Board" },
  { key: "diplomaGpa", label: "Diploma Gpa" },
  { key: "diplomaGroup", label: "Diploma Group" },
  { key: "diplomaPassingYear", label: "Diploma Passing Year" },
  { key: "cgpa", label: "Cgpa" },

  // --- Guardian Information ---
  { key: "guardianName", label: "Guardian Name" },
  { key: "relationWithGuardian", label: "Relation With Guardian" },
  { key: "guardianPhone", label: "Guardian Phone" },
  { key: "guardianWhatsAppNum", label: "Guardian Whats App Num" },

  // --- Address Information ---
  { key: "permanentZilla", label: "Permanent Zilla" },
  { key: "permanentUpozilla", label: "Permanent Upozilla" },
  { key: "permanentVillage", label: "Permanent Village" },
  { key: "permanentPostcode", label: "Permanent Postcode" },
  { key: "presentZilla", label: "Present Zilla" },
  { key: "presentUpozilla", label: "Present Upozilla" },
  { key: "presentVillage", label: "Present Village" },
  { key: "presentPostcode", label: "Present Postcode" },

  // --- Payment & Financial Information ---
  { key: "paymentStatus", label: "Payment Status" },
  { key: "receiptNo", label: "Receipt No" },
  { key: "invoiceNo", label: "Invoice No" },
  { key: "amount", label: "Amount" },
  { key: "paymentType", label: "Payment Type" },
  { key: "paymentMethod", label: "Payment Method" },
  { key: "transactionId", label: "Transaction Id" },
  { key: "accountNumber", label: "Account Number" },
  { key: "paymentDate", label: "Payment Date" },
  { key: "courseFee", label: "Course Fee" },
  { key: "admissionFee", label: "Admission Fee" },
  { key: "referenceDiscount", label: "Reference Discount" },
  { key: "cgpaDiscount", label: "Cgpa Discount" },
  { key: "netDiscount", label: "Net Discount" },
  { key: "totalAfterDiscount", label: "Total After Discount" },
  { key: "studentPaid", label: "Student Paid" },
  { key: "admissionFeePaid", label: "Admission Fee Paid" },
  { key: "dueAmount", label: "Due Amount" },
  { key: "admissionFeeDue", label: "Admission Fee Due" },
  { key: "previousDueAmount", label: "Previous Due Amount" },
  { key: "updatedDueAmount", label: "Updated Due Amount" },
  { key: "studentReturnAmount", label: "Student Return Amount" },
  { key: "deductMoney", label: "Deduct Money" },
  { key: "cashback", label: "Cashback" },
  { key: "messServiceCharge", label: "Mess Service Charge" },
  { key: "messServiceChargePaid", label: "Mess Service Charge Paid" },
  { key: "messServiceChargeDue", label: "Mess Service Charge Due" },
  { key: "paymentHistory", label: "Payment History" },

  // --- Payment Audit Details ---
  { key: "paymentAudit_receivedAt", label: "Payment Audit Received At" },
  { key: "paymentAudit_receivedBy_name", label: "Payment Received By Name" },
  { key: "paymentAudit_receivedBy_phone", label: "Payment Received By Phone" },
  { key: "paymentAudit_receivedBy_role", label: "Payment Received By Role" },
  {
    key: "paymentAudit_receivedBy_userId",
    label: "Payment Received By User ID",
  },

  { key: "paymentAudit_submittedAt", label: "Payment Audit Submitted At" },
  { key: "paymentAudit_submittedBy_name", label: "Payment Submitted By Name" },
  {
    key: "paymentAudit_submittedBy_phone",
    label: "Payment Submitted By Phone",
  },
  { key: "paymentAudit_submittedBy_role", label: "Payment Submitted By Role" },
  {
    key: "paymentAudit_submittedBy_userId",
    label: "Payment Submitted By User ID",
  },

  { key: "paymentAudit_lastUpdatedAt", label: "Payment Audit Last Updated At" },
  {
    key: "paymentAudit_lastUpdatedBy_name",
    label: "Payment Last Updated By Name",
  },
  {
    key: "paymentAudit_lastUpdatedBy_phone",
    label: "Payment Last Updated By Phone",
  },
  {
    key: "paymentAudit_lastUpdatedBy_role",
    label: "Payment Last Updated By Role",
  },
  {
    key: "paymentAudit_lastUpdatedBy_userId",
    label: "Payment Last Updated By User ID",
  },

  // --- Other & System Details ---
  { key: "mess", label: "Mess" },
  { key: "room", label: "Room" },
  { key: "comment", label: "Comment" },
  { key: "note", label: "Note" },
  { key: "activityLogs", label: "Activity Logs" },
  { key: "notifications", label: "Notifications" },

  // --- General Audit Details ---
  { key: "audit_submittedBy", label: "Audit Submitted By" },
  { key: "audit_submittedAt", label: "Audit Submitted At" },
  { key: "audit_lastUpdatedBy", label: "Audit Last Updated By" },
  { key: "audit_lastUpdatedAt", label: "Audit Last Updated At" },
];

const AllStudents = () => {
  const {
    students,
    meta,
    stats,
    folders,
    isLoading,
    isFetching,
    error,
    isDeleting,
    currentPage,
    setCurrentPage,
    limit,
    selectedSession,
    setSelectedSession,
    selectedBatch,
    filteredBatches,
    batchQuery,
    setBatchQuery,
    isBatchDropdownOpen,
    setIsBatchDropdownOpen,
    handleBatchSelect,
    handleClearBatch,
    hasActiveFilters,
    selectedIds,
    handleSelectId,
    handleSelectAll,
    allMatching,
    isFetchingMatching,
    handleSelectAllMatching,
    handleClearSelection,
    targetIds,
    selectedStatus,
    handleStatusChange,
    selectedDepartment,
    handleDepartmentChange,
    debouncedSearch,
    setDebouncedSearch,
    handleClearAll,
    handleLimitChange,
    handleDeleteSelected,
    // handleDeleteOne,
    refetch,
  } = useStudentManager();

  const userType = useAppSelector((state) => state.auth.user?.userType);
  const isAdmin = ADMIN_TYPES.includes(userType ?? "");
  const [accessStudent, setAccessStudent] = useState<AccessStudent | null>(
    null,
  );
  const [bulkAccessMode, setBulkAccessMode] = useState<BulkAccessMode | null>(
    null,
  );
  const [isStatusDialogOpen, setIsStatusDialogOpen] = useState(false);

  const totalItems = meta?.totalItems ?? 0;
  const isWholePageSelected =
    students.length > 0 &&
    students.every((student) => selectedIds.includes(student._id));
  const canSelectAllMatching =
    !allMatching && isWholePageSelected && totalItems > students.length;

  // Excel Modal State
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);
  const [selectedColumnKeys, setSelectedColumnKeys] = useState<string[]>(
    EXPORT_COLUMNS?.map((col) => col.key),
  );

  const sessionCards = useMemo(() => {
    if (!folders || !Array.isArray(folders)) return [];

    return folders.map((item: any) => {
      let badge = "Active";
      let badgeColor: "purple" | "blue" | "sky" | "amber" = "blue";
      let subtitle = "Regular Academic Session";

      const sessionName = item.session || "";

      if (sessionName.toLowerCase().includes("crash")) {
        badge = "Crash Batch";
        badgeColor = "amber";
        subtitle = "High-Intensity Problem Solving Sprint";
      } else if (
        sessionName.startsWith("2029") ||
        sessionName.startsWith("2030")
      ) {
        badge = "Pre-Registration";
        badgeColor = "purple";
        subtitle = "Foundational Diploma Bridge Intake";
      } else if (sessionName.startsWith("2025")) {
        badge = "Model Tests";
        badgeColor = "sky";
        subtitle = "Graduating Batch Revision & Mock Exam";
      }

      return {
        id: item.session,
        title: `Session ${item.session}`,
        subtitle,
        badge,
        badgeColor,
        progressLabel: "Enrolled Students",
        progressValue: item.totalStudents || 0,
        progressMax: Math.max((item.totalStudents || 0) + 100, 100),
        footerLeft: `${item.paidStudents || 0} Paid • ${item.dueStudents || 0} Due`,
      };
    });
  }, [folders]);

  const handleDownloadPhoneSheet = () => {
    if (!students.length) {
      toast.error("No students available for the selected batch!");
      return;
    }
    generatePhoneSheetPDF(
      students,
      selectedBatch || "All_Batches",
      selectedSession || "2026-2027",
    );
  };

  // download student attendance sheet
  const handleDownloadAttendanceSheet = () => {
    if (!students.length) {
      toast.error("No students available for the selected batch!");
      return;
    }
    generateAttendanceSheetPDF(
      students,
      selectedBatch || "All_Batches",
      selectedSession || "2026-2027",
    );
  };

  const handleToggleColumn = (key: string) => {
    setSelectedColumnKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleToggleAllColumns = () => {
    if (selectedColumnKeys.length === EXPORT_COLUMNS?.length) {
      setSelectedColumnKeys([]);
    } else {
      setSelectedColumnKeys(EXPORT_COLUMNS?.map((c) => c.key));
    }
  };

  const totalPages = meta?.totalPages || 1;

  const handleExportExcel = (): void => {
    if (!students || students.length === 0) {
      toast.error("No students available to export!");
      return;
    }

    if (!selectedColumnKeys || selectedColumnKeys.length === 0) {
      toast.error("Please select at least one column to export!");
      return;
    }

    const activeColumns = (EXPORT_COLUMNS || []).filter((col) =>
      selectedColumnKeys.includes(col.key),
    );

    if (activeColumns.length === 0) {
      toast.error("No valid columns matched your selection!");
      return;
    }

    try {
      const sessionText = selectedSession
        ? `Session: ${selectedSession}`
        : "All Sessions";
      const batchText = selectedBatch
        ? `Batch: ${selectedBatch}`
        : "All Batches";

      // 1. Build 2D Array of Arrays (AOA) for the worksheet
      const aoa: (string | number)[][] = [
        ["RPR DUET Admission Care"], // Row 1 (index 0): Title
        ["Phone: +880 1700-000000 | Address: Dhaka, Bangladesh"], // Row 2 (index 1): Subtitle
        [`${sessionText}  |  ${batchText}`], // Row 3 (index 2): Session & Batch
        [], // Row 4 (index 3): Blank spacer row
        activeColumns.map((col) => col.label), // Row 5 (index 4): Table Headers
      ];

      // 2. Map Student Data Rows
      students.forEach((student: Record<string, any>, index: number) => {
        const rowData = activeColumns.map((col): string | number => {
          if (col.key === "serial") return index + 1;

          // Handle paymentAudit nested objects (e.g., paymentAudit_receivedBy_name)
          if (col.key.startsWith("paymentAudit_")) {
            const parts = col.key.replace("paymentAudit_", "").split("_");
            if (parts.length === 1 && parts[0]) {
              const val = student.paymentAudit?.[parts[0]];
              return val !== undefined && val !== null ? String(val) : "";
            }
            if (parts.length >= 2 && parts[0] && parts[1]) {
              const val = student.paymentAudit?.[parts[0]]?.[parts[1]];
              return val !== undefined && val !== null ? String(val) : "";
            }
            return "";
          }

          // Handle general audit nested objects
          if (col.key.startsWith("audit_")) {
            const subKey = col.key.replace("audit_", "");
            const val = student.audit?.[subKey];
            return val !== undefined && val !== null ? String(val) : "";
          }

          // Direct property or fallback
          const directVal = student[col.key];
          if (Array.isArray(directVal)) {
            return JSON.stringify(directVal);
          }

          return directVal !== undefined && directVal !== null
            ? String(directVal)
            : "";
        });

        aoa.push(rowData);
      });

      // 3. Create Worksheet from AOA
      const worksheet = XLSX.utils.aoa_to_sheet(aoa);

      // 4. Dynamic Header Merging (spans across activeColumns width, minimum 5 columns)
      const mergeEndCol = Math.max(activeColumns.length - 1, 4);
      worksheet["!merges"] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: mergeEndCol } }, // A1:E1 (or wider)
        { s: { r: 1, c: 0 }, e: { r: 1, c: mergeEndCol } }, // A2:E2 (or wider)
        { s: { r: 2, c: 0 }, e: { r: 2, c: mergeEndCol } }, // A3:E3 (or wider)
      ];

      // 5. Auto-fit Column Widths (skipping merged title rows 0-2 so they don't stretch Col A)
      worksheet["!cols"] = activeColumns.map((_, colIndex) => {
        let maxLength = 10;
        for (let rowIndex = 4; rowIndex < aoa.length; rowIndex++) {
          const cellValue = aoa[rowIndex]?.[colIndex];
          const strLen =
            cellValue !== undefined && cellValue !== null
              ? String(cellValue).length
              : 0;
          if (strLen > maxLength) {
            maxLength = strLen;
          }
        }
        return { wch: Math.min(Math.max(maxLength + 3, 12), 35) };
      });

      // 6. Optional Row Heights
      worksheet["!rows"] = [
        { hpt: 30 }, // Row 1
        { hpt: 20 }, // Row 2
        { hpt: 20 }, // Row 3
        { hpt: 15 }, // Row 4 spacer
        { hpt: 24 }, // Row 5 header
      ];

      // 7. Create Workbook & Trigger Sanitized Browser Download
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Students Report");

      const safeBatch = String(selectedBatch || "All_Batches").replace(
        /[^a-zA-Z0-9_-]/g,
        "_",
      );
      const safeSession = String(selectedSession || "All_Sessions").replace(
        /[^a-zA-Z0-9_-]/g,
        "_",
      );
      const fileName = `Students_Report_${safeBatch}_${safeSession}.xlsx`;

      XLSX.writeFile(workbook, fileName);

      setIsExcelModalOpen(false);
      toast.success("Excel sheet exported successfully!");
    } catch (err) {
      toast.error("Failed to export Excel sheet.");
    }
  };

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={pageVariants}
      className="min-h-screen font-sans"
    >
      <motion.section
        variants={itemVariants}
        className="relative overflow-hidden bg-linear-to-br from-slate-900 via-blue-950 to-indigo-950 text-white"
      >
        <div className="relative px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-200 text-xs font-medium mb-4">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
                Live Registry Database
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight bg-clip-text text-transparent bg-linear-to-r from-white via-sky-100 to-sky-300">
                Students Registry
              </h1>
              <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                View and update verified candidates, monitor department seat
                quotas, and track installments.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <StudentStatCard
                icon={Users}
                value={(
                  meta?.totalItems ??
                  stats?.totalEnrolled ??
                  0
                ).toLocaleString()}
                label="Total Enrolled"
                subLabel="+14.2% YoY Int"
                accent="blue"
              />
              <StudentStatCard
                icon={CheckCircle2}
                value={(stats?.paidCount ?? 0).toLocaleString()}
                label="Paid & Verified"
                subLabel="83% Cleared"
                accent="emerald"
              />
              <StudentStatCard
                icon={AlertCircle}
                value={(stats?.dueCount ?? 0).toLocaleString()}
                label="Fees Due"
                subLabel="Urgent Notice"
                accent="rose"
              />
              <StudentStatCard
                icon={TrendingUp}
                value={`${stats?.payRate ?? 94.8}%`}
                label="Pass Rate"
                subLabel="DUET Success Index"
                accent="indigo"
              />
            </div>
          </div>
        </div>
      </motion.section>

      <div className="px-4 sm:px-5 lg:px-5 py-6 space-y-6 mx-auto">
        <motion.section variants={itemVariants}>
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  Academic Sessions
                </h2>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                  {folders?.length} Active Directories
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {sessionCards?.map((card) => (
              <StudentSessionCard
                key={card?.id}
                {...card}
                isActive={
                  selectedSession === card?.id ||
                  selectedSession === card?.title
                }
                onClick={() => setSelectedSession(card?.id)}
              />
            ))}
          </div>
        </motion.section>

        <motion.section
          variants={itemVariants}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Student Master Registry
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Real-time candidate dossiers across engineering intakes.
              </p>
            </div>
          </div>

          <div className="px-5 py-4 border-b border-slate-100 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to="/dashboard/student-enrollment"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Enroll New Student
                </Link>

                {/* Export Excel Modal Button */}
                <button
                  type="button"
                  onClick={() => setIsExcelModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors shadow-sm"
                >
                  <Download className="w-3.5 h-3.5 text-indigo-600" />
                  Export Excel
                </button>

                {/* Phone Sheet PDF Button */}
                <button
                  type="button"
                  onClick={handleDownloadPhoneSheet}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-lg transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Phone Sheet PDF
                </button>

                {/* Attendance Sheet PDF Button */}
                <button
                  type="button"
                  onClick={handleDownloadAttendanceSheet}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-700 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Attendance PDF
                </button>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh
                </button>
              </div>

              {selectedIds?.length > 0 && !allMatching && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 font-medium">
                    {selectedIds.length} selected
                  </span>
                  <button
                    type="button"
                    onClick={handleDeleteSelected}
                    disabled={isDeleting}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {isDeleting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                    Delete Selected
                  </button>
                </div>
              )}
            </div>

            <StudentFilterBar
              search={debouncedSearch}
              onSearchChange={setDebouncedSearch}
              selectedSession={selectedSession}
              onSessionChange={setSelectedSession}
              selectedBatch={selectedBatch}
              onBatchSelect={handleBatchSelect}
              onClearBatch={handleClearBatch}
              batches={filteredBatches}
              batchQuery={batchQuery}
              onBatchQueryChange={setBatchQuery}
              isBatchDropdownOpen={isBatchDropdownOpen}
              onBatchDropdownToggle={setIsBatchDropdownOpen}
              sessions={sessionCards?.map((c) => c.id)}
              selectedStatus={selectedStatus}
              onStatusChange={handleStatusChange}
              selectedDepartment={selectedDepartment}
              onDepartmentChange={handleDepartmentChange}
              hasActiveFilters={hasActiveFilters}
              onClearAll={handleClearAll}
            />
          </div>

          <div className="p-5">
            {targetIds.length > 0 && (
              <div className="mb-4 flex flex-col gap-3 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-700">
                  <span className="font-medium">
                    {allMatching
                      ? `All ${allMatching.total.toLocaleString()} matching students are selected.`
                      : `${selectedIds.length.toLocaleString()} selected${
                          isWholePageSelected ? " on this page" : ""
                        }.`}
                  </span>
                  {canSelectAllMatching && (
                    <button
                      type="button"
                      onClick={() => void handleSelectAllMatching()}
                      disabled={isFetchingMatching}
                      className="font-semibold text-blue-700 hover:underline disabled:opacity-50"
                    >
                      {isFetchingMatching
                        ? "Selecting…"
                        : `Select all ${totalItems.toLocaleString()} matching students`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleClearSelection}
                    className="text-slate-500 hover:text-slate-800 hover:underline"
                  >
                    Clear selection
                  </button>
                </div>

                {isAdmin && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBulkAccessMode("give")}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      Give course access
                    </button>
                    <button
                      type="button"
                      onClick={() => setBulkAccessMode("remove")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      Remove course access
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsStatusDialogOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      <UserCog className="h-3.5 w-3.5" />
                      Change status
                    </button>
                  </div>
                )}
              </div>
            )}

            <StudentTable
              students={students}
              isLoading={isLoading}
              isFetching={isFetching}
              error={error}
              selectedIds={selectedIds}
              onSelectId={handleSelectId}
              onSelectAll={handleSelectAll}
              // onDelete={handleDeleteOne}
              {...(isAdmin ? { onCourseAccess: setAccessStudent } : {})}
              isDeleting={isDeleting}
              currentPage={currentPage}
              totalPages={totalPages}
              setCurrentPage={setCurrentPage}
              meta={meta || { totalItems: 0 }}
              limit={limit}
              onLimitChange={handleLimitChange}
            />
          </div>
        </motion.section>
      </div>

      <StudentCourseAccessDialog
        student={accessStudent}
        onClose={() => setAccessStudent(null)}
      />
      <BulkCourseAccessDialog
        mode={bulkAccessMode}
        studentIds={targetIds}
        onClose={() => setBulkAccessMode(null)}
      />
      <BulkStatusDialog
        open={isStatusDialogOpen}
        studentIds={targetIds}
        onClose={() => setIsStatusDialogOpen(false)}
        onChanged={() => void refetch()}
      />

      {/* Excel Column Selection Modal */}
      <AnimatePresence>
        {isExcelModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Export Students To Excel
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Isolate columns fields layout or trigger comprehensive
                    configuration build out
                  </p>
                </div>
                <button
                  onClick={() => setIsExcelModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-200/60 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Select All Bar */}
              <div className="px-6 py-3 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={
                      selectedColumnKeys?.length === EXPORT_COLUMNS?.length
                    }
                    onChange={handleToggleAllColumns}
                    className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-slate-800">
                    Select All Columns
                  </span>
                </label>
                <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full border border-indigo-100">
                  {selectedColumnKeys.length} / {EXPORT_COLUMNS.length}
                </span>
              </div>

              {/* Scrollable Checkbox Grid */}
              <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
                {EXPORT_COLUMNS?.map((col) => {
                  const isChecked = selectedColumnKeys.includes(col.key);
                  return (
                    <label
                      key={col.key}
                      onClick={() => handleToggleColumn(col.key)}
                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer select-none ${
                        isChecked
                          ? "border-indigo-200 bg-indigo-50/30 text-indigo-950 font-medium"
                          : "border-slate-200 hover:border-slate-300 bg-white text-slate-700"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      />
                      <span className="text-xs">{col.label}</span>
                    </label>
                  );
                })}
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsExcelModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Data Structure
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default AllStudents;
