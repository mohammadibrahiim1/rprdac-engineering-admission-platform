import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useChangeStudentsStatusMutation,
  type BulkStatus,
} from "../../services/accessApi";
import { errorMessage } from "../../utils/format";

interface Props {
  open: boolean;
  studentIds: string[];
  onClose: () => void;
  /** Called after a successful change, e.g. to reload the student list. */
  onChanged: () => void;
}

const OPTIONS: { value: BulkStatus; label: string; hint: string }[] = [
  { value: "active", label: "Active", hint: "Currently studying at RPR." },
  { value: "inactive", label: "Inactive", hint: "Paused for now." },
  { value: "dropped", label: "Dropped", hint: "Left RPR." },
  { value: "graduated", label: "Graduated", hint: "Finished the program." },
];

export default function BulkStatusDialog({
  open,
  studentIds,
  onClose,
  onChanged,
}: Props) {
  const [status, setStatus] = useState<BulkStatus | null>(null);
  const [changeStatus, { isLoading }] = useChangeStudentsStatusMutation();

  useEffect(() => {
    if (open) setStatus(null);
  }, [open]);

  const count = studentIds.length.toLocaleString();

  const submit = async () => {
    if (!status) return;
    try {
      const res = await changeStatus({ studentIds, status }).unwrap();
      const { changed, skipped } = res.data;
      toast.success(
        skipped
          ? `Changed ${changed}. Skipped ${skipped} (not admitted or already ${status}).`
          : `Changed ${changed}.`,
      );
      onChanged();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't change the status."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change status of {count} students</DialogTitle>
          <DialogDescription>
            Only admitted students change. Draft, pending and rejected
            applications are skipped. Each change is saved in the student's
            activity log.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2">
          {OPTIONS.map((option) => (
            <label
              key={option.value}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 ${
                status === option.value
                  ? "border-blue-300 bg-blue-50/50"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="bulk-status"
                className="mt-0.5 size-4"
                checked={status === option.value}
                onChange={() => setStatus(option.value)}
              />
              <span>
                <span className="block text-sm font-medium text-slate-800">
                  {option.label}
                </span>
                <span className="block text-xs text-slate-500">
                  {option.hint}
                </span>
              </span>
            </label>
          ))}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!status || isLoading} onClick={() => void submit()}>
            {isLoading
              ? "Saving…"
              : status
                ? `Set ${count} to ${status}`
                : "Pick a status"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
