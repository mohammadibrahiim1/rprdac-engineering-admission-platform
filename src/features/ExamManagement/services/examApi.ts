import {
  CreateResultSheetRequest,
  CreateResultSheetResponse,
  ExamFormValues,
  ExamRecord,
  IResultResponse,
} from "../types/Exam.types";
import { baseApi } from "@/api/baseApi";
import { ResultSheetQueryArgs } from "../types/ResultSheet.types";

export interface UpdateStudentResultResponse {
  success: boolean;
  message?: string;
  data?: unknown;
}

export const examApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getExams: builder.query<
      { success: boolean; results: number; data: ExamRecord[] },
      void
    >({
      query: () => "exams/all",
      providesTags: ["Exam"],
    }),

    // ২. নির্দিষ্ট একটি এক্সাম আইডি দিয়ে ফেচ করার জন্য (GET /api/exams/single/:id)
    getExamById: builder.query<{ success: boolean; data: ExamRecord }, string>({
      query: (id) => `exams/single/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Exam", id }],
    }),

    // ৩. নতুন এক্সাম তৈরির জন্য (POST /api/exams/create)
    createExam: builder.mutation<
      { success: boolean; message: string; data: ExamRecord },
      ExamFormValues
    >({
      query: (newExam) => {
        return {
          url: "exams/create",
          method: "POST",
          body: newExam,
        };
      },
      invalidatesTags: ["Exam"],
    }),

    // ৪. পার্শিয়াল আপডেট বা এডিট করার জন্য (PATCH /api/exams/update/:id)
    updateExam: builder.mutation<
      { success: boolean; message: string; patch: ExamRecord },
      { id: string; patch: Partial<ExamFormValues> }
    >({
      query: ({ id, patch }) => ({
        url: `exams/update/${id}`,
        method: "PATCH",
        body: patch,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Exam", id },
        { type: "Exam", id: "LIST" },
        "Exam",
      ],
    }),

    createResultSheets: builder.mutation<
      CreateResultSheetResponse,
      CreateResultSheetRequest
    >({
      query: (payload) => ({
        url: "result-sheets/bulk",
        method: "POST",
        body: payload,
      }),
      invalidatesTags: ["ResultSheets"],
    }),

    getResultSheets: builder.query<
      IResultResponse,
      ResultSheetQueryArgs | void
    >({
      query: (params) => {
        const queryParams = new URLSearchParams();

        if (params) {
          if (params.studentId?.trim()) {
            queryParams.append("studentId", params.studentId.trim());
          }
          if (params.studentStartId?.trim()) {
            queryParams.append("studentStartId", params.studentStartId.trim());
          }
          if (params.studentEndId?.trim()) {
            queryParams.append("studentEndId", params.studentEndId.trim());
          }
          if (
            params.session?.trim() &&
            params.session.trim().toLowerCase() !== "all"
          ) {
            queryParams.append("session", params.session.trim());
          }
          if (params.examId?.trim() && params.examId.trim() !== "all") {
            queryParams.append("examId", params.examId.trim());
          }
          if (params.batch?.trim() && params.batch.trim() !== "all") {
            queryParams.append("batch", params.batch.trim());
          }
          if (params.page !== undefined) {
            queryParams.append("page", String(params.page));
          }
          if (params.limit !== undefined) {
            queryParams.append("limit", String(params.limit));
          }
        }

        const qs = queryParams.toString();

        return {
          url: qs ? `result-sheets/all?${qs}` : "result-sheets/all",
          method: "GET",
        };
      },
      providesTags: ["ResultSheets"],
    }),

    deleteExams: builder.mutation<
      { success: boolean; message: string },
      string[]
    >({
      query: (ids) => ({
        url: "exams/delete",
        method: "DELETE",
        body: { ids },
      }),
      invalidatesTags: ["Exam"],
    }),

    updateStudentResult: builder.mutation<
      UpdateStudentResultResponse,
      Record<string, unknown>
    >({
      query: (payload) => ({
        url: "/result-sheets/update-student-result",
        method: "PATCH",
        body: payload,
      }),
      invalidatesTags: ["ResultSheets", "Result"],
    }),

    // delete student result sheet
    deleteResultSheets: builder.mutation<
      {
        success: boolean;
        message?: string;
        meta?: { totalRequested?: number; deletedCount?: number };
      },
      { ids: string[] }
    >({
      query: (body) => ({
        url: "/result-sheets/delete-result-sheets",
        method: "DELETE",
        body,
      }),
      invalidatesTags: ["ResultSheets", "Result"],
    }),
  }),
});

export const {
  useGetExamsQuery,
  useGetExamByIdQuery,
  useGetResultSheetsQuery,
  useCreateExamMutation,
  useCreateResultSheetsMutation,
  useUpdateExamMutation,
  useDeleteExamsMutation,
  useUpdateStudentResultMutation, // update student result

  useDeleteResultSheetsMutation, // delete student result sheet
} = examApi;
