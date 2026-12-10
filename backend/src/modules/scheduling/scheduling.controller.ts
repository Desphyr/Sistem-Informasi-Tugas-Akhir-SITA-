import type { ServerResponse } from "node:http";
import { UserRole } from "@prisma/client";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import { requireRole } from "../../middleware/auth.middleware.js";
import { parseJsonBody, sendJson } from "../../utils/response.js";
import type { TokenPayload } from "../auth/auth.service.js";
import { schedulingService, SchedulingError } from "./scheduling.service.js";
import {
  validateCreateScheduleRequestInput,
  validateRespondScheduleRequestInput,
  validateScheduleStatus,
  validateTargetDateInput,
  validateTimeRangeInput,
  validateUpdateTargetDateInput,
  validateUuid,
} from "./scheduling.validation.js";

type Operation = () => Promise<unknown>;

export class SchedulingController {
  private async authorize(
    request: AuthenticatedRequest,
    response: ServerResponse,
    role: UserRole | UserRole[]
  ): Promise<TokenPayload | null> {
    return requireRole(role)(request, response);
  }

  private async execute(
    response: ServerResponse,
    operation: Operation,
    message: string,
    statusCode = 200
  ): Promise<void> {
    try {
      const data = await operation();
      sendJson(response, statusCode, { statusCode, message, data });
    } catch (error: unknown) {
      if (error instanceof SchedulingError) {
        sendJson(response, error.statusCode, {
          statusCode: error.statusCode,
          error:
            error.statusCode === 404
              ? "Not Found"
              : error.statusCode === 409
                ? "Conflict"
                : error.statusCode === 403
                  ? "Forbidden"
                  : "Bad Request",
          message: error.message,
        });
        return;
      }
      console.error("[SchedulingController] Operasi penjadwalan gagal:", error);
      sendJson(response, 500, {
        statusCode: 500,
        error: "Internal Server Error",
        message: "Terjadi kesalahan pada server saat memproses penjadwalan.",
      });
    }
  }

  private async readBody(request: AuthenticatedRequest, response: ServerResponse): Promise<unknown | null> {
    try {
      return await parseJsonBody(request);
    } catch (error: unknown) {
      sendJson(response, 400, {
        statusCode: 400,
        error: "Bad Request",
        message: error instanceof Error ? error.message : "Request body tidak valid.",
      });
      return null;
    }
  }

  private sendValidationError(response: ServerResponse, message: string): void {
    sendJson(response, 400, { statusCode: 400, error: "Bad Request", message });
  }

  private validatePathId(response: ServerResponse, id: string): boolean {
    if (validateUuid(id)) {
      return true;
    }
    this.sendValidationError(response, "ID resource harus berupa UUID yang valid.");
    return false;
  }

  async listSupervisorAvailability(request: AuthenticatedRequest, response: ServerResponse): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.SUPERVISOR);
    if (!actor) return;
    await this.execute(
      response,
      () => schedulingService.listSupervisorAvailability(actor.sub),
      "Daftar slot ketersediaan berhasil diambil."
    );
  }

  async listStudentAvailability(request: AuthenticatedRequest, response: ServerResponse): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.STUDENT);
    if (!actor) return;
    await this.execute(
      response,
      () => schedulingService.listStudentAvailability(actor.sub),
      "Slot dosen pembimbing yang tersedia berhasil diambil."
    );
  }

  async createAvailability(request: AuthenticatedRequest, response: ServerResponse): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.SUPERVISOR);
    if (!actor) return;
    const body = await this.readBody(request, response);
    if (body === null) return;
    const validation = validateTimeRangeInput(body);
    if (!validation.valid || !validation.data) {
      this.sendValidationError(response, validation.message ?? "Slot ketersediaan tidak valid.");
      return;
    }
    await this.execute(
      response,
      () => schedulingService.createAvailability(actor.sub, validation.data!),
      "Slot ketersediaan berhasil dibuat.",
      201
    );
  }

  async updateAvailability(
    request: AuthenticatedRequest,
    response: ServerResponse,
    id: string
  ): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.SUPERVISOR);
    if (!actor) return;
    if (!this.validatePathId(response, id)) return;
    const body = await this.readBody(request, response);
    if (body === null) return;
    const validation = validateTimeRangeInput(body);
    if (!validation.valid || !validation.data) {
      this.sendValidationError(response, validation.message ?? "Slot ketersediaan tidak valid.");
      return;
    }
    await this.execute(
      response,
      () => schedulingService.updateAvailability(actor.sub, id, validation.data!),
      "Slot ketersediaan berhasil diperbarui."
    );
  }

  async deleteAvailability(
    request: AuthenticatedRequest,
    response: ServerResponse,
    id: string
  ): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.SUPERVISOR);
    if (!actor) return;
    if (!this.validatePathId(response, id)) return;
    await this.execute(
      response,
      async () => {
        await schedulingService.deleteAvailability(actor.sub, id);
        return {};
      },
      "Slot ketersediaan berhasil dihapus."
    );
  }

  async createScheduleRequest(request: AuthenticatedRequest, response: ServerResponse): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.STUDENT);
    if (!actor) return;
    const body = await this.readBody(request, response);
    if (body === null) return;
    const validation = validateCreateScheduleRequestInput(body);
    if (!validation.valid || !validation.data) {
      this.sendValidationError(response, validation.message ?? "Pengajuan jadwal tidak valid.");
      return;
    }
    await this.execute(
      response,
      () => schedulingService.createScheduleRequest(actor.sub, validation.data!),
      "Pengajuan jadwal bimbingan berhasil dikirim.",
      201
    );
  }

  async listStudentScheduleRequests(request: AuthenticatedRequest, response: ServerResponse): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.STUDENT);
    if (!actor) return;
    await this.execute(
      response,
      () => schedulingService.listStudentScheduleRequests(actor.sub),
      "Riwayat pengajuan jadwal berhasil diambil."
    );
  }

  async listSupervisorScheduleRequests(request: AuthenticatedRequest, response: ServerResponse): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.SUPERVISOR);
    if (!actor) return;
    const url = new URL(request.url ?? "/", "http://localhost");
    const validation = validateScheduleStatus(url.searchParams.get("status"));
    if (!validation.valid) {
      this.sendValidationError(response, validation.message ?? "Filter status tidak valid.");
      return;
    }
    await this.execute(
      response,
      () => schedulingService.listSupervisorScheduleRequests(actor.sub, validation.data),
      "Pengajuan jadwal mahasiswa berhasil diambil."
    );
  }

  async respondScheduleRequest(
    request: AuthenticatedRequest,
    response: ServerResponse,
    id: string
  ): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.SUPERVISOR);
    if (!actor) return;
    if (!this.validatePathId(response, id)) return;
    const body = await this.readBody(request, response);
    if (body === null) return;
    const validation = validateRespondScheduleRequestInput(body);
    if (!validation.valid || !validation.data) {
      this.sendValidationError(response, validation.message ?? "Keputusan jadwal tidak valid.");
      return;
    }
    await this.execute(
      response,
      () => schedulingService.respondScheduleRequest(actor.sub, id, validation.data!),
      "Keputusan jadwal berhasil disimpan."
    );
  }

  async acceptReschedule(
    request: AuthenticatedRequest,
    response: ServerResponse,
    id: string
  ): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.STUDENT);
    if (!actor) return;
    if (!this.validatePathId(response, id)) return;
    await this.execute(
      response,
      () => schedulingService.acceptReschedule(actor.sub, id),
      "Usulan waktu alternatif berhasil diterima."
    );
  }

  async declineReschedule(
    request: AuthenticatedRequest,
    response: ServerResponse,
    id: string
  ): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.STUDENT);
    if (!actor) return;
    if (!this.validatePathId(response, id)) return;
    await this.execute(
      response,
      () => schedulingService.declineReschedule(actor.sub, id),
      "Usulan waktu alternatif berhasil ditolak."
    );
  }

  async listTargetDates(request: AuthenticatedRequest, response: ServerResponse): Promise<void> {
    const actor = await this.authorize(
      request,
      response,
      [UserRole.STUDENT, UserRole.SUPERVISOR]
    );
    if (!actor) return;
    const url = new URL(request.url ?? "/", "http://localhost");
    const supervisionId = url.searchParams.get("supervisionId") ?? undefined;
    if (supervisionId && !this.validatePathId(response, supervisionId)) return;
    await this.execute(
      response,
      () => schedulingService.listTargetDates(actor, supervisionId),
      "Target bimbingan berhasil diambil."
    );
  }

  async createTargetDate(request: AuthenticatedRequest, response: ServerResponse): Promise<void> {
    const actor = await this.authorize(
      request,
      response,
      [UserRole.STUDENT, UserRole.SUPERVISOR]
    );
    if (!actor) return;
    const body = await this.readBody(request, response);
    if (body === null) return;
    const validation = validateTargetDateInput(body, actor.role === UserRole.SUPERVISOR);
    if (!validation.valid || !validation.data) {
      this.sendValidationError(response, validation.message ?? "Target bimbingan tidak valid.");
      return;
    }
    await this.execute(
      response,
      () => schedulingService.createTargetDate(actor, validation.data!),
      "Target bimbingan berhasil dibuat.",
      201
    );
  }

  async updateTargetDate(
    request: AuthenticatedRequest,
    response: ServerResponse,
    id: string
  ): Promise<void> {
    const actor = await this.authorize(
      request,
      response,
      [UserRole.STUDENT, UserRole.SUPERVISOR]
    );
    if (!actor) return;
    if (!this.validatePathId(response, id)) return;
    const body = await this.readBody(request, response);
    if (body === null) return;
    const validation = validateUpdateTargetDateInput(body);
    if (!validation.valid || !validation.data) {
      this.sendValidationError(response, validation.message ?? "Target bimbingan tidak valid.");
      return;
    }
    await this.execute(
      response,
      () => schedulingService.updateTargetDate(actor, id, validation.data!),
      "Target bimbingan berhasil diperbarui."
    );
  }

  async completeTargetDate(
    request: AuthenticatedRequest,
    response: ServerResponse,
    id: string
  ): Promise<void> {
    const actor = await this.authorize(
      request,
      response,
      [UserRole.STUDENT, UserRole.SUPERVISOR]
    );
    if (!actor) return;
    if (!this.validatePathId(response, id)) return;
    await this.execute(
      response,
      () => schedulingService.completeTargetDate(actor, id),
      "Target bimbingan berhasil diselesaikan."
    );
  }

  async deleteTargetDate(
    request: AuthenticatedRequest,
    response: ServerResponse,
    id: string
  ): Promise<void> {
    const actor = await this.authorize(
      request,
      response,
      [UserRole.STUDENT, UserRole.SUPERVISOR]
    );
    if (!actor) return;
    if (!this.validatePathId(response, id)) return;
    await this.execute(
      response,
      async () => {
        await schedulingService.deleteTargetDate(actor, id);
        return {};
      },
      "Target bimbingan berhasil dihapus."
    );
  }

  async listNotifications(request: AuthenticatedRequest, response: ServerResponse): Promise<void> {
    const actor = await this.authorize(
      request,
      response,
      [UserRole.STUDENT, UserRole.SUPERVISOR]
    );
    if (!actor) return;
    await this.execute(
      response,
      () => schedulingService.listNotifications(actor.sub),
      "Notifikasi aktif berhasil diambil."
    );
  }

  async markNotificationRead(
    request: AuthenticatedRequest,
    response: ServerResponse,
    id: string
  ): Promise<void> {
    const actor = await this.authorize(
      request,
      response,
      [UserRole.STUDENT, UserRole.SUPERVISOR]
    );
    if (!actor) return;
    if (!this.validatePathId(response, id)) return;
    await this.execute(
      response,
      () => schedulingService.markNotificationRead(actor.sub, id),
      "Notifikasi berhasil ditandai telah dibaca."
    );
  }
}

export const schedulingController = new SchedulingController();
