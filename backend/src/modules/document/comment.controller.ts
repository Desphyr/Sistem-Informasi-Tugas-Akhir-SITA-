import type { ServerResponse } from "node:http";
import { UserRole } from "@prisma/client";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import { requireRole } from "../../middleware/auth.middleware.js";
import { parseJsonBody, sendJson } from "../../utils/response.js";
import { isValidUuid } from "../../utils/validation.js";
import type { TokenPayload } from "../auth/auth.service.js";
import { DocumentError } from "./document.validation.js";
import { validateCreateDocumentCommentInput } from "./comment.validation.js";
import { documentCommentService } from "./comment.service.js";

export class DocumentCommentController {
  private async authorize(
    request: AuthenticatedRequest,
    response: ServerResponse
  ): Promise<TokenPayload | null> {
    return requireRole([UserRole.STUDENT, UserRole.SUPERVISOR])(request, response);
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
      if (error instanceof DocumentError) {
        sendJson(response, error.statusCode, {
          statusCode: error.statusCode,
          error: error.statusCode === 403 ? "Forbidden" : error.statusCode === 404 ? "Not Found" :
            error.statusCode === 409 ? "Conflict" : "Bad Request",
          message: error.message,
        });
        return;
      }
      console.error("[DocumentCommentController] Operasi komentar gagal:", error);
      sendJson(response, 500, {
        statusCode: 500,
        error: "Internal Server Error",
        message: "Terjadi kesalahan pada server saat memproses komentar.",
      });
    }
  }

  async list(request: AuthenticatedRequest, response: ServerResponse, documentId: string): Promise<void> {
    const actor = await this.authorize(request, response);
    if (!actor) return;
    if (!isValidUuid(documentId)) {
      await this.execute(response, async () => {
        throw new DocumentError(400, "ID dokumen harus berupa UUID yang valid.");
      }, "Permintaan tidak valid.");
      return;
    }
    await this.execute(
      response,
      () => documentCommentService.list(documentId, actor),
      "Komentar dokumen berhasil diambil."
    );
  }

  async create(request: AuthenticatedRequest, response: ServerResponse, documentId: string): Promise<void> {
    const actor = await this.authorize(request, response);
    if (!actor) return;
    if (!isValidUuid(documentId)) {
      await this.execute(response, async () => {
        throw new DocumentError(400, "ID dokumen harus berupa UUID yang valid.");
      }, "Permintaan tidak valid.");
      return;
    }
    let body: unknown;
    try {
      body = await parseJsonBody(request);
    } catch (error: unknown) {
      sendJson(response, 400, {
        statusCode: 400,
        error: "Bad Request",
        message: error instanceof Error ? error.message : "Request body tidak valid.",
      });
      return;
    }
    const validation = validateCreateDocumentCommentInput(body);
    if (!validation.valid) {
      sendJson(response, 400, { statusCode: 400, error: "Bad Request", message: validation.message });
      return;
    }
    await this.execute(
      response,
      () => documentCommentService.create(documentId, actor, validation.data),
      "Komentar dokumen berhasil ditambahkan.",
      201
    );
  }
}

export const documentCommentController = new DocumentCommentController();
