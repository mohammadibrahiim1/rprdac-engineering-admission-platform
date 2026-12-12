import { baseApi } from "@/api/baseApi";
import type { GetStudentsParams } from "@/features/admin/studentPanel/types/allStudents.types";

/** Why a student can watch a course (null: they can't). */
export type AccessReason = "purchase" | "admin" | "department" | null;

export interface StudentCourseAccess {
  _id: string;
  title: string;
  isPublished: boolean;
  price: number;
  canWatch: AccessReason;
  givenByAdmin: boolean;
  bought: boolean;
}

export interface StudentAccessResponse {
  success: boolean;
  data: {
    student: { admissionStatus: string | null; department: string | null };
    courses: StudentCourseAccess[];
  };
}

export interface ChangeAccessBody {
  studentIds: string[];
  courseIds: string[];
  note?: string;
}

export type BulkStatus = "active" | "inactive" | "dropped" | "graduated";

/** Filters of the student list, as sent to /students/ids. */
export type StudentFilters = Pick<
  GetStudentsParams,
  "search" | "batch" | "session" | "status" | "department"
>;

const cleanParams = (params: object) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );

export const accessApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getStudentCourseAccess: builder.query<StudentAccessResponse, string>({
      query: (studentId) => `/course-library/access/students/${studentId}`,
      providesTags: (_r, _e, id) => [{ type: "LibraryAccess", id }],
    }),

    giveCourseAccess: builder.mutation<
      {
        success: boolean;
        message: string;
        data: { added: number; updated: number };
      },
      ChangeAccessBody
    >({
      query: (body) => ({
        url: "/course-library/access/give",
        method: "POST",
        body,
      }),
      invalidatesTags: ["LibraryAccess", "LibraryCourse"],
    }),

    removeCourseAccess: builder.mutation<
      { success: boolean; message: string; data: { removed: number } },
      ChangeAccessBody
    >({
      query: ({ studentIds, courseIds }) => ({
        url: "/course-library/access/remove",
        method: "POST",
        body: { studentIds, courseIds },
      }),
      invalidatesTags: ["LibraryAccess", "LibraryCourse"],
    }),

    // "Select all matching": every student matching the list filters (max 5000).
    getMatchingStudentIds: builder.query<
      { success: boolean; data: { ids: string[]; total: number } },
      StudentFilters
    >({
      query: (filters) => ({
        url: "/students/ids",
        params: cleanParams(filters),
      }),
      keepUnusedDataFor: 0,
    }),

    changeStudentsStatus: builder.mutation<
      {
        success: boolean;
        message: string;
        data: { changed: number; skipped: number };
      },
      { studentIds: string[]; status: BulkStatus }
    >({
      query: (body) => ({ url: "/students/bulk/status", method: "POST", body }),
      invalidatesTags: ["LibraryAccess"],
    }),
  }),
});

export const {
  useGetStudentCourseAccessQuery,
  useGiveCourseAccessMutation,
  useRemoveCourseAccessMutation,
  useLazyGetMatchingStudentIdsQuery,
  useChangeStudentsStatusMutation,
} = accessApi;
