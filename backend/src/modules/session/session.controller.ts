import type { ServerResponse } from "node:http";
import { UserRole } from "@prisma/client";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import { requireRole } from "../../middleware/auth.middleware.js";
import { parseJsonBody, sendJson } from "../../utils/response.js";
import { isValidUuid } from "../../utils/validation.js";
import type { TokenPayload } from "../auth/auth.service.js";
import { SessionError, sessionService } from "./session.service.js";
import {
  validateCreateSessionNoteInput,
  validateSessionReviewInput,
  validateUpdateSessionNoteInput,
} from "./session.validation.js";

type Operation = () => Promise<unknown>;

export class SessionController {
  private async authorize(
    request: AuthenticatedRequest,
    response: ServerResponse,
    role: UserRole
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
      if (error instanceof SessionError) {
        const errorName =
          error.statusCode === 403
            ? "Forbidden"
            : error.statusCode === 404
              ? "Not Found"
              : error.statusCode === 409
                ? "Conflict"
                : "Bad Request";
        sendJson(response, error.statusCode, {
          statusCode: error.statusCode,
          error: errorName,
          message: error.message,
        });
        return;
      }
      console.error("[SessionController] Operasi catatan sesi gagal:", error);
      sendJson(response, 500, {
        statusCode: 500,
        error: "Internal Server Error",
        message: "Terjadi kesalahan pada server saat memproses catatan sesi.",
      });
    }
  }

  private async readBody(
    request: AuthenticatedRequest,
    response: ServerResponse
  ): Promise<unknown | null> {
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

  async createStudentSession(
    request: AuthenticatedRequest,
    response: ServerResponse
  ): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.STUDENT);
    if (!actor) return;
    const body = await this.readBody(request, response);
    if (body === null) return;
    const validation = validateCreateSessionNoteInput(body);
    if (!validation.valid || !validation.data) {
      this.sendValidationError(response, validation.message ?? "Catatan sesi tidak valid.");
      return;
    }
    await this.execute(
      response,
      () => sessionService.createStudentSession(actor.sub, validation.data!),
      "Catatan hasil bimbingan berhasil dikirim.",
      201
    );
  }

  async updateStudentSession(
    request: AuthenticatedRequest,
    response: ServerResponse,
    sessionId: string
  ): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.STUDENT);
    if (!actor) return;
    if (!isValidUuid(sessionId)) {
      this.sendValidationError(response, "ID sesi harus berupa UUID yang valid.");
      return;
    }
    const body = await this.readBody(request, response);
    if (body === null) return;
    const validation = validateUpdateSessionNoteInput(body);
    if (!validation.valid || !validation.data) {
      this.sendValidationError(response, validation.message ?? "Catatan sesi tidak valid.");
      return;
    }
    await this.execute(
      response,
      () => sessionService.updateStudentSession(actor.sub, sessionId, validation.data!),
      "Catatan hasil bimbingan berhasil dikirim ulang."
    );
  }

  async listStudentSessions(
    request: AuthenticatedRequest,
    response: ServerResponse
  ): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.STUDENT);
    if (!actor) return;
    await this.execute(
      response,
      () => sessionService.listStudentSessions(actor.sub),
      "Riwayat catatan bimbingan berhasil diambil."
    );
  }

  async listStudentSessionsForSupervisor(
    request: AuthenticatedRequest,
    response: ServerResponse,
    studentId: string
  ): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.SUPERVISOR);
    if (!actor) return;
    if (!isValidUuid(studentId)) {
      this.sendValidationError(response, "ID mahasiswa harus berupa UUID yang valid.");
      return;
    }
    await this.execute(
      response,
      () => sessionService.listStudentSessionsForSupervisor(actor.sub, studentId),
      "Riwayat catatan bimbingan mahasiswa berhasil diambil."
    );
  }

  async reviewSession(
    request: AuthenticatedRequest,
    response: ServerResponse,
    sessionId: string
  ): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.SUPERVISOR);
    if (!actor) return;
    if (!isValidUuid(sessionId)) {
      this.sendValidationError(response, "ID sesi harus berupa UUID yang valid.");
      return;
    }
    const body = await this.readBody(request, response);
    if (body === null) return;
    const validation = validateSessionReviewInput(body);
    if (!validation.valid || !validation.data) {
      this.sendValidationError(response, validation.message ?? "Keputusan verifikasi tidak valid.");
      return;
    }
    await this.execute(
      response,
      () => sessionService.reviewSession(actor.sub, sessionId, validation.data!),
      "Catatan bimbingan berhasil ditinjau."
    );
  }

  async exportStudentLogbook(
    request: AuthenticatedRequest,
    response: ServerResponse
  ): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.STUDENT);
    if (!actor) return;
    try {
      const pdf = await sessionService.exportStudentLogbook(actor.sub);
      response.writeHead(200, {
        "Content-Type": "application/pdf",
        "Content-Length": pdf.length,
        "Content-Disposition": 'attachment; filename="sita-logbook.pdf"',
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      });
      response.end(pdf);
    } catch (error: unknown) {
      if (error instanceof SessionError) {
        sendJson(response, error.statusCode, {
          statusCode: error.statusCode,
          error: error.statusCode === 404 ? "Not Found" : "Bad Request",
          message: error.message,
        });
        return;
      }
      console.error("[SessionController] Ekspor logbook gagal:", error);
      sendJson(response, 500, {
        statusCode: 500,
        error: "Internal Server Error",
        message: "Terjadi kesalahan pada server saat mengekspor logbook.",
      });
    }
  }
}

export const sessionController = new SessionController();
