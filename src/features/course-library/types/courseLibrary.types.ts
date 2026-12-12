// Shapes returned by the backend at /api/course-library (admin routes).
// A course is a named, priced playlist of videos from one shared video library.

export const DEPARTMENTS = [
  "ARCH",
  "CE",
  "CHE",
  "CSE",
  "EEE",
  "FE",
  "ME/IPE/MME",
  "TE",
] as const;

export type Department = (typeof DEPARTMENTS)[number];

export type VideoStatus = "uploading" | "processing" | "ready" | "failed";

export interface CourseVideo {
  _id: string;
  title: string;
  status: VideoStatus;
  durationSeconds: number;
  createdAt: string;
}

export interface CourseSummary {
  _id: string;
  title: string;
  description: string;
  price: number;
  tags: string[];
  departments: Department[];
  allDepartments: boolean;
  /** Ready videos only. */
  videoCount: number;
  totalDurationSeconds: number;
  isPublished: boolean;
  updatedAt: string;
}

export interface CourseDetail extends CourseSummary {
  createdAt: string;
  /** Every video in play order, including ones still converting or failed. */
  videos: CourseVideo[];
  accessCounts: { givenByAdmin: number; bought: number };
}

export interface LibraryVideo extends CourseVideo {
  originalFileName: string;
  fileSizeBytes: number;
  failureReason: string;
  processingStartedAt: string | null;
  updatedAt: string;
  courses: { _id: string; title: string }[];
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paged<T> {
  success: boolean;
  data: T[];
  meta: PageMeta;
}

export interface ApiItem<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface CourseFields {
  title: string;
  description: string;
  price: number;
  tags: string[];
  departments: Department[];
  allDepartments: boolean;
  isPublished: boolean;
}

export interface UploadTarget {
  url: string;
  token: string;
  /** Unix seconds. */
  expiresAt: number;
  partSizeBytes: number;
}

export interface StartUploadResponse {
  success: boolean;
  data: {
    video: Pick<CourseVideo, "_id" | "title" | "status">;
    upload: UploadTarget;
  };
}

export interface PlayLink {
  videoId: string;
  title: string;
  durationSeconds: number;
  playbackUrl: string;
  /** Unix seconds. */
  expiresAt: number;
}
