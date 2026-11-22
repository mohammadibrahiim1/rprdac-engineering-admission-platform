import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { useSelector } from "react-redux";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { useReactToPrint } from "react-to-print";

import { useGetInstitutesQuery } from "../../../../redux/features/institute/instituteApi";
import { useGetDepartmentsQuery } from "../../../../redux/features/subject/subjectApi";
import {
  useCreateSingleAdmitCardMutation,
  useDeleteSingleAdmitCardMutation,
  useGetSingleAdmitCardQuery,
  useUpdateSingleAdmitGreenCardMutation,
} from "../../../../redux/features/examCenter/examcenterApi";

const SERVER = import.meta.env.VITE_SERVER_BASE_URL;

// Image processing helper (optional: can stay here or be imported)
const processImage = async (imageSrc) => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = imageSrc;
    img.onload = async () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      canvas.width = img.width;
      canvas.height = img.height;

      // Simple background removal (use @mediapipe/selfie_segmentation)
      const { SelfieSegmentation } =
        await import("@mediapipe/selfie_segmentation");
      const segmentation = new SelfieSegmentation({
        locateFile: (file) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`,
      });
      segmentation.setOptions({ modelSelection: 1 });

      segmentation.onResults((results) => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.globalCompositeOperation = "destination-atop";
        ctx.drawImage(
          results.segmentationMask,
          0,
          0,
          canvas.width,
          canvas.height,
        );
        ctx.globalCompositeOperation = "source-atop";
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.9);
      });
      segmentation.send({ image: img });
    };
  });
};

export const useGreenCardExplorer = () => {
  // ----- AUTH -----
  const { user } = useSelector((state) => state.auth);

  // ----- QUERIES (dropdown data) -----
  const { data: institutesData } = useGetInstitutesQuery({
    page: 1,
    limit: 100,
  });
  const { data: departmentsData } = useGetDepartmentsQuery();

  // ----- LOCAL STATE -----
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(10);
  const [academicYear, setAcademicYear] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [range, setRange] = useState({ startId: "", endId: "" });
  const [notification, setNotification] = useState({
    show: false,
    type: "",
    message: "",
  });
  const [formData, setFormData] = useState({});
  const [, setPhoto] = useState(null);
  const [, setUseCamera] = useState(false);
  const [, setCurrentPhotoUrl] = useState("");

  // Edit modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCard, setSelectedCard] = useState(null);

  // ----- MUTATIONS -----
  const [createAdmitCard, { isLoading: isCreating }] =
    useCreateSingleAdmitCardMutation();
  const [deleteSingleAdmitCard, { isLoading: isDeleting }] =
    useDeleteSingleAdmitCardMutation();
  const [updateSingleAdmitGreenCard, { isLoading: isUpdating }] =
    useUpdateSingleAdmitGreenCardMutation();

  // ----- TABLE DATA QUERY -----
  const queryParams = useMemo(
    () => ({
      academicYear,
      search,
      page,
      limit,
      startId: range.startId,
      endId: range.endId,
    }),
    [academicYear, search, page, limit, range.startId, range.endId],
  );

  const {
    data: response,
    isLoading,
    isFetching,
    refetch,
  } = useGetSingleAdmitCardQuery(queryParams, {
    refetchOnMountOrArgChange: true,
  });

  // ----- DERIVED DATA -----
  const tableData = useMemo(() => response?.admitCards ?? [], [response]);
  const summary = useMemo(() => response?.summary ?? [], [response]);
  const pagination = useMemo(
    () => ({
      total: response?.meta?.totalDocuments || 0,
      currentPage: response?.meta?.currentPage || 1,
      totalPages: response?.meta?.totalPages || 1,
      hasNextPage: response?.meta?.hasNextPage || false,
      hasPrevPage: response?.meta?.hasPrevPage || false,
    }),
    [response],
  );

  // Session options for dropdown
  const currentYear = new Date().getFullYear();
  const sessionOptions = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => {
        const year = currentYear - 2 + i;
        return `${year}-${year + 1}`;
      }),
    [currentYear],
  );

  // ----- NOTIFICATION HELPERS -----
  const showNotification = useCallback((type, message) => {
    setNotification({ show: true, type, message });
  }, []);

  const closeNotification = useCallback(() => {
    setNotification({ show: false, type: "", message: "" });
  }, []);

  // ----- HANDLERS -----
  useEffect(() => {
    if (selectedCard) {
      setFormData(selectedCard);
      if (selectedCard.studentPhoto) {
        setCurrentPhotoUrl(`${SERVER}${selectedCard.studentPhoto}`);
      }
    }
  }, [selectedCard]);

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };
  const handleSearchChange = useCallback((e) => {
    setSearch(e.target.value);
    setPage(1);
  }, []);

  const handleRangeChange = useCallback((e) => {
    const { name, value } = e.target;
    setRange((prev) => ({ ...prev, [name]: value }));
    setPage(1);
  }, []);

  const handleSetSession = useCallback((session) => {
    setAcademicYear(session);
    setPage(1);
  }, []);

  const handleReset = useCallback(() => {
    setSearch("");
    setAcademicYear("");
    setRange({ startId: "", endId: "" });
    setLimit(10);
    setPage(1);
    setSelectedIds([]);
  }, []);

  const toggleSelect = useCallback((id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }, []);

  const toggleSelectAll = useCallback(() => {
    if (!tableData.length) return;
    setSelectedIds((prev) =>
      prev.length === tableData.length ? [] : tableData.map((d) => d._id),
    );
  }, [tableData]);

  const handleDeleteSelected = useCallback(async () => {
    if (!selectedIds.length) {
      showNotification("error", "Select at least one card");
      return;
    }
    if (!window.confirm(`Delete ${selectedIds.length} record(s)?`)) return;
    try {
      await deleteSingleAdmitCard({ ids: selectedIds }).unwrap();
      toast.success(`${selectedIds.length} card(s) deleted`);
      setSelectedIds([]);
      refetch();
    } catch (err) {
      toast.error(err?.data?.message || "Delete failed");
    }
  }, [selectedIds, deleteSingleAdmitCard, refetch, showNotification]);

  // Export to Excel

  const handleExport = () => {
    if (!Array.isArray(tableData) || tableData.length === 0) {
      toast.error("No data available to export");
      return;
    }

    try {
      // 1. Top Banner Information (Rows 1 to 5)
      const headerInfo = [
        ["RPR DUET Admission Care"],
        [
          "Our Campus: M.A. Samad Villa, In front of DUET Campus, Gazipur, Bangladesh",
        ],
        ["Phone: +880 1742-590128 | +880 1901-852989"],
        ["Email: rpr.group2013@gmail.com"],
        [], // Row 5 spacer
      ];

      // 2. Table Headers & Mapped Rows (starting at Row 6)
      const detailHeaders = [
        "#",
        "Student Name",
        "Student ID",
        "Phone",
        "Institute",
        "Department",
        "Exam Type",
        "AcademicYear",
        "Amount (BDT)",
        "Seller Name",
        "Created At",
      ];

      const detailRows = tableData.map((card, index) => {
        const createdAt = card?.createdAt
          ? new Date(card.createdAt).toLocaleDateString("en-BD", {
              timeZone: "Asia/Dhaka",
            })
          : "N/A";

        return [
          index + 1,
          card?.studentName || "N/A",
          card?.studentId || "N/A",
          card?.studentPhone || "N/A",
          card?.polytechnicName || "N/A",
          card?.department || "N/A",
          card?.examType || "N/A",
          card?.academicYear || "N/A",
          Number(card?.amount) || 0,
          card?.seller?.name || "N/A",
          createdAt === "Invalid Date" ? "N/A" : createdAt,
        ];
      });

      // 3. Build Main Worksheet from 2D Array
      const hasSummary = Array.isArray(summary) && summary.length > 0;
      const mainSheetName = hasSummary ? "Admit Cards" : "Data";

      const ws = XLSX.utils.aoa_to_sheet([
        ...headerInfo,
        detailHeaders,
        ...detailRows,
      ]);

      // Merge Top Banner Rows across all 11 table columns (A to K, indices 0 to 10)
      ws["!merges"] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 10 } }, // A1:K1
        { s: { r: 1, c: 0 }, e: { r: 1, c: 10 } }, // A2:K2
        { s: { r: 2, c: 0 }, e: { r: 2, c: 10 } }, // A3:K3
        { s: { r: 3, c: 0 }, e: { r: 3, c: 10 } }, // A4:K4
      ];

      // Configure Main Sheet Column Widths
      const mainColumnWidths = [
        6, // #
        22, // Student Name
        15, // Student ID
        15, // Phone
        25, // Institute
        15, // Department
        15, // Exam Type
        15, // AcademicYear
        15, // Amount (BDT)
        20, // Seller Name
        15, // Created At
      ];
      ws["!cols"] = mainColumnWidths.map((wch) => ({ wch }));

      // 4. Create Workbook & Append Main Sheet
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, ws, mainSheetName);

      // 5. Append Second Sheet ("Session Summary") if summary data exists
      if (hasSummary) {
        const summaryHeaders = [
          "#",
          "Session",
          "Total Cards",
          "Total Revenue (BDT)",
        ];

        const summaryRows = summary.map((s, index) => [
          index + 1,
          s?.session || "N/A",
          Number(s?.totalCards) || 0,
          Number(s?.totalRevenue) || 0,
        ]);

        const wsSummary = XLSX.utils.aoa_to_sheet([
          summaryHeaders,
          ...summaryRows,
        ]);

        const summaryColumnWidths = [
          6, // #
          15, // Session
          15, // Total Cards
          22, // Total Revenue (BDT)
        ];
        wsSummary["!cols"] = summaryColumnWidths.map((wch) => ({ wch }));

        XLSX.utils.book_append_sheet(workbook, wsSummary, "Session Summary");
      }

      // 6. Generate Filename (Bangladesh Date) & Trigger Download
      const safeDate = new Date().toLocaleDateString("en-CA", {
        timeZone: "Asia/Dhaka",
      });
      const fileName = `Green_Card_Report_${safeDate}.xlsx`;

      XLSX.writeFile(workbook, fileName);

      toast.success("Excel file downloaded successfully!");
    } catch (error) {
      console.error("Failed to export Excel file:", error);
      toast.error("Failed to export Excel file");
    }
  };

  // Print handling
  const printRef = useRef();
  const handlePrintGreenCard = useReactToPrint({
    content: () => printRef.current,
    documentTitle: "Green Cards",
  });

  // Edit modal
  const handleEditClick = useCallback((card) => {
    setSelectedCard(card);
    setIsModalOpen(true);
  }, []);

  const closeEditModal = useCallback(() => {
    setIsModalOpen(false);
    setSelectedCard(null);
  }, []);

  //green card update
  const handleUpdateCard = async (formDataToSend) => {
    if (!selectedCard?._id) return;

    try {
      const response = await updateSingleAdmitGreenCard({
        id: selectedCard._id,
        data: formDataToSend,
      }).unwrap();

      if (response.success) {
        toast.success("Updated Successfully!");
        refetch();
        closeEditModal();
        setPhoto(null);
      }
    } catch {
      toast.error("Green Card Update Failed!");
    }
  };

  const setPageSafe = useCallback((p) => setPage(Math.max(1, p)), []);

  return {
    // data
    tableData,
    summary,
    pagination,
    isLoading: isLoading || isFetching,
    academicYear,
    isUpdating,

    // dropdowns
    institutesData,
    departmentsData,
    sessionOptions,
    setUseCamera,

    // user
    user,

    // search & filters
    search,
    handleChange,
    formData,
    handleSearchChange,
    handleSetSession,
    handleReset,
    range,
    handleRangeChange,

    // pagination
    limit,
    setLimit,
    page,
    setPage: setPageSafe,

    // selection
    selectedIds,
    toggleSelect,
    toggleSelectAll,

    // actions
    handleDeleteSelected,
    isDeleting,
    handleExport,
    handlePrintGreenCard,
    printRef,

    // creation
    createAdmitCard,
    isCreating,
    refetch,
    processImage,
    setPhoto,

    // edit modal
    isModalOpen,
    closeEditModal,
    selectedCard,
    handleEditClick,
    handleUpdateCard,

    // notifications
    notification,
    showNotification,
    closeNotification,

    // utils
    SERVER,
  };
};
