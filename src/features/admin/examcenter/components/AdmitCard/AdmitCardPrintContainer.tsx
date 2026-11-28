import React, { useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import { AdmitCardData } from "./SingleAdmitCard";
import { AlertCircle, CheckCircle2, Loader2, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { useDeleteBulkAdmitCardsByDateMutation } from "@/features/admin/studentPanel/services/api/studentApi";
import SingleAdmitCard from "./SingleAdmitCard";

interface AdmitCardPrintContainerProps {
  admitCardsData?: AdmitCardData[];
}

interface StatusMessage {
  type: "success" | "error" | "";
  text: string;
}

const CARDS_PER_PAGE = 8;

const AdmitCardPrintContainer: React.FC<AdmitCardPrintContainerProps> = ({
  admitCardsData = [],
}) => {
  const [message, setMessage] = useState<StatusMessage>({ type: "", text: "" });
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);

  // Typed ref for react-to-print v3+
  const printRef = useRef<HTMLDivElement | null>(null);

  const handlePrintAdmitCard = useReactToPrint({
    contentRef: printRef,
    documentTitle: "Admit_Cards_RPR",
    onAfterPrint: () => {},
    onPrintError: (_errorLocation, error) => {
      toast.error("Print failed. Please try again.");
      console.error("Print error:", error);
    },
  });

  const [deleteBulkAdmitCardsByDate, { isLoading }] =
    useDeleteBulkAdmitCardsByDateMutation();

  const handleDelete = async (
    e: React.FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    e.preventDefault();
    if (loading || isLoading || !selectedDate) return;

    const confirmDelete = window.confirm(
      `Sorbonash! Apni ki nishchit? ${selectedDate} tarikh-er shob admit card permanently delete hoye jabe.`,
    );

    if (!confirmDelete) return;

    setMessage({ type: "", text: "" });

    try {
      setLoading(true);
      const response = await deleteBulkAdmitCardsByDate(selectedDate).unwrap();
      const successMsg =
        response?.message || "Admit cards deleted successfully.";
      setMessage({ type: "success", text: successMsg });
      toast.success(successMsg);
      setSelectedDate("");
    } catch (error: unknown) {
      const apiError = error as { data?: { message?: string } };
      const errorMsg = apiError?.data?.message || "Something went wrong!";
      setMessage({ type: "error", text: errorMsg });
      toast.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  // Chunk admit cards into pages of 8 cards (Legal portrait 2x4 grid)
  const chunkedCards: AdmitCardData[][] = [];
  if (admitCardsData.length > 0) {
    for (let i = 0; i < admitCardsData.length; i += CARDS_PER_PAGE) {
      chunkedCards.push(admitCardsData.slice(i, i + CARDS_PER_PAGE));
    }
  }

  const triggerPrint = (): void => {
    if (!admitCardsData.length || !printRef.current) {
      toast.error("There are no admit cards to print.");
      return;
    }
    handlePrintAdmitCard();
  };

  return (
    <div>
      {/* Top Action Bar UI */}
      <div className="flex flex-col gap-6 py-2 border-b md:flex-row md:items-end md:justify-between border-slate-500">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          {/* Bulk Delete Section */}
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative flex items-center gap-3 p-2"
          >
            <form onSubmit={handleDelete} className="flex items-center gap-2">
              <div className="relative group">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="h-10 px-3 py-2 text-xs font-bold transition-all bg-transparent border outline-none cursor-pointer border-slate-200 rounded focus:ring-2 focus:ring-red-500/20 focus:border-red-500 w-36 group-hover:border-slate-300"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isLoading || loading || !selectedDate}
                className="h-10 px-4 text-[11px] font-bold tracking-widest uppercase transition-all bg-slate-900 text-white rounded hover:bg-red-600 disabled:opacity-20 flex items-center gap-2 shadow-sm active:scale-95"
              >
                {isLoading || loading ? (
                  <Loader2 className="animate-spin" size={14} />
                ) : (
                  <>
                    <Trash2 size={14} />
                    <span className="hidden lg:inline">Wipe Date</span>
                  </>
                )}
              </button>
            </form>

            <AnimatePresence>
              {message.text && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className={`absolute -bottom-10 right-0 px-3 py-1.5 rounded-lg border text-[10px] font-bold flex items-center gap-2 shadow-sm whitespace-nowrap ${
                    message.type === "success"
                      ? "bg-green-50 text-green-700 border-green-100"
                      : "bg-red-50 text-red-700 border-red-100"
                  }`}
                >
                  {message.type === "success" ? (
                    <CheckCircle2 size={12} />
                  ) : (
                    <AlertCircle size={12} />
                  )}
                  {message.text}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Download / Print Action Trigger */}
          <button
            type="button"
            onClick={triggerPrint}
            disabled={!admitCardsData.length}
            className="flex items-center justify-center gap-2 px-8 text-xs font-bold tracking-widest text-white uppercase transition-all bg-cyan-600 shadow-lg h-14 md:h-11 rounded hover:bg-cyan-700 disabled:opacity-40 shadow-indigo-100 active:scale-95"
          >
            Download Cards
          </button>
        </div>
      </div>

      {/* Off-screen Printable Area (Avoid display: none so layout stays measured during print) */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-[-9999px] pointer-events-none"
      >
        <div ref={printRef} id="print-area">
          <style>
            {`
              @media print {
                body {
                  margin: 0 !important;
                  padding: 0 !important;
                }

                #print-area {
                  position: static !important;
                  left: auto !important;
                  top: auto !important;
                  width: 100% !important;
                  display: block !important;
                }

                .print-page {
                  display: grid !important;
                  grid-template-columns: repeat(2, 1fr) !important;
                  grid-template-rows: repeat(4, 1fr) !important;
                  gap: 12px !important;
                  height: calc(355.6mm - 16mm) !important;
                  width: 100% !important;
                  box-sizing: border-box !important;
                  page-break-after: always !important;
                  break-after: page !important;
                }

                .print-page:last-child {
                  page-break-after: auto !important;
                  break-after: auto !important;
                }

                .admit-card-wrapper {
                  width: 100% !important;
                  height: 100% !important;
                  page-break-inside: avoid !important;
                  break-inside: avoid !important;
                  overflow: hidden !important;
                  display: flex !important;
                  justify-content: center !important;
                  align-items: center !important;
                  box-sizing: border-box !important;
                }

                @page {
                  size: legal portrait;
                  margin: 8mm 6mm !important;
                }
              }
            `}
          </style>

          {chunkedCards.map((pageCards, pageIndex) => (
            <div key={pageIndex} className="print-page">
              {pageCards.map((card, cardIndex) => (
                <div
                  key={card._id ?? `page-${pageIndex}-card-${cardIndex}`}
                  className="admit-card-wrapper"
                >
                  <SingleAdmitCard data={card} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AdmitCardPrintContainer;
