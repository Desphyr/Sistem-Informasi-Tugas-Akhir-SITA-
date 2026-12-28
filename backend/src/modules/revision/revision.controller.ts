import type { ServerResponse } from "node:http";
import { UserRole } from "@prisma/client";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import { requireRole } from "../../middleware/auth.middleware.js";
import { parseJsonBody, sendJson } from "../../utils/response.js";
import { isValidUuid } from "../../utils/validation.js";
import type { TokenPayload } from "../auth/auth.service.js";
import { RevisionError, revisionService } from "./revision.service.js";
import {
  validateCreateRevisionInput,
  validateUpdateRevisionStatusInput,
} from "./revision.validation.js";

export class RevisionController {
  private async authorize(
    request: AuthenticatedRequest,
    response: ServerResponse,
    roles: UserRole | UserRole[]
  ): Promise<TokenPayload | null> {
    return requireRole(roles)(request, response);
  }

  private async execute(
    response: ServerResponse,
    operation: () => Promise<unknown>,
    message: string,
    statusCode = 200
  ): Promise<void> {
    try {
      const data = await operation();
      sendJson(response, statusCode, { statusCode, message, data });
    } catch (error: unknown) {
      if (error instanceof RevisionError) {
        sendJson(response, error.statusCode, {
          statusCode: error.statusCode,
          error: error.statusCode === 403 ? "Forbidden" : error.statusCode === 404 ? "Not Found" :
            error.statusCode === 409 ? "Conflict" : "Bad Request",
          message: error.message,
        });
        return;
      }
      console.error("[RevisionController] Operasi revisi gagal:", error);
      sendJson(response, 500, {
        statusCode: 500,
        error: "Internal Server Error",
        message: "Terjadi kesalahan pada server saat memproses revisi.",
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

  async listStudent(request: AuthenticatedRequest, response: ServerResponse): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.STUDENT);
    if (!actor) return;
    await this.execute(
      response,
      () => revisionService.listForStudent(actor.sub),
      "Daftar revisi berhasil diambil."
    );
  }

  async listForSupervisor(
    request: AuthenticatedRequest,
    response: ServerResponse,
    studentId: string
  ): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.SUPERVISOR);
    if (!actor) return;
    if (!isValidUuid(studentId)) {
      await this.execute(response, async () => {
        throw new RevisionError(400, "ID mahasiswa harus berupa UUID yang valid.");
      }, "Permintaan tidak valid.");
      return;
    }
    await this.execute(
      response,
      () => revisionService.listForSupervisor(actor.sub, studentId),
      "Daftar revisi mahasiswa berhasil diambil."
    );
  }

  async createForStudent(
    request: AuthenticatedRequest,
    response: ServerResponse,
    studentId: string
  ): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.SUPERVISOR);
    if (!actor) return;
    if (!isValidUuid(studentId)) {
      await this.execute(response, async () => {
        throw new RevisionError(400, "ID mahasiswa harus berupa UUID yang valid.");
      }, "Permintaan tidak valid.");
      return;
    }
    const body = await this.readBody(request, response);
    if (body === null) return;
    const validation = validateCreateRevisionInput(body);
    if (!validation.valid) {
      sendJson(response, 400, { statusCode: 400, error: "Bad Request", message: validation.message });
      return;
    }
    await this.execute(
      response,
      () => revisionService.create(actor.sub, studentId, validation.data),
      "Butir revisi berhasil dibuat.",
      201
    );
  }

  async updateStatus(
    request: AuthenticatedRequest,
    response: ServerResponse,
    revisionId: string
  ): Promise<void> {
    const actor = await this.authorize(
      request,
      response,
      [UserRole.STUDENT, UserRole.SUPERVISOR]
    );
    if (!actor) return;
    if (!isValidUuid(revisionId)) {
      await this.execute(response, async () => {
        throw new RevisionError(400, "ID revisi harus berupa UUID yang valid.");
      }, "Permintaan tidak valid.");
      return;
    }
    const body = await this.readBody(request, response);
    if (body === null) return;
    const validation = validateUpdateRevisionStatusInput(body);
    if (!validation.valid) {
      sendJson(response, 400, { statusCode: 400, error: "Bad Request", message: validation.message });
      return;
    }
    await this.execute(
      response,
      () => revisionService.updateStatus(actor, revisionId, validation.data),
      "Status revisi berhasil diperbarui."
    );
  }
}

export const revisionController = new RevisionController();
