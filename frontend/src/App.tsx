import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useSession } from "./auth/SessionContext";
import { AppShell } from "./components/AppShell";
import { LoadingState } from "./components/Feedback";
import { AdminOverviewPage } from "./pages/AdminOverviewPage";
import { AuditLogPage } from "./pages/AuditLogPage";
import { LoginPage } from "./pages/LoginPage";
import { StudentDashboardPage } from "./pages/StudentDashboardPage";
import { StudentDocumentsPage } from "./pages/StudentDocumentsPage";
import { StudentSessionsPage } from "./pages/StudentSessionsPage";
import { SupervisorAssignmentPage } from "./pages/SupervisorAssignmentPage";
import { SupervisorDashboardPage } from "./pages/SupervisorDashboardPage";
import { SupervisorStudentDetailPage } from "./pages/SupervisorStudentDetailPage";
import { UserManagementPage } from "./pages/UserManagementPage";
import { SchedulingPage } from "./pages/SchedulingPage";

function HomeRedirect() {
  const { user, targetDashboard, loading } = useSession();
  if (loading) return <div className="center-screen"><LoadingState /></div>;
  return <Navigate to={user && targetDashboard ? targetDashboard : "/login"} replace />;
}

function RequireRole({ role }: { role: "ADMIN" | "SUPERVISOR" | "STUDENT" }) {
  const { user, targetDashboard, loading } = useSession();
  const location = useLocation();

  if (loading) return <div className="center-screen"><LoadingState /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== role) {
    return <Navigate to={targetDashboard || "/"} replace />;
  }
  return <AppShell />;
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/dashboard/admin" element={<RequireRole role="ADMIN" />}>
        <Route index element={<AdminOverviewPage />} />
        <Route path="users" element={<UserManagementPage />} />
        <Route path="supervisions" element={<SupervisorAssignmentPage />} />
        <Route path="audit" element={<AuditLogPage />} />
      </Route>
      <Route path="/dashboard/lecturer" element={<RequireRole role="SUPERVISOR" />}>
        <Route index element={<SupervisorDashboardPage />} />
        <Route path="students/:studentId" element={<SupervisorStudentDetailPage />} />
        <Route path="schedules" element={<SchedulingPage role="SUPERVISOR" />} />
      </Route>
      <Route path="/dashboard/student" element={<RequireRole role="STUDENT" />}>
        <Route index element={<StudentDashboardPage />} />
        <Route path="sessions" element={<StudentSessionsPage />} />
        <Route path="documents" element={<StudentDocumentsPage />} />
        <Route path="schedules" element={<SchedulingPage role="STUDENT" />} />
      </Route>
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
