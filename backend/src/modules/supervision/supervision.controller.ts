import type { ServerResponse } from "node:http";
import { UserRole } from "@prisma/client";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import { requireAuth, requirePermission, requireRole } from "../../middleware/auth.middleware.js";
import {
  isDatabaseUnavailableError,
  isInvalidUuidPrismaError,
  isValidUuid,
  parseJsonBody,
  sendJson,
} from "../../utils/response.js";
import { Permission } from "../authorization/permissions.js";
import { authorizationService } from "../authorization/authorization.service.js";
import { supervisionService } from "./supervision.service.js";
import {
  validateAssignSupervisorInput,
  validateUpdateSupervisionParameterInput,
  validateUpdateThesisTitleInput,
} from "./supervision.validation.js";

function sendServerOrDbError(response: ServerResponse, err: unknown, fallbackMessage: string): void {
  const isDbDown = isDatabaseUnavailableError(err);
  sendJson(response, isDbDown ? 503 : 500, {
    statusCode: isDbDown ? 503 : 500,
    error: isDbDown ? "Service Unavailable" : "Internal Server Error",
    message: isDbDown ? "Layanan database tidak tersedia saat ini." : fallbackMessage,
  });
}

export class SupervisionController {
  /**
   * POST /api/admin/supervisions
   * Menetapkan dosen pembimbing utama dan judul sementara mahasiswa (Admin only via MANAGE_USERS)
   */
  async assignSupervisor(request: AuthenticatedRequest, response: ServerResponse): Promise<void> {
    const checkPermission = requirePermission(Permission.MANAGE_USERS);
    const payload = await checkPermission(request, response);
    if (!payload) return;

    try {
      const body = await parseJsonBody(request);
      const validation = validateAssignSupervisorInput(body);

      if (!validation.valid || !validation.data) {
        sendJson(response, 400, {
          statusCode: 400,
          error: "Bad Request",
          message: validation.message,
        });
        return;
      }

      try {
        const supervision = await supervisionService.assignSupervisor(
          validation.data,
          payload.sub
        );

        sendJson(response, 201, {
          statusCode: 201,
          message: "Dosen pembimbing dan judul sementara berhasil ditetapkan.",
          data: { supervision },
        });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Gagal menetapkan pembimbing.";
        const isNotFound = message.includes("tidak ditemukan");
        const isConflict = message.includes("sudah memiliki");
        const isRoleInvalid =
          message.includes("tidak memiliki role") || message.includes("tidak berstatus aktif");
        const isDbDown = isDatabaseUnavailableError(err);

        const status = isNotFound
          ? 404
          : isConflict
            ? 409
            : isRoleInvalid
              ? 400
              : isDbDown
                ? 503
                : 500;
        sendJson(response, status, {
          statusCode: status,
          error: isNotFound
            ? "Not Found"
            : isConflict
              ? "Conflict"
              : isRoleInvalid
                ? "Bad Request"
                : isDbDown
                  ? "Service Unavailable"
                  : "Internal Server Error",
          message: isDbDown ? "Layanan database tidak tersedia saat ini." : message,
        });
      }
    } catch (parseError: unknown) {
      sendJson(response, 400, {
        statusCode: 400,
        error: "Bad Request",
        message: parseError instanceof Error ? parseError.message : "Request body tidak valid.",
      });
    }
  }

  /**
   * GET /api/admin/supervisions
   * Mengambil daftar seluruh relasi penetapan bimbingan (Admin only)
   */
  async listSupervisions(request: AuthenticatedRequest, response: ServerResponse): Promise<void> {
    const checkPermission = requirePermission(Permission.MANAGE_USERS);
    const payload = await checkPermission(request, response);
    if (!payload) return;

    try {
      const supervisions = await supervisionService.listSupervisions();
      sendJson(response, 200, {
        statusCode: 200,
        message: "Daftar bimbingan berhasil diambil.",
        data: { supervisions },
      });
    } catch (err: unknown) {
      console.error("[SupervisionController] Gagal mengambil daftar bimbingan:", err);
      sendServerOrDbError(
        response,
        err,
        "Terjadi kesalahan pada server saat mengambil data bimbingan."
      );
    }
  }

  /**
   * GET /api/admin/supervisions/compliance
   * Mengambil laporan validasi kelengkapan parameter wajib bimbingan seluruh mahasiswa (US-06)
   */
  async getComplianceReport(request: AuthenticatedRequest, response: ServerResponse): Promise<void> {
    const checkPermission = requirePermission(Permission.MANAGE_USERS);
    const payload = await checkPermission(request, response);
    if (!payload) return;

    try {
      const report = await supervisionService.getComplianceReport();
      sendJson(response, 200, {
        statusCode: 200,
        message: "Laporan kelayakan administrasi bimbingan berhasil diambil.",
        data: report,
      });
    } catch (err: unknown) {
      console.error("[SupervisionController] Gagal mengambil laporan kelayakan:", err);
      sendServerOrDbError(
        response,
        err,
        "Terjadi kesalahan pada server saat memvalidasi kelayakan bimbingan."
      );
    }
  }

  /**
   * GET /api/supervision-parameters & /api/admin/supervision-parameters
   * Mengambil parameter wajib bimbingan aktif (US-06)
   */
  async getSupervisionParameter(
    request: AuthenticatedRequest,
    response: ServerResponse
  ): Promise<void> {
    const payload = await requireAuth(request, response);
    if (!payload) return;

    try {
      const parameter = await supervisionService.getSupervisionParameter();
      sendJson(response, 200, {
        statusCode: 200,
        message: "Parameter wajib bimbingan berhasil diambil.",
        data: { parameter },
      });
    } catch (err: unknown) {
      console.error("[SupervisionController] Gagal mengambil parameter bimbingan:", err);
      sendServerOrDbError(
        response,
        err,
        "Terjadi kesalahan pada server saat mengambil parameter bimbingan."
      );
    }
  }

  /**
   * PATCH /api/admin/supervision-parameters
   * Mengatur parameter minimal bimbingan wajib dan kelengkapan logbook (Admin only - US-06)
   */
  async updateSupervisionParameter(
    request: AuthenticatedRequest,
    response: ServerResponse
  ): Promise<void> {
    const checkPermission = requirePermission(Permission.SYSTEM_CONFIGURE);
    const payload = await checkPermission(request, response);
    if (!payload) return;

    try {
      const body = await parseJsonBody(request);
      const validation = validateUpdateSupervisionParameterInput(body);

      if (!validation.valid || !validation.data) {
        sendJson(response, 400, {
          statusCode: 400,
          error: "Bad Request",
          message: validation.message,
        });
        return;
      }

      try {
        const parameter = await supervisionService.updateSupervisionParameter(
          validation.data,
          payload.sub
        );

        sendJson(response, 200, {
          statusCode: 200,
          message: "Parameter wajib bimbingan berhasil diperbarui.",
          data: { parameter },
        });
      } catch (err: unknown) {
        console.error("[SupervisionController] Gagal memperbarui parameter bimbingan:", err);
        sendServerOrDbError(
          response,
          err,
          "Terjadi kesalahan pada server saat menyimpan parameter bimbingan."
        );
      }
    } catch (parseError: unknown) {
      sendJson(response, 400, {
        statusCode: 400,
        error: "Bad Request",
        message: parseError instanceof Error ? parseError.message : "Request body tidak valid.",
      });
    }
  }

  /**
   * PATCH /api/admin/supervisions/:id/title
   * Memperbarui judul sementara tugas akhir (Admin only)
   */
  async updateThesisTitle(
    request: AuthenticatedRequest,
    response: ServerResponse,
    supervisionId: string
  ): Promise<void> {
    const checkPermission = requirePermission(Permission.MANAGE_USERS);
    const payload = await checkPermission(request, response);
    if (!payload) return;

    if (!isValidUuid(supervisionId)) {
      sendJson(response, 400, {
        statusCode: 400,
        error: "Bad Request",
        message: "Format ID bimbingan tidak valid (harus berupa UUID).",
      });
      return;
    }

    try {
      const body = await parseJsonBody(request);
      const validation = validateUpdateThesisTitleInput(body);

      if (!validation.valid || !validation.data) {
        sendJson(response, 400, {
          statusCode: 400,
          error: "Bad Request",
          message: validation.message,
        });
        return;
      }

      try {
        const updated = await supervisionService.updateThesisTitle(
          supervisionId,
          validation.data,
          payload.sub
        );

        sendJson(response, 200, {
          statusCode: 200,
          message: "Judul tugas akhir berhasil diperbarui.",
          data: { supervision: updated },
        });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Gagal memperbarui judul.";
        const isNotFound = message.includes("tidak ditemukan");
        const isUuidErr = isInvalidUuidPrismaError(err);
        const isDbDown = isDatabaseUnavailableError(err);
        const status = isUuidErr ? 400 : isNotFound ? 404 : isDbDown ? 503 : 500;
        sendJson(response, status, {
          statusCode: status,
          error: isUuidErr
            ? "Bad Request"
            : isNotFound
              ? "Not Found"
              : isDbDown
                ? "Service Unavailable"
                : "Internal Server Error",
          message: isUuidErr ? "Format ID bimbingan tidak valid." : message,
        });
      }
    } catch (parseError: unknown) {
      sendJson(response, 400, {
        statusCode: 400,
        error: "Bad Request",
        message: parseError instanceof Error ? parseError.message : "Request body tidak valid.",
      });
    }
  }

  /**
   * GET /api/student/supervision
   * Portal Mahasiswa: Mengambil data bimbingan resmi, judul sementara, dan status kelayakan administrasi (US-06)
   */
  async getMyStudentSupervision(
    request: AuthenticatedRequest,
    response: ServerResponse
  ): Promise<void> {
    const checkRole = requireRole([UserRole.STUDENT, UserRole.ADMIN]);
    const payload = await checkRole(request, response);
    if (!payload) return;

    try {
      const [supervision, parameters] = await Promise.all([
        supervisionService.getSupervisionByStudentId(payload.sub),
        supervisionService.getSupervisionParameter(),
      ]);

      sendJson(response, 200, {
        statusCode: 200,
        message: "Data bimbingan mahasiswa berhasil diambil.",
        data: {
          scope: "STUDENT",
          studentId: payload.sub,
          supervision: supervision ?? null,
          parameters,
          eligibility: supervision?.eligibility ?? null,
        },
      });
    } catch (err: unknown) {
      console.error("[SupervisionController] Gagal mengambil bimbingan mahasiswa:", err);
      sendServerOrDbError(
        response,
        err,
        "Terjadi kesalahan pada server saat mengambil data bimbingan mahasiswa."
      );
    }
  }

  /**
   * GET /api/lecturer/students
   * Portal Dosen: Mengambil daftar mahasiswa bimbingan resmi beserta status kelayakan administrasi (US-06)
   */
  async getMyLecturerStudents(
    request: AuthenticatedRequest,
    response: ServerResponse
  ): Promise<void> {
    const checkRole = requireRole([UserRole.SUPERVISOR, UserRole.ADMIN]);
    const payload = await checkRole(request, response);
    if (!payload) return;

    try {
      const [supervisions, parameters] = await Promise.all([
        supervisionService.getSupervisionsBySupervisorId(payload.sub),
        supervisionService.getSupervisionParameter(),
      ]);

      const eligibleCount = supervisions.filter((item) => item.eligibility?.eligible).length;

      sendJson(response, 200, {
        statusCode: 200,
        message: "Daftar mahasiswa bimbingan berhasil diambil.",
        data: {
          scope: "SUPERVISOR",
          supervisorId: payload.sub,
          totalStudents: supervisions.length,
          eligibleCount,
          notEligibleCount: supervisions.length - eligibleCount,
          parameters,
          supervisions,
        },
      });
    } catch (err: unknown) {
      console.error("[SupervisionController] Gagal mengambil mahasiswa bimbingan dosen:", err);
      sendServerOrDbError(
        response,
        err,
        "Terjadi kesalahan pada server saat mengambil daftar mahasiswa bimbingan."
      );
    }
  }

  /**
   * GET /api/supervisions/:id
   * Pemeriksaan data bimbingan spesifik dengan isolasi data (NFR-01)
   */
  async getSupervisionById(
    request: AuthenticatedRequest,
    response: ServerResponse,
    supervisionId: string
  ): Promise<void> {
    const checkAuth = requireRole([UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.STUDENT]);
    const payload = await checkAuth(request, response);
    if (!payload) return;

    if (!isValidUuid(supervisionId)) {
      sendJson(response, 400, {
        statusCode: 400,
        error: "Bad Request",
        message: "Format ID bimbingan tidak valid (harus berupa UUID).",
      });
      return;
    }

    try {
      const canAccess = await authorizationService.canAccessSupervision(payload, supervisionId);
      if (!canAccess) {
        sendJson(response, 403, {
          statusCode: 403,
          error: "Forbidden",
          message: "Akses ditolak: Anda tidak memiliki wewenang untuk melihat data bimbingan ini.",
        });
        return;
      }

      const supervision = await supervisionService.getSupervisionById(supervisionId);
      if (!supervision) {
        sendJson(response, 404, {
          statusCode: 404,
          error: "Not Found",
          message: "Data bimbingan tidak ditemukan.",
        });
        return;
      }

      sendJson(response, 200, {
        statusCode: 200,
        message: "Data bimbingan berhasil diambil.",
        data: { supervision },
      });
    } catch (err: unknown) {
      console.error("[SupervisionController] Gagal mengambil bimbingan:", err);
      if (isInvalidUuidPrismaError(err)) {
        sendJson(response, 400, {
          statusCode: 400,
          error: "Bad Request",
          message: "Format ID bimbingan tidak valid (harus berupa UUID).",
        });
        return;
      }
      sendServerOrDbError(response, err, "Terjadi kesalahan pada server.");
    }
  }
}

export const supervisionController = new SupervisionController();
