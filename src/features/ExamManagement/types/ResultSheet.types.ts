export interface StudentResultItem {
  id: string;
  name: string;
  studentId: string;
  phone?: string;
  guardianName?: string;
  guardianPhone?: string;
  batch: string;
  session?: string;
  exam: string;
  examId?: string;
  date: string;
  mcq: number;
  correct: number;
  incorrect: number;
  written: number;
  total: number;
  percentage?: number;
  rank: number;
  remarks: "Excellent" | "Good" | "Needs Focus" | string;
}

export interface BatchItem {
  _id: string;
  title: string;
}

export interface ExamItem {
  _id: string;
  title: string;
  date?: string;
  session?: string;
}

export interface ResultSheetMeta {
  page: number;
  limit: number | "all";
  total: number;
  totalPages: number;
}

export interface ResultSheetQueryArgs {
  studentId?: string;
  studentStartId?: string;
  studentEndId?: string;
  batch?: string;
  examId?: string;
  session?: string;
  page?: number;
  limit?: number | "all";
}

export interface ResultFilterFormValues {
  studentId: string;
  studentStartId: string;
  studentEndId: string;
  batchTitle: string;
  examId: string;
  session: string;
}

export interface IResultResponse {
  success: boolean;
  message: string;
  meta: ResultSheetMeta;
  data: unknown[];
}
