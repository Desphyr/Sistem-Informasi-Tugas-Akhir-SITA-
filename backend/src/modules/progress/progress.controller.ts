import type { ServerResponse } from "node:http";
import { UserRole } from "@prisma/client";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import { requireRole } from "../../middleware/auth.middleware.js";
import { sendJson } from "../../utils/response.js";
import { isValidUuid } from "../../utils/validation.js";
import { ProgressError, progressService } from "./progress.service.js";

export class ProgressController {
  private async execute(
    response: ServerResponse,
    operation: () => Promise<unknown>,
    message: string
  ): Promise<void> {
    try {
      const data = await operation();
      sendJson(response, 200, { statusCode: 200, message, data });
    } catch (error: unknown) {
      if (error instanceof ProgressError) {
        sendJson(response, error.statusCode, {
          statusCode: error.statusCode,
          error: error.statusCode === 403 ? "Forbidden" : error.statusCode === 404 ? "Not Found" : "Bad Request",
          message: error.message,
        });
        return;
      }
      console.error("[ProgressController] Agregasi progres gagal:", error);
      sendJson(response, 500, {
        statusCode: 500,
        error: "Internal Server Error",
        message: "Terjadi kesalahan pada server saat mengambil progres tugas akhir.",
      });
    }
  }

  async studentTimeline(request: AuthenticatedRequest, response: ServerResponse): Promise<void> {
    const actor = await requireRole(UserRole.STUDENT)(request, response);
    if (!actor) return;
    await this.execute(
      response,
      () => progressService.getStudentTimeline(actor.sub),
      "Timeline progres tugas akhir berhasil diambil."
    );
  }

  async supervisorTimeline(
    request: AuthenticatedRequest,
    response: ServerResponse,
    studentId: string
  ): Promise<void> {
    const actor = await requireRole(UserRole.SUPERVISOR)(request, response);
    if (!actor) return;
    if (!isValidUuid(studentId)) {
      await this.execute(response, async () => {
        throw new ProgressError(400, "ID mahasiswa harus berupa UUID yang valid.");
      }, "Permintaan tidak valid.");
      return;
    }
    await this.execute(
      response,
      () => progressService.getSupervisorStudentTimeline(actor.sub, studentId),
      "Timeline progres mahasiswa berhasil diambil."
    );
  }

  async adminTimelines(request: AuthenticatedRequest, response: ServerResponse): Promise<void> {
    const actor = await requireRole(UserRole.ADMIN)(request, response);
    if (!actor) return;
    await this.execute(
      response,
      () => progressService.getAdminTimelines(),
      "Ringkasan timeline seluruh bimbingan berhasil diambil."
    );
  }
}

export const progressController = new ProgressController();
