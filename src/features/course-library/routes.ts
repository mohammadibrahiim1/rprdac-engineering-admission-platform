// Paths of the course-library screens in ctrl (control panel).
export const COURSE_LIBRARY_PATH = "/dashboard/control/admin/video-courses";

export const courseEditorPath = (courseId: string) =>
  `${COURSE_LIBRARY_PATH}/${courseId}`;
