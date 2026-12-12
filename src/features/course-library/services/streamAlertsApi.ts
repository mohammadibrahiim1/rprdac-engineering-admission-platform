import { baseApi } from "@/api/baseApi";

/** A student blocked for loading video much faster than it plays. */
export interface StreamAlert {
  _id: string;
  student: { _id: string; name: string; studentId: string | null } | null;
  video: { _id: string; title: string } | null;
  path: string;
  blockedUntil: string;
  createdAt: string;
}

export interface StreamAlertsResponse {
  success: boolean;
  data: StreamAlert[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export const streamAlertsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listStreamAlerts: builder.query<
      StreamAlertsResponse,
      { page: number; limit: number }
    >({
      query: (params) => ({ url: "/course-library/stream-alerts", params }),
      keepUnusedDataFor: 0,
    }),
  }),
});

export const { useListStreamAlertsQuery } = streamAlertsApi;
