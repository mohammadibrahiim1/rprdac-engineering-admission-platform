import { toast } from "sonner";
import * as XLSX from "xlsx";
import { IUser } from "../types/User.types";

export const exportUsersToExcel = (
  users: IUser[],
  limit: number | "all",
  page: number,
): void => {
  if (!users || users.length === 0) {
    toast.error("No data available to export!");
    return;
  }

  try {
    const safePage = Math.max(1, Number(page) || 1);
    const numericLimit = Number(limit);

    const exportData = users.map((user, index) => {
      const serialNo =
        limit === "all" || Number.isNaN(numericLimit)
          ? index + 1
          : index + 1 + (safePage - 1) * numericLimit;

      const joinedDate = user.createdAt
        ? new Date(user.createdAt).toLocaleDateString()
        : "N/A";

      return {
        "SL No": serialNo,
        "User Name": user.userName || "N/A",
        Email: user.email || "N/A",
        Phone: user.phone || "N/A",
        Role: user.role || user.userType || "N/A",
        Department: user.department || "N/A",
        Status: user.status || "N/A",
        "2FA Status": user.twoFactorAuth || "N/A",
        "Joined Date": joinedDate === "Invalid Date" ? "N/A" : joinedDate,
      };
    });

    // Convert JSON array to worksheet
    const worksheet = XLSX.utils.json_to_sheet(exportData);

    // Apply custom column widths
    const columnWidths = [8, 22, 25, 15, 20, 20, 12, 20, 15];
    worksheet["!cols"] = columnWidths.map((wch) => ({ wch }));

    // Create workbook and append worksheet
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "User Directory");

    // Generate filename and trigger browser download
    const safeDate = new Date().toISOString().slice(0, 10);
    const fileName = `User_Directory_${safeDate}.xlsx`;

    XLSX.writeFile(workbook, fileName);

    toast.success("Excel spreadsheet downloaded!");
  } catch (error) {
    console.error("Failed to export users to Excel:", error);
    toast.error("Failed to export Excel spreadsheet.");
  }
};
