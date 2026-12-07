import type { IncomingMessage, ServerResponse } from "node:http";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import { supervisionController } from "./supervision.controller.js";

function normalizePath(url: string | undefined): string {
  if (!url) return "";
  const [pathname] = url.split("?");
  return (pathname || "").replace(/\/+$/, "");
}

export async function handleSupervisionRoutes(
  request: IncomingMessage,
  response: ServerResponse
): Promise<boolean> {
  const method = request.method?.toUpperCase();
  const path = normalizePath(request.url);
  const authReq = request as AuthenticatedRequest;

  // 1. POST /api/admin/supervisions (Penetapan pembimbing & judul sementara)
  if (method === "POST" && (path === "/api/admin/supervisions" || path === "/admin/supervisions")) {
    await supervisionController.assignSupervisor(authReq, response);
    return true;
  }

  // 2. GET /api/admin/supervisions (Daftar seluruh bimbingan untuk Admin)
  if (method === "GET" && (path === "/api/admin/supervisions" || path === "/admin/supervisions")) {
    await supervisionController.listSupervisions(authReq, response);
    return true;
  }

  // 3. GET /api/admin/supervisions/compliance (Validasi parameter wajib bimbingan - US-06)
  if (
    method === "GET" &&
    (path === "/api/admin/supervisions/compliance" || path === "/admin/supervisions/compliance")
  ) {
    await supervisionController.getComplianceReport(authReq, response);
    return true;
  }

  // 4. GET /api/supervision-parameters atau /api/admin/supervision-parameters (US-06)
  if (
    method === "GET" &&
    (path === "/api/supervision-parameters" ||
      path === "/supervision-parameters" ||
      path === "/api/admin/supervision-parameters" ||
      path === "/admin/supervision-parameters")
  ) {
    await supervisionController.getSupervisionParameter(authReq, response);
    return true;
  }

  // 5. PATCH /api/admin/supervision-parameters (Pengaturan parameter minimal bimbingan - US-06)
  if (
    method === "PATCH" &&
    (path === "/api/admin/supervision-parameters" || path === "/admin/supervision-parameters")
  ) {
    await supervisionController.updateSupervisionParameter(authReq, response);
    return true;
  }

  // 6. PATCH /api/admin/supervisions/:id/title (Pembaruan judul tugas akhir)
  const updateTitleMatch = path.match(/^(?:\/api)?\/admin\/supervisions\/([a-zA-Z0-9_-]+)\/title$/);
  if (method === "PATCH" && updateTitleMatch) {
    const supervisionId = updateTitleMatch[1] as string;
    await supervisionController.updateThesisTitle(authReq, response, supervisionId);
    return true;
  }

  // 7. GET /api/student/supervision (Portal Mahasiswa melihat bimbingan & kelayakan miliknya)
  if (method === "GET" && (path === "/api/student/supervision" || path === "/student/supervision")) {
    await supervisionController.getMyStudentSupervision(authReq, response);
    return true;
  }

  // 8. GET /api/lecturer/students (Portal Dosen melihat mahasiswa bimbingan & kelayakan)
  if (method === "GET" && (path === "/api/lecturer/students" || path === "/lecturer/students")) {
    await supervisionController.getMyLecturerStudents(authReq, response);
    return true;
  }

  // 9. GET /api/supervisions/:id (Pemeriksaan detail bimbingan dengan isolasi data NFR-01)
  const supervisionDetailMatch = path.match(/^(?:\/api)?\/supervisions\/([a-zA-Z0-9_-]+)$/);
  if (method === "GET" && supervisionDetailMatch) {
    const supervisionId = supervisionDetailMatch[1] as string;
    await supervisionController.getSupervisionById(authReq, response, supervisionId);
    return true;
  }

  return false;
}
