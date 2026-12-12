import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import type {
  FetchArgs,
  BaseQueryFn,
  FetchBaseQueryError,
} from "@reduxjs/toolkit/query/react";

// Central tag types
export const TAG_TYPES = [
  "Batch",
  "Student",
  "Panels",
  "PanelAccess",
  "SingleAdmitCard",
  "Student",
  "Invoices",
  "Department",
  "Subjects",
  "Subject",
  "Students",
  "StudentPayment",
  "StudentAnnouncement",
  "StudentAnnouncements",
  "Announcements",
  "AdmitCard",
  "Transactions",
  "StudentActivityLogs",
  "Courses",
  "Topic",
  "Chapter",
  "Exam",
  "MeritExam",
  "MeritList",
  "AdmissionTimeline",
  "FAQ",
  "SolutionCopy",
  "Result",
  "BillingRates",
  "AdmissionUser",
  "User",
  "Notice",
  "Institute",
  "AcademicInfo",
  "StudentInvoices",
  "Mess",
  "Product",
  "Employee",
  "Duty",
  "EmployeeDuties",
  "EmployeeAttendances",
  "Announcement",
  "Invoice",
  "Routine",
  "Loans",
  "Shipping",
  "AdmissionStaff",
  "ResultSheets",
  "LibraryCourse",
  "LibraryVideo",
  "LibraryAccess",
] as const;

const CSRF_ENDPOINT = "/csrf/token/get";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const getCookieValue = (name: string): string | null => {
  if (typeof document === "undefined") return null;

  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length >= 2) {
    const raw = parts.pop()?.split(";").shift();
    return raw ? decodeURIComponent(raw) : null;
  }
  return null;
};

// Base query for opaque session authentication
export const baseQuery = fetchBaseQuery({
  baseUrl: import.meta.env.VITE_API_BASE_URL,
  // Send httpOnly session cookies automatically
  credentials: "include",

  prepareHeaders: (headers, { type }) => {
    headers.set("Accept", "application/json");

    const xsrfToken = getCookieValue("XSRF-TOKEN");
    if (xsrfToken) {
      headers.set("x-xsrf-token", xsrfToken);
    }
    return headers;
  },
});

let csrfPromise: Promise<unknown> | null = null;

const ensureCsrfToken = async (
  api: Parameters<BaseQueryFn>[1],
  extraoptions: Parameters<BaseQueryFn>[2],
) => {
  if (!csrfPromise) {
    csrfPromise = Promise.resolve(
      baseQuery(
        {
          url: CSRF_ENDPOINT,
          method: "GET",
        },
        api,
        extraoptions,
      ),
    ).finally(() => {
      csrfPromise = null;
    });
  }
  await csrfPromise;
};

export const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  const method =
    typeof args === "string" ? "GET" : (args.method?.toUpperCase() ?? "GET");

  // ১. Mutation রিকোয়েস্টের আগে ব্রাউজারে XSRF-TOKEN কুকি না থাকলে অটো কল হবে
  if (!SAFE_METHODS.has(method) && !getCookieValue("XSRF-TOKEN")) {
    await ensureCsrfToken(api, extraOptions);
  }

  let result = await baseQuery(args, api, extraOptions);

  // ২. টোকেন mismatch বা expire হয়ে 403 CSRF_ERROR আসলে নতুন টোকেন নিয়ে ১ বার retry হবে
  const errorData = result.error?.data as { code?: string } | undefined;
  if (result.error?.status === 403 && errorData?.code === "CSRF_ERROR") {
    await ensureCsrfToken(api, extraOptions);
    result = await baseQuery(args, api, extraOptions);
  }

  // ৩. Session invalid/expired হয়ে 401 আসলে state reset করে login-এ পাঠাবে
  if (result.error?.status === 401) {
    api.dispatch(baseApi.util.resetApiState());
    if (
      typeof window !== "undefined" &&
      !window.location.pathname.startsWith("/login")
    ) {
      window.location.href = "/login";
    }
  }

  return result;
};

// RTK Query API
export const baseApi = createApi({
  reducerPath: "baseApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: [...TAG_TYPES],
  endpoints: () => ({}),
});
