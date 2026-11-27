import { z } from "zod";

// ==================== SELECTOR & ENTITY INTERFACES ====================
export interface IBatch {
  _id: string;
  title: string;
}

export interface IExam {
  _id: string;
  title: string;
  fullMarks: number;
  mcqFullMarks: number;
  writtenFullMarks: number;
}

export interface IStudent {
  _id: string;
  studentId: string;
  name: string;
  guardianName?: string;
  guardianPhone?: string;
  phone: string;
  batch: string;
  department: string;
  source: "internal" | "external";
}

export interface GetStudentsParams {
  page?: number;
  limit?: number | "all";
  search?: string;
  batch?: string;
  session?: string;
  status?: string;
  startStudentId?: string;
  endStudentId?: string;
}

// ==================== ZOD & FORM VALIDATION TYPES ====================

export const studentMarkRowZodSchema = z.object({
  studentId: z.string().min(1, "Student ID is required"),
  name: z.string().min(1, "Name is required"),
  phone: z.string(),
  guardianName: z.string().optional().default(""),
  guardianPhone: z.string().optional().default(""),
  batch: z.string(),
  department: z.string(),
  source: z.enum(["internal", "external"]),

  // MCQ Detailed Breakdown
  mcqAnswered: z.number().min(0, "Cannot be negative").default(0),
  mcqCorrect: z.number().min(0, "Cannot be negative").default(0),
  mcqIncorrect: z.number().min(0, "Cannot be negative").default(0),
  mcqMarks: z.number().min(0, "Cannot be negative").default(0),

  // Written Marks
  writtenMarks: z.number().min(0, "Cannot be negative").default(0),
});

export const bulkExamMarksZodSchema = z.object({
  batchId: z.string().optional().default(""),
  examId: z
    .string({ message: "Please select an exam" })
    .min(1, "Please select an exam"),
  studentsMarks: z
    .array(studentMarkRowZodSchema)
    .min(1, "No student data available to submit"),
});

export type StudentMarkRowInput = z.input<typeof studentMarkRowZodSchema>;

export type StudentMarkRowValues = z.infer<typeof studentMarkRowZodSchema>;

export type BulkExamMarksFormValues = z.infer<typeof bulkExamMarksZodSchema>;

export type BulkExamMarksFormInput = z.input<typeof bulkExamMarksZodSchema>;
