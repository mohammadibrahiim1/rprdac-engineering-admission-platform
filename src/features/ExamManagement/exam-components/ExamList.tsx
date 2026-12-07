import { useMemo } from "react";
import { Edit3, Trash2 } from "lucide-react";
import { motion } from "framer-motion";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { ExamBatch, ExamRecord } from "../types/Exam.types";

const getExamId = (exam: ExamRecord) => exam._id || exam.id;

type ExamListProps = {
  exams: ExamRecord[];
  totalCount: number;
  batches: ExamBatch[];
  activeId?: string;
  selectedIds: string[];
  isDeleting?: boolean;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: (idsOnPage: string[]) => void;
  onDeleteSelected: () => void;
  onEdit: (exam: ExamRecord) => void;
  onOpen: (mode: "marks" | "results", exam: ExamRecord) => void;
  onToggleStatus: (exam: ExamRecord) => void;
  getBatchNames: (ids: string[] | undefined) => string;
};

export function ExamList({
  exams,
  totalCount,
  activeId,
  selectedIds,
  isDeleting = false,
  onToggleSelect,
  onToggleSelectAll,
  onDeleteSelected,
  onEdit,
  onOpen,
  onToggleStatus,
  getBatchNames,
}: ExamListProps) {
  const visibleIds = useMemo(
    () => exams.map((exam) => getExamId(exam)).filter(Boolean) as string[],
    [exams],
  );

  const selectedVisibleCount = visibleIds.filter((id) =>
    selectedIds.includes(id),
  ).length;

  const allVisibleSelected =
    visibleIds.length > 0 && selectedVisibleCount === visibleIds.length;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <h2 className="text-lg">Register</h2>
          {selectedIds.length > 0 && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={onDeleteSelected}
            >
              <Trash2 className="size-4" />
              {isDeleting ? "Deleting..." : `Delete (${selectedIds.length})`}
            </Button>
          )}
        </div>
        <p className="text-sm text-muted-foreground tabular-nums">
          Showing {exams.length} of {totalCount}
        </p>
      </div>

      <div className="overflow-x-auto">
        <Table className="w-full min-w-184 border-collapse text-left">
          <TableHeader className="border-b border-border bg-muted text-xs tracking-wider text-muted-foreground uppercase">
            <TableRow>
              <TableHead className="w-10 px-4 py-3 pr-0 sm:px-6 sm:pr-0">
                <Checkbox
                  aria-label="Select all exams"
                  checked={allVisibleSelected}
                  onCheckedChange={() => onToggleSelectAll(visibleIds)}
                />
              </TableHead>
              <TableHead className="w-[38%] px-4 py-3 font-semibold sm:px-6">
                Exam details
              </TableHead>
              <TableHead className="px-4 py-3 font-semibold sm:px-6">
                Batch
              </TableHead>
              <TableHead className="px-4 py-3 font-semibold sm:px-6">
                Status
              </TableHead>
              <TableHead className="w-46 px-4 py-3 font-semibold sm:px-6">
                Action
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody className="divide-y divide-border text-sm text-foreground">
            {exams.length > 0 ? (
              exams.map((exam, index) => {
                const rowId = getExamId(exam);
                const isSelected = selectedIds.includes(rowId);
                const isPublished = exam.status === "published";

                return (
                  <motion.tr
                    key={rowId}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.03, duration: 0.2 }}
                    data-state={isSelected ? "selected" : undefined}
                    className={cn(
                      "transition-colors hover:bg-muted/70",
                      isSelected && "bg-muted/50",
                      activeId === rowId && "bg-accent",
                    )}
                  >
                    <TableCell className="px-4 py-4 pr-0 align-top sm:px-6 sm:pr-0">
                      <Checkbox
                        aria-label={`Select ${exam.title || "exam"}`}
                        checked={isSelected}
                        onCheckedChange={() => onToggleSelect(rowId)}
                      />
                    </TableCell>

                    <TableCell className="px-4 py-4 align-top sm:px-6">
                      <div className="space-y-1">
                        <strong className="block font-semibold text-foreground">
                          {exam.title || "Untitled Exam"}
                        </strong>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                          <span>{exam.subject || "N/A"}</span>
                          <span aria-hidden="true">·</span>
                          <span>{exam.date}</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{exam.examType}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {exam.fullMarks ?? 0} marks
                          </span>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="px-4 py-4 align-top sm:px-6">
                      <span className="text-sm font-medium text-foreground">
                        {getBatchNames(exam.batchIds)}
                      </span>
                    </TableCell>

                    <TableCell className="px-4 py-4 align-top sm:px-6">
                      <Badge variant={isPublished ? "default" : "secondary"}>
                        {exam.status?.toUpperCase()}
                      </Badge>
                    </TableCell>

                    <TableCell className="px-4 py-4 align-top sm:px-6">
                      <div className="grid w-full min-w-38 grid-cols-2 gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-auto min-h-11 w-full px-2 py-2 text-xs whitespace-normal"
                          onClick={() => onOpen("marks", exam)}
                        >
                          Marks
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-auto min-h-11 w-full px-2 py-2 text-xs whitespace-normal"
                          onClick={() => onOpen("results", exam)}
                        >
                          Result
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={isPublished ? "destructive" : "default"}
                          className="h-auto min-h-11 w-full px-2 py-2 text-xs whitespace-normal"
                          onClick={() => onToggleStatus(exam)}
                        >
                          {isPublished ? "Unpublish" : "Publish"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="h-auto min-h-11 w-full px-2 py-2 text-xs whitespace-normal"
                          disabled={isPublished}
                          title={
                            isPublished
                              ? "Unpublish this exam before editing"
                              : "Edit this exam"
                          }
                          onClick={() => onEdit(exam)}
                        >
                          <Edit3 className="size-3.5" />
                          Edit
                        </Button>
                      </div>
                    </TableCell>
                  </motion.tr>
                );
              })
            ) : (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="px-6 py-16 text-center text-muted-foreground"
                >
                  No exams found for this filter.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
