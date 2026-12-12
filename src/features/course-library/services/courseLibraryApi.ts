import { baseApi } from "@/api/baseApi";
import type {
  ApiItem,
  CourseDetail,
  CourseFields,
  CourseSummary,
  LibraryVideo,
  Paged,
  PlayLink,
  StartUploadResponse,
  UploadTarget,
  VideoStatus,
} from "../types/courseLibrary.types";

const BASE = "/course-library";

export interface ListCoursesParams {
  q?: string;
  published?: "true" | "false";
  page?: number;
  limit?: number;
}

export interface ListVideosParams {
  q?: string;
  status?: VideoStatus;
  page?: number;
  limit?: number;
}

/** Drops empty values so they aren't sent as "?q=". */
const cleanParams = (params: object) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );

export const courseLibraryApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // ---- Courses ----
    listLibraryCourses: builder.query<Paged<CourseSummary>, ListCoursesParams>({
      query: (params) => ({
        url: `${BASE}/courses`,
        params: cleanParams(params),
      }),
      providesTags: [{ type: "LibraryCourse", id: "LIST" }],
    }),

    getLibraryCourse: builder.query<ApiItem<CourseDetail>, string>({
      query: (id) => `${BASE}/courses/${id}`,
      providesTags: (_result, _error, id) => [{ type: "LibraryCourse", id }],
    }),

    createLibraryCourse: builder.mutation<
      ApiItem<CourseDetail>,
      Partial<CourseFields> & { title: string; videoIds?: string[] }
    >({
      query: (body) => ({ url: `${BASE}/courses`, method: "POST", body }),
      invalidatesTags: [
        { type: "LibraryCourse", id: "LIST" },
        { type: "LibraryVideo", id: "LIST" },
      ],
    }),

    updateLibraryCourse: builder.mutation<
      ApiItem<CourseDetail>,
      { id: string; body: Partial<CourseFields> }
    >({
      query: ({ id, body }) => ({
        url: `${BASE}/courses/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "LibraryCourse", id },
        { type: "LibraryCourse", id: "LIST" },
      ],
    }),

    setLibraryCourseVideos: builder.mutation<
      ApiItem<CourseDetail>,
      { id: string; videoIds: string[] }
    >({
      query: ({ id, videoIds }) => ({
        url: `${BASE}/courses/${id}/videos`,
        method: "PUT",
        body: { videoIds },
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "LibraryCourse", id },
        { type: "LibraryCourse", id: "LIST" },
        { type: "LibraryVideo", id: "LIST" },
      ],
    }),

    deleteLibraryCourse: builder.mutation<{ success: boolean }, string>({
      query: (id) => ({ url: `${BASE}/courses/${id}`, method: "DELETE" }),
      invalidatesTags: [
        { type: "LibraryCourse", id: "LIST" },
        { type: "LibraryVideo", id: "LIST" },
      ],
    }),

    // ---- Video library ----
    listLibraryVideos: builder.query<Paged<LibraryVideo>, ListVideosParams>({
      query: (params) => ({
        url: `${BASE}/videos`,
        params: cleanParams(params),
      }),
      providesTags: [{ type: "LibraryVideo", id: "LIST" }],
    }),

    renameLibraryVideo: builder.mutation<
      ApiItem<LibraryVideo>,
      { id: string; title: string }
    >({
      query: ({ id, title }) => ({
        url: `${BASE}/videos/${id}`,
        method: "PATCH",
        body: { title },
      }),
      // A video can be in many courses; refresh all of them.
      invalidatesTags: ["LibraryCourse", "LibraryVideo"],
    }),

    deleteLibraryVideo: builder.mutation<{ success: boolean }, string>({
      query: (id) => ({ url: `${BASE}/videos/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "LibraryVideo", id: "LIST" }],
    }),

    startVideoUpload: builder.mutation<
      StartUploadResponse,
      { fileName: string; fileSizeBytes: number; courseId?: string }
    >({
      query: (body) => ({
        url: `${BASE}/videos/uploads`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_result, _error, { courseId }) => [
        { type: "LibraryVideo", id: "LIST" },
        ...(courseId ? [{ type: "LibraryCourse" as const, id: courseId }] : []),
      ],
    }),

    renewUploadGrant: builder.mutation<
      ApiItem<{ upload: UploadTarget }>,
      string
    >({
      query: (id) => ({
        url: `${BASE}/videos/${id}/upload-grant`,
        method: "POST",
      }),
    }),

    retryVideoConversion: builder.mutation<{ success: boolean }, string>({
      query: (id) => ({ url: `${BASE}/videos/${id}/retry`, method: "POST" }),
      invalidatesTags: ["LibraryCourse", "LibraryVideo"],
    }),

    getVideoPlayLink: builder.query<ApiItem<PlayLink>, string>({
      query: (id) => `${BASE}/videos/${id}/play`,
      // Links are signed and expire; never reuse an old one.
      keepUnusedDataFor: 0,
    }),
  }),
});

export const {
  useListLibraryCoursesQuery,
  useGetLibraryCourseQuery,
  useCreateLibraryCourseMutation,
  useUpdateLibraryCourseMutation,
  useSetLibraryCourseVideosMutation,
  useDeleteLibraryCourseMutation,
  useListLibraryVideosQuery,
  useRenameLibraryVideoMutation,
  useDeleteLibraryVideoMutation,
  useStartVideoUploadMutation,
  useRenewUploadGrantMutation,
  useRetryVideoConversionMutation,
  useGetVideoPlayLinkQuery,
} = courseLibraryApi;
