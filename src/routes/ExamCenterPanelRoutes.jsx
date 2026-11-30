import ExamCenterDashboard from "@/features/admin/examcenter/components/ExamCenterDashboard";
import AdmitCard from "@/features/admin/examcenter/pages/AdmitCard";

export const ExamCenterPanelRoutes = [
  {
    path: "generate/admit-card",
    element: <AdmitCard />,
    handle: { title: "Generate Dynamic Examination Admit Cards" },
  },
  {
    path: "admin/exam/center",
    element: <ExamCenterDashboard />,
    handle: { title: "Strategic Exam Center Controller" },
  },
];
