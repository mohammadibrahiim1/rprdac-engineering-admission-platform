import { useState } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { Button } from "@/components/ui/button";
import { useListStreamAlertsQuery } from "../../services/streamAlertsApi";
import { errorMessage } from "../../utils/format";

const PAGE_SIZE = 25;

export default function DownloadAlertsTab() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isFetching, error, refetch } =
    useListStreamAlertsQuery(
      { page, limit: PAGE_SIZE },
      { refetchOnMountOrArgChange: true },
    );
  const alerts = data?.data ?? [];
  const totalPages = data?.meta.totalPages ?? 1;
  const now = Date.now();

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-col gap-2 border-b border-slate-100 bg-slate-50/60 p-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-600">
          Students whose video loaded much faster than it plays, as download
          tools do. Their videos stop for 30 minutes.
        </p>
        <Button
          size="xs"
          variant="outline"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          Refresh
        </Button>
      </div>

      {error ? (
        <p className="p-4 text-sm text-rose-600">
          {errorMessage(error, "Couldn't load download alerts.")}
        </p>
      ) : isLoading ? (
        <p className="p-8 text-center text-sm text-slate-500">Loading…</p>
      ) : alerts.length === 0 ? (
        <p className="p-8 text-center text-sm text-slate-500">
          No download attempts so far.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-2">When</th>
                <th className="px-4 py-2">Student</th>
                <th className="px-4 py-2">Video</th>
                <th className="px-4 py-2">Videos stopped</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {alerts.map((alert) => {
                const until = new Date(alert.blockedUntil);
                const active = until.getTime() > now;
                return (
                  <tr key={alert._id}>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-700">
                      {format(new Date(alert.createdAt), "d MMM yyyy, h:mm a")}
                    </td>
                    <td className="px-4 py-2.5">
                      {alert.student ? (
                        <>
                          <div className="font-medium text-slate-900">
                            {alert.student.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {alert.student.studentId ?? "No student ID"}
                          </div>
                        </>
                      ) : (
                        <span className="text-slate-400">Deleted student</span>
                      )}
                    </td>
                    <td className="max-w-0 px-4 py-2.5">
                      <div className="truncate text-slate-700">
                        {alert.video?.title ?? "Unknown video"}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs">
                      {active ? (
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
                          {formatDistanceToNow(until)} left
                        </span>
                      ) : (
                        <span className="text-slate-500">Ended</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
          <span>
            Page {page} of {totalPages} · {data?.meta.total} alerts
            {isFetching && " · refreshing…"}
          </span>
          <div className="flex gap-1">
            <Button
              size="xs"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              size="xs"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
