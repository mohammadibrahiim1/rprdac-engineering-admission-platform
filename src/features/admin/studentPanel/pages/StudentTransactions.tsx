import React, { useState, useCallback } from "react";
import { useSelector } from "react-redux";
import {
  FileSpreadsheet,
  RefreshCw,
  AlertCircle,
  ReceiptText,
} from "lucide-react";
import * as XLSX from "xlsx";

import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import TransactionFilters, {
  TransactionFilterValues,
} from "../components/StudentTransaction/TransactionFilters";
import TransactionTable, {
  Transaction,
} from "../components/StudentTransaction/TransactionTable";
import { useGetTransactionsQuery } from "../services/api/studentApi";
import { toast } from "sonner";
import { DataPagination } from "@/components/common/DataPagination";

interface AuthUser {
  userType?: string;
  [key: string]: unknown;
}

interface RootState {
  auth: {
    user?: AuthUser | null;
  };
}

export interface TransactionStatistics {
  totalTransactions?: number;
  totalInAmount?: number;
  totalOutAmount?: number;
  netAmount?: number;
  totalAdmissionFeeCollected?: number;
  totalMessServiceChargeCollected?: number;
}

export interface PaginationMeta {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  limit: number | "all";
}

interface TransactionsApiResponse {
  data?: {
    transactions?: Transaction[];
    pagination?: Partial<PaginationMeta>;
    statistics?: TransactionStatistics;
  };
}

interface RtkQueryError {
  data?: {
    message?: string;
  };
  message?: string;
}

export interface TransactionQueryParams extends TransactionFilterValues {
  page: number;
  limit: number | "all";
  search: string;
  startDate: string;
  endDate: string;
  userId: string;
  transactionType: string;
  moneyDirection: string;
}

const StudentTransactions: React.FC = () => {
  const { user } = useSelector((state: RootState) => state.auth);

  const isAdmin = [
    "admin",
    "teacher",
    "staff",
    "nursing",
    "super_admin",
  ].includes(String(user?.userType || "").toLowerCase());

  const [filters, setFilters] = useState<TransactionQueryParams>({
    page: 1,
    limit: 20,
    search: "",
    startDate: "",
    endDate: "",
    userId: "",
    transactionType: "",
    moneyDirection: "",
  });

  const queryArgs = {
    ...filters,
    limit: filters?.limit === "all" ? "all" : Number(filters?.limit),
  };

  const { data, isLoading, isFetching, isError, error, refetch } =
    useGetTransactionsQuery(queryArgs as any);

  const typedData = data as TransactionsApiResponse | undefined;
  const typedError = error as RtkQueryError | undefined;

  const transactions: Transaction[] = typedData?.data?.transactions || [];
  const rawPagination = typedData?.data?.pagination;
  const statistics: TransactionStatistics = typedData?.data?.statistics || {};

  const pagination: PaginationMeta = {
    currentPage: rawPagination?.currentPage ?? filters.page,
    totalPages: rawPagination?.totalPages ?? 1,
    totalItems: rawPagination?.totalItems ?? 0,
    limit: rawPagination?.limit ?? filters.limit,
  };

  const handleFilterChange = useCallback(
    (newFilters: TransactionFilterValues) => {
      setFilters((prev) => ({
        ...prev,
        ...newFilters,
        page: 1,
      }));
    },
    [],
  );

  const handlePageChange = useCallback((page: number) => {
    setFilters((prev) => ({ ...prev, page }));
  }, []);

  // DataPagination থেকে limit হিসেবে string আসবে (যেমন: "10" বা "all")
  const handleLimitChange = useCallback((limitValue: string | number) => {
    const parsedLimit: number | "all" =
      limitValue === "all" ? "all" : Number(limitValue) || 20;
    setFilters((prev) => ({
      ...prev,
      limit: parsedLimit,
      page: 1, // Reset to page 1 on limit change
    }));
  }, []);

  const handleExportToExcel = (): void => {
    if (!transactions || transactions.length === 0) {
      toast.error("No transactions available to export!");
      return;
    }

    try {
      // 1. Format Transactions Sheet Data
      const formattedData = transactions.map((txn, index) => {
        const formattedDate = txn.transactionDate
          ? new Date(txn.transactionDate).toLocaleString("en-BD", {
              timeZone: "Asia/Dhaka",
            })
          : "N/A";

        return {
          "SL No": index + 1,
          "Transaction No": txn.transactionNo || "N/A",
          "Invoice No": txn.invoiceNo || "N/A",
          "Student Name": txn.student?.name || "N/A",
          "Student ID": txn.studentId || txn.student?.studentId || "N/A",
          Direction: txn.moneyDirection || "IN",
          "Total Amount (৳)": Number(txn.transactionAmount) || 0,
          "Admission Fee Paid (৳)":
            Number(txn.admissionFeePaidThisTransaction) || 0,
          "Mess Charge Paid (৳)":
            Number(txn.messServiceChargePaidThisTransaction) || 0,
          "Return Amount (৳)": Number(txn.studentReturnAmount) || 0,
          "Payment Method": txn.paymentMethod || "N/A",
          "Performed By": txn.performedBy?.name || "N/A",
          "Performed By ID": txn.performedBy?.userId || "N/A",
          "Date & Time":
            formattedDate === "Invalid Date" ? "N/A" : formattedDate,
        };
      });

      // 2. Format Summary Statistics Sheet Data (with optional chaining guard)
      const statsData = [
        {
          Metric: "Total Transactions",
          Value: Number(statistics?.totalTransactions) || 0,
        },
        {
          Metric: "Total Cash IN (৳)",
          Value: Number(statistics?.totalInAmount) || 0,
        },
        {
          Metric: "Total Cash OUT (৳)",
          Value: Number(statistics?.totalOutAmount) || 0,
        },
        {
          Metric: "Net Amount (৳)",
          Value: Number(statistics?.netAmount) || 0,
        },
        {
          Metric: "Total Admission Collected (৳)",
          Value: Number(statistics?.totalAdmissionFeeCollected) || 0,
        },
        {
          Metric: "Total Mess Charge Collected (৳)",
          Value: Number(statistics?.totalMessServiceChargeCollected) || 0,
        },
      ];

      // 3. Create Workbook & Transactions Worksheet
      const workbook = XLSX.utils.book_new();
      const transactionsWorksheet = XLSX.utils.json_to_sheet(formattedData);
      const txnWidths = [8, 18, 15, 25, 15, 12, 18, 22, 22, 18, 16, 20, 15, 22];
      transactionsWorksheet["!cols"] = txnWidths.map((wch) => ({ wch }));
      XLSX.utils.book_append_sheet(
        workbook,
        transactionsWorksheet,
        "Transactions",
      );

      // 4. Create Summary Statistics Worksheet
      const statsWorksheet = XLSX.utils.json_to_sheet(statsData);
      const statsWidths = [35, 20];
      statsWorksheet["!cols"] = statsWidths.map((wch) => ({ wch }));
      XLSX.utils.book_append_sheet(
        workbook,
        statsWorksheet,
        "Summary Statistics",
      );

      // 5. Trigger Browser Download
      const fileName = `Transaction_Report_${new Date().toISOString().slice(0, 10)}.xlsx`;
      XLSX.writeFile(workbook, fileName);

      toast.success("Transaction report exported successfully!");
    } catch (error) {
      console.error("Excel export error:", error);
      toast.error("Failed to export transaction report. Please try again.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/50 p-4 md:p-8 space-y-6">
      <div className="bg-white/90 backdrop-blur-xl border border-slate-200/80 rounded-2xl p-6 shadow-xl shadow-slate-100/60 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <span className="p-2.5 bg-gradient-to-tr from-indigo-50 to-violet-100 text-indigo-600 rounded-xl shadow-xs border border-indigo-100">
              <ReceiptText className="w-6 h-6" />
            </span>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Payment Transaction Registry
            </h1>
          </div>
          <p className="text-xs md:text-sm text-slate-500 font-medium pl-1">
            {isAdmin
              ? "Real-time corporate transaction oversight & financial logging desk"
              : "Your personal collection records and transaction history"}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            type="button"
            onClick={handleExportToExcel}
            disabled={isLoading || !transactions.length}
            className="flex-1 sm:flex-initial bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl px-5 py-2.5 h-auto shadow-md shadow-emerald-100 transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 mr-2" />
            Export Excel
          </Button>

          <Button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex-1 sm:flex-initial bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-wider rounded-xl px-5 py-2.5 h-auto shadow-md shadow-slate-200 transition-all cursor-pointer"
          >
            <RefreshCw
              className={`w-4 h-4 mr-2 ${isFetching ? "animate-spin" : ""}`}
            />
            {isFetching ? "Syncing..." : "Sync"}
          </Button>
        </div>
      </div>

      <TransactionFilters
        filters={filters}
        onFilterChange={handleFilterChange}
        isAdmin={isAdmin}
        isFetching={isFetching}
      />

      {isError && (
        <Alert
          variant="destructive"
          className="bg-rose-50/90 border-rose-200 text-rose-800 rounded-2xl shadow-sm"
        >
          <AlertCircle className="h-5 w-5 text-rose-600" />
          <AlertDescription className="font-semibold text-sm ml-1">
            {typedError?.data?.message ||
              typedError?.message ||
              "Failed to sync transaction ledger."}
          </AlertDescription>
        </Alert>
      )}

      <TransactionTable
        transactions={transactions}
        isLoading={isLoading}
        isFetching={isFetching}
        pagination={pagination}
      />

      {pagination.totalItems > 0 && (
        <DataPagination
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          totalItems={pagination.totalItems}
          limit={pagination.limit}
          onPageChange={handlePageChange}
          onLimitChange={handleLimitChange}
          isFetching={isFetching}
        />
      )}
    </div>
  );
};

export default StudentTransactions;
