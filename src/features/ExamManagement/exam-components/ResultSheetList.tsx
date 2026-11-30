import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  Search,
  Award,
  BookOpen,
  ChevronDown,
  GraduationCap,
  ArrowDownToLine,
  Settings2,
  CircleHelp,
  Sparkles,
  ArrowRight,
  MoreHorizontal,
  Menu,
  Bell,
  Users,
  ArrowDown,
  BarChart3,
  CalendarDays,
  Check,
  SlidersHorizontal,
  X,
  ArrowLeft,
  Activity,
  UserCheck,
  Phone,
} from "lucide-react";
import { useResultSheetList } from "../hooks/useResultSheetList";

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function ResultSheetList() {
  const {
    studentId,
    studentStartId,
    studentEndId,
    session,
    sessionOptions,
    selectedBatchTitle,
    selectedExamId,
    isFiltered,
    handleFilterChange,
    resetFilters,
    batches,
    exams,
    results,
    meta,
    paginationRange,
    isLoading,
    isFetching,
    isExporting,
    avg,
    topPerformersCount,
    latestAssessment,
    page,
    setPage,
    pageSize,
    setPageSize,
    mobileNav,
    setMobileNav,
    refreshing,
    setActiveNav,
    refresh,
    handleExportExcel,
  } = useResultSheetList();

  console.log("results", results);

  return (
    <div className="min-h-screen flex bg-[#f7f7f5] text-[#171918] antialiased">
      <AnimatePresence>
        {mobileNav && (
          <motion.button
            type="button"
            aria-label="Close navigation"
            className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileNav(false)}
          />
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 flex flex-col">
        <div className="w-full mx-auto px-4 sm:px-5 py-6 flex-1 flex flex-col justify-between">
          <div className="space-y-6">
            {/* Page Heading */}
            <motion.div
              className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
            >
              <div>
                <div className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.12em] text-[#787d7a] uppercase">
                  <span className="inline-block w-4 h-[1.5px] bg-[#9ca39f]" />
                  ACADEMIC OVERVIEW
                </div>
                <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#171918] mt-1">
                  Examination results
                </h1>
                <p className="text-xs sm:text-[13px] text-[#787d7a] mt-0.5">
                  Track student performance and celebrate every milestone.
                </p>
              </div>

              <div className="flex items-center gap-2.5 self-start sm:self-auto">
                <Button
                  variant="outline"
                  onClick={handleExportExcel}
                  disabled={results.length === 0 || isExporting}
                  className="h-9 px-3.5 rounded-lg bg-white border-[#e2e2de] text-[#171918] hover:bg-[#f4f4f1] text-xs font-medium gap-2 shadow-none"
                >
                  <ArrowDownToLine size={14} />
                  <span>{isExporting ? "Exporting..." : "Export report"}</span>
                </Button>
                <Button
                  onClick={refresh}
                  className="h-9 px-4 rounded-lg bg-[#1e4d3b] hover:bg-[#173d2f] text-white text-xs font-medium gap-2 shadow-none"
                >
                  <Activity
                    size={14}
                    className={refreshing || isFetching ? "animate-spin" : ""}
                  />
                  <span>Refresh data</span>
                </Button>
              </div>
            </motion.div>

            {/* 4 Summary Stat Cards */}
            <motion.section
              aria-label="Result summary"
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.08 }}
            >
              <article className="bg-white rounded-2xl border border-[#ecece8] p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#6b706d]">
                    Students assessed
                  </span>
                  <span className="h-8 w-8 rounded-lg bg-[#f3effb] text-[#7c5dfa] flex items-center justify-center">
                    <Users size={15} />
                  </span>
                </div>
                <div className="mt-3 text-2xl font-bold text-[#171918] tabular-nums">
                  {results.length}
                  <span className="text-sm font-normal text-[#8c918e]">
                    {" "}
                    / {meta.total}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2 text-[11px] text-[#787d7a]">
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#eef7f2] text-[#1e7a52] font-semibold">
                    <ArrowDown size={11} className="rotate-180" /> 12.8%
                  </span>
                  <span>vs. last assessment</span>
                </div>
              </article>

              <article className="bg-white rounded-2xl border border-[#ecece8] p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#6b706d]">
                    Average score
                  </span>
                  <span className="h-8 w-8 rounded-lg bg-[#eaf6f0] text-[#1e7a52] flex items-center justify-center">
                    <BarChart3 size={15} />
                  </span>
                </div>
                <div className="mt-3 text-2xl font-bold text-[#171918] tabular-nums">
                  {avg}
                  <span className="text-sm font-normal text-[#8c918e]">%</span>
                </div>
                <div className="mt-3 flex items-center gap-2 text-[11px] text-[#787d7a]">
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#eef7f2] text-[#1e7a52] font-semibold">
                    <ArrowDown size={11} className="rotate-180" /> 4.2%
                  </span>
                  <span>vs. last assessment</span>
                </div>
              </article>

              <article className="bg-white rounded-2xl border border-[#ecece8] p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#6b706d]">
                    Top performers
                  </span>
                  <span className="h-8 w-8 rounded-lg bg-[#fdf5e6] text-[#c4871b] flex items-center justify-center">
                    <Award size={15} />
                  </span>
                </div>
                <div className="mt-3 text-2xl font-bold text-[#171918] tabular-nums">
                  {topPerformersCount}
                  <span className="text-sm font-normal text-[#8c918e]">
                    {" "}
                    students
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2 text-[11px] text-[#787d7a]">
                  <span>Scored above 75%</span>
                </div>
              </article>

              <article className="bg-white rounded-2xl border border-[#ecece8] p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#6b706d]">
                    Latest assessment
                  </span>
                  <span className="h-8 w-8 rounded-lg bg-[#f2f3f2] text-[#171918] flex items-center justify-center">
                    <CalendarDays size={15} />
                  </span>
                </div>
                <div className="mt-3 text-lg font-bold text-[#171918] truncate">
                  {latestAssessment.title}
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px]">
                  <span className="text-[#787d7a]">
                    {latestAssessment.date}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#eef7f2] text-[#1e7a52] font-medium">
                    <Check size={11} /> Published
                  </span>
                </div>
              </article>
            </motion.section>

            {/* Student Performance Table Card */}
            <motion.section
              className="bg-white rounded-2xl border border-[#ecece8] overflow-hidden"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.15 }}
            >
              <div className="px-6 pt-5 pb-4 flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-[15px] font-semibold text-[#171918]">
                      Student performance
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-[#f3f3f0] text-[11px] font-semibold text-[#575c59] tabular-nums">
                      {meta.total}
                    </span>
                  </div>
                  <p className="text-xs text-[#787d7a] mt-0.5">
                    A detailed breakdown of student examination scores.
                  </p>
                </div>

                <Button
                  variant="outline"
                  onClick={refresh}
                  className="md:hidden h-8 px-3 rounded-lg border-[#e2e2de] text-xs gap-1.5"
                >
                  <SlidersHorizontal size={13} />
                  <span>Filters</span>
                </Button>
              </div>

              {/* Filters Row */}
              <div className="px-6 pb-4 flex flex-wrap items-center gap-2.5">
                <label className="relative flex items-center flex-1 min-w-47.5 max-w-60 h-9 px-3 rounded-lg bg-white border border-[#e3e3df] focus-within:border-[#1e4d3b] transition-colors">
                  <Search size={14} className="text-[#8c918e] shrink-0" />
                  <span className="sr-only">Search by student ID</span>
                  <input
                    value={studentId}
                    onChange={(event) =>
                      handleFilterChange("studentId", event.target.value)
                    }
                    placeholder="Search student ID..."
                    className="w-full bg-transparent pl-2.5 pr-6 text-xs text-[#171918] placeholder:text-[#9ca39f] focus:outline-none"
                  />
                  {studentId ? (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => handleFilterChange("studentId", "")}
                      className="text-[#8c918e] hover:text-[#171918] p-0.5"
                    >
                      <X size={13} />
                    </button>
                  ) : (
                    <kbd className="px-1.5 py-0.5 text-[10px] font-medium text-[#8c918e] bg-[#f7f7f5] border border-[#e6e6e2] rounded">
                      ⌘ K
                    </kbd>
                  )}
                </label>

                {/* Batch Select by Title */}
                <label className="relative inline-flex items-center">
                  <span className="sr-only">Filter by batch</span>
                  <select
                    value={selectedBatchTitle}
                    onChange={(event) =>
                      handleFilterChange("batchTitle", event.target.value)
                    }
                    className="appearance-none h-9 pl-3 pr-8 rounded-lg bg-white border border-[#e3e3df] text-xs font-medium text-[#373b39] hover:bg-[#fafaf8] focus:outline-none focus:border-[#1e4d3b] cursor-pointer"
                  >
                    <option value="all">All batches</option>
                    {batches.map((item) => (
                      <option key={item._id} value={item.title}>
                        {item.title}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={13}
                    className="pointer-events-none absolute right-2.5 text-[#787d7a]"
                  />
                </label>

                {/* Exam Select */}
                <label className="relative inline-flex items-center">
                  <span className="sr-only">Filter by exam</span>
                  <select
                    value={selectedExamId}
                    onChange={(event) =>
                      handleFilterChange("examId", event.target.value)
                    }
                    className="appearance-none h-9 pl-3 pr-8 rounded-lg bg-white border border-[#e3e3df] text-xs font-medium text-[#373b39] hover:bg-[#fafaf8] focus:outline-none focus:border-[#1e4d3b] cursor-pointer"
                  >
                    <option value="all">All exams</option>
                    {exams.map((item) => (
                      <option key={item._id} value={item._id}>
                        {item.title}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={13}
                    className="pointer-events-none absolute right-2.5 text-[#787d7a]"
                  />
                </label>

                {/* Session Select */}
                <label className="relative inline-flex items-center">
                  <span className="sr-only">Filter by session</span>
                  <select
                    value={session}
                    onChange={(event) =>
                      handleFilterChange("session", event.target.value)
                    }
                    className="appearance-none h-9 pl-3 pr-8 rounded-lg bg-white border border-[#e3e3df] text-xs font-medium text-[#373b39] hover:bg-[#fafaf8] focus:outline-none focus:border-[#1e4d3b] cursor-pointer"
                  >
                    <option value="all">All sessions</option>
                    {sessionOptions.map((sess) => (
                      <option key={sess} value={sess}>
                        {sess}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={13}
                    className="pointer-events-none absolute right-2.5 text-[#787d7a]"
                  />
                </label>

                {/* Start ID - End ID */}
                <div className="flex items-center gap-1.5">
                  <input
                    value={studentStartId}
                    onChange={(event) =>
                      handleFilterChange("studentStartId", event.target.value)
                    }
                    placeholder="Start ID"
                    className="h-9 w-25 px-2.5 rounded-lg bg-white border border-[#e3e3df] text-xs text-[#171918] placeholder:text-[#9ca39f] focus:outline-none focus:border-[#1e4d3b]"
                  />
                  <span className="text-xs text-[#8c918e]">–</span>
                  <input
                    value={studentEndId}
                    onChange={(event) =>
                      handleFilterChange("studentEndId", event.target.value)
                    }
                    placeholder="End ID"
                    className="h-9 w-25 px-2.5 rounded-lg bg-white border border-[#e3e3df] text-xs text-[#171918] placeholder:text-[#9ca39f] focus:outline-none focus:border-[#1e4d3b]"
                  />
                </div>

                {isFiltered && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="h-9 px-3 rounded-lg text-xs font-medium text-[#6b706d] hover:text-[#171918] hover:bg-[#f4f4f1] transition-colors"
                  >
                    Reset
                  </button>
                )}
              </div>

              {/* Table */}
              <div className="overflow-x-auto border-t border-[#f0f0ec]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#fafaf8] border-b border-[#f0f0ec] text-[10px] font-semibold tracking-wider text-[#8c918e] uppercase">
                      <th className="py-3 pl-6 pr-4">SL</th>
                      <th className="py-3 pl-6 pr-4">STUDENT</th>
                      <th className="py-3 px-4">GUARDIAN</th>
                      <th className="py-3 px-4">EXAMINATION</th>
                      <th className="py-3 px-4">BATCH</th>
                      <th className="py-3 px-4">MCQ SCORE</th>
                      <th className="py-3 px-4">WRITTEN</th>
                      <th className="py-3 px-4">TOTAL SCORE</th>
                      <th className="py-3 px-4">RANK</th>
                      <th className="py-3 pl-4 pr-6">REMARKS</th>
                    </tr>
                  </thead>
                  <tbody
                    className={`divide-y divide-[#f2f2ee] text-xs transition-opacity ${
                      isFetching && !isLoading ? "opacity-60" : "opacity-100"
                    }`}
                  >
                    <AnimatePresence mode="popLayout">
                      {results?.map((item, index) => (
                        <motion.tr
                          key={item.id}
                          layout
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.18, delay: index * 0.02 }}
                          className="hover:bg-[#fcfcfb] transition-colors"
                        >
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center px-2.5 py-0.5">
                              {index + 1}
                            </span>
                          </td>

                          <td className="py-3.5 pl-6 pr-4 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <span className="h-9 w-9 rounded-lg bg-[#f3f3f0] border border-[#e8e8e4] text-[#575c59] text-xs font-semibold flex items-center justify-center shrink-0">
                                {initials(item.name)}
                              </span>
                              <div className="flex flex-col">
                                <strong className="font-semibold text-[#171918]">
                                  {item.name}
                                </strong>
                                <span className="text-[11px] text-[#8c918e] mt-0.5">
                                  {item.studentId}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Guardian Name & Guardian Phone */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex flex-col">
                              <span className="inline-flex items-center gap-1.5 font-medium text-[#171918]">
                                <UserCheck
                                  size={13}
                                  className="text-[#8c918e] shrink-0"
                                />
                                {item.guardianName || "—"}
                              </span>
                              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#787d7a] mt-0.5 tabular-nums">
                                <Phone
                                  size={11}
                                  className="text-[#8c918e] shrink-0"
                                />
                                {item.guardianPhone || "—"}
                              </span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <BookOpen
                                size={14}
                                className="text-[#8c918e] shrink-0"
                              />
                              <div className="flex flex-col">
                                <strong className="font-medium text-[#171918]">
                                  {item.exam}
                                </strong>
                                <span className="text-[11px] text-[#8c918e] mt-0.5">
                                  {item.date}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#f5f5f2] border border-[#e7e7e3] text-[11px] font-medium text-[#575c59]">
                              {item?.batch}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-semibold text-[#171918] tabular-nums">
                              {item.mcq}
                              <span className="font-normal text-[#8c918e]">
                                {" "}
                                / 50
                              </span>
                            </div>
                            <div className="text-[11px] text-[#8c918e] mt-0.5 tabular-nums">
                              <span className="text-[#278a5d] font-medium">
                                {item.correct} correct
                              </span>
                              <span className="mx-1">·</span>
                              <span>{item.incorrect} wrong</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap font-semibold text-[#171918] tabular-nums">
                            {item.written}
                            <span className="font-normal text-[#8c918e]">
                              {" "}
                              / 50
                            </span>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex items-baseline gap-1.5 tabular-nums">
                              <strong className="font-bold text-[#171918]">
                                {item.total}
                              </strong>
                              <span className="text-[11px] text-[#8c918e]">
                                {item.percentage ?? item.total}%
                              </span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-20 rounded-full bg-[#ecece8] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#1e4d3b]"
                                style={{
                                  width: `${Math.min(100, Math.max(0, item.percentage ?? item.total))}%`,
                                }}
                              />
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                            <span
                              className={`inline-flex items-center gap-1 font-medium ${
                                item.rank <= 3
                                  ? "text-[#1e4d3b]"
                                  : "text-[#6b706d]"
                              }`}
                            >
                              {item.rank <= 3 && <Award size={13} />}#
                              {item.rank}
                            </span>
                          </td>

                          <td className="py-3.5 pl-4 pr-6 whitespace-nowrap">
                            {item.remarks === "Excellent" ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#eef7f2] text-[#1e7a52] text-[11px] font-medium">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#1e7a52]" />
                                {item.remarks}
                              </span>
                            ) : item.remarks === "Good" ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#eef4fb] text-[#2b6cb0] text-[11px] font-medium">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#2b6cb0]" />
                                {item.remarks}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#fdf6ec] text-[#b97724] text-[11px] font-medium">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#d48b2d]" />
                                {item.remarks}
                              </span>
                            )}
                          </td>
                        </motion.tr>
                      ))}
                    </AnimatePresence>

                    {!isLoading && !isFetching && results.length === 0 && (
                      <tr>
                        <td colSpan={9} className="py-12 px-6 text-center">
                          <div className="inline-flex flex-col items-center">
                            <span className="h-10 w-10 rounded-full bg-[#f4f4f1] text-[#787d7a] flex items-center justify-center mb-2.5">
                              <Search size={18} />
                            </span>
                            <strong className="text-sm font-semibold text-[#171918]">
                              No results found
                            </strong>
                            <p className="text-xs text-[#787d7a] mt-0.5 mb-3">
                              Try another student ID, batch, exam, or session.
                            </p>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={resetFilters}
                              className="h-8 px-3 text-xs"
                            >
                              Clear filters
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Footer Pagination */}
              <div className="px-6 py-3.5 bg-white border-t border-[#f0f0ec] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#787d7a]">
                <span className="tabular-nums">
                  Showing{" "}
                  <strong className="font-semibold text-[#171918]">
                    {paginationRange.start}–{paginationRange.end}
                  </strong>{" "}
                  of{" "}
                  <strong className="font-semibold text-[#171918]">
                    {meta.total}
                  </strong>{" "}
                  students
                </span>

                <div className="flex items-center gap-3 self-end sm:self-auto">
                  <label className="relative inline-flex items-center gap-1.5 text-xs text-[#787d7a]">
                    <span>Rows</span>
                    <select
                      value={String(pageSize)}
                      onChange={(event) => {
                        const val = event.target.value;
                        setPageSize(val === "all" ? "all" : Number(val));
                        setPage(1);
                      }}
                      className="appearance-none h-7 pl-2 pr-6 rounded-md bg-white border border-[#e3e3df] text-xs font-medium text-[#171918] focus:outline-none cursor-pointer tabular-nums"
                    >
                      <option value="5">5</option>
                      <option value="10">10</option>
                      <option value="20">20</option>
                      <option value="all">All</option>
                    </select>
                    <ChevronDown
                      size={11}
                      className="pointer-events-none absolute right-1.5 text-[#787d7a]"
                    />
                  </label>

                  <span className="tabular-nums">
                    Page{" "}
                    <strong className="font-semibold text-[#171918]">
                      {page}
                    </strong>{" "}
                    of{" "}
                    <strong className="font-semibold text-[#171918]">
                      {meta.totalPages}
                    </strong>
                  </span>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="icon-sm"
                      aria-label="Previous page"
                      disabled={page <= 1 || isFetching || pageSize === "all"}
                      onClick={() => setPage((value) => Math.max(1, value - 1))}
                      className="h-7 w-7 rounded-md border-[#e3e3df] shadow-none"
                    >
                      <ArrowLeft size={13} />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon-sm"
                      aria-label="Next page"
                      disabled={
                        page >= meta.totalPages ||
                        isFetching ||
                        pageSize === "all"
                      }
                      onClick={() =>
                        setPage((value) => Math.min(meta.totalPages, value + 1))
                      }
                      className="h-7 w-7 rounded-md border-[#e3e3df] shadow-none"
                    >
                      <ArrowRight size={13} />
                    </Button>
                  </div>
                </div>
              </div>
            </motion.section>
          </div>

          {/* Page Footer */}
          <footer className="pt-8 pb-2 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#8c918e]">
            <span>© 2026 Forma Education</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#278a5d]" />
              All systems operational
            </span>
            <button
              type="button"
              onClick={() => setActiveNav("Help center")}
              className="hover:text-[#171918] transition-colors"
            >
              Need help?
            </button>
          </footer>
        </div>
      </main>
    </div>
  );
}
