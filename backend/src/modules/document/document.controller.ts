import Busboy from "busboy";
import type { ServerResponse } from "node:http";
import { UserRole } from "@prisma/client";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import { requireRole } from "../../middleware/auth.middleware.js";
import { config } from "../../config/env.js";
import { sendJson } from "../../utils/response.js";
import { isValidUuid } from "../../utils/validation.js";
import type { TokenPayload } from "../auth/auth.service.js";
import { DocumentError, validateDocumentUploadFields, validateUploadFile } from "./document.validation.js";
import type { UploadedFile } from "./document.validation.js";
import { documentService } from "./document.service.js";

interface MultipartUpload {
  fields: Record<string, string>;
  file: UploadedFile;
}

function safeDownloadName(fileName: string): string {
  return fileName
    .replace(/[\r\n"\\]/g, "_")
    .replace(/[^\x20-\x7e]/g, "_")
    .slice(0, 180);
}

function encodeDownloadName(fileName: string): string {
  return encodeURIComponent(fileName).replace(/['()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function readMultipart(request: AuthenticatedRequest): Promise<MultipartUpload> {
  const contentType = request.headers["content-type"];
  if (typeof contentType !== "string" || !/^multipart\/form-data;\s*boundary=/i.test(contentType)) {
    return Promise.reject(new DocumentError(400, "Request harus menggunakan multipart/form-data."));
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    let parsedFile: UploadedFile | null = null;
    const fields: Record<string, string> = {};
    let parser: ReturnType<typeof Busboy>;
    try {
      parser = Busboy({
        headers: request.headers,
        limits: {
          files: 1,
          fields: 2,
          fieldSize: 128,
          fileSize: config.uploadMaxSizeBytes,
          parts: 3,
        },
      });
    } catch {
      reject(new DocumentError(400, "Format multipart/form-data tidak valid."));
      return;
    }

    const fail = (error: DocumentError): void => {
      if (settled) return;
      settled = true;
      request.unpipe(parser);
      request.resume();
      reject(error);
    };

    parser.on("field", (name, value, info) => {
      if (info.valueTruncated) {
        fail(new DocumentError(400, "Field form upload terlalu panjang."));
        return;
      }
      fields[name] = value;
    });

    parser.on("file", (name, stream, info) => {
      const chunks: Buffer[] = [];
      const uploadedName = info.filename;
      if (name !== "file" || !uploadedName) {
        fail(new DocumentError(400, "Form harus berisi satu file pada field 'file'."));
        stream.resume();
        return;
      }

      stream.on("data", (chunk: Buffer) => chunks.push(chunk));
      stream.on("limit", () => {
        fail(new DocumentError(413, `Ukuran file melebihi batas ${config.uploadMaxSizeBytes} byte.`));
      });
      stream.on("error", () => {
        fail(new DocumentError(400, "File upload tidak dapat dibaca."));
      });
      stream.on("end", () => {
        const fileName = uploadedName
          .replace(/[\\/\u0000-\u001f\u007f]/g, "_")
          .trim()
          .slice(0, 255);
        parsedFile = {
          fileName,
          mimeType: info.mimeType.toLowerCase(),
          bytes: Buffer.concat(chunks),
        };
      });
    });

    parser.on("filesLimit", () => fail(new DocumentError(400, "Hanya satu file boleh diunggah.")));
    parser.on("fieldsLimit", () => fail(new DocumentError(400, "Terlalu banyak field pada form upload.")));
    parser.on("partsLimit", () => fail(new DocumentError(400, "Terlalu banyak bagian pada form upload.")));
    parser.on("error", () => fail(new DocumentError(400, "Format multipart/form-data tidak valid.")));
    parser.on("close", () => {
      if (settled) return;
      if (!parsedFile) {
        fail(new DocumentError(400, "File upload wajib diisi."));
        return;
      }
      settled = true;
      resolve({ fields, file: parsedFile });
    });
    request.on("error", () => fail(new DocumentError(400, "Request upload terputus.")));
    request.pipe(parser);
  });
}

export class DocumentController {
  private async authorize(
    request: AuthenticatedRequest,
    response: ServerResponse,
    role: Parameters<typeof requireRole>[0]
  ): Promise<TokenPayload | null> {
    return requireRole(role)(request, response);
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
          error:
            error.statusCode === 403
              ? "Forbidden"
              : error.statusCode === 404
                ? "Not Found"
                : error.statusCode === 409
                  ? "Conflict"
                  : error.statusCode === 413
                    ? "Payload Too Large"
                    : error.statusCode === 503
                      ? "Service Unavailable"
                      : error.statusCode === 502
                        ? "Bad Gateway"
                        : error.statusCode === 500
                          ? "Internal Server Error"
                          : "Bad Request",
          message: error.message,
        });
        return;
      }
      console.error("[DocumentController] Operasi dokumen gagal:", error);
      sendJson(response, 500, {
        statusCode: 500,
        error: "Internal Server Error",
        message: "Terjadi kesalahan pada server saat memproses dokumen.",
      });
    }
  }

  async uploadStudentDocument(
    request: AuthenticatedRequest,
    response: ServerResponse
  ): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.STUDENT);
    if (!actor) return;
    try {
      const multipart = await readMultipart(request);
      const fields = validateDocumentUploadFields(multipart.fields);
      validateUploadFile(multipart.file, config.uploadMaxSizeBytes);
      if (multipart.file.bytes.length > config.uploadMaxSizeBytes) {
        throw new DocumentError(413, "Ukuran file melampaui batas upload.");
      }
      await this.execute(
        response,
        () => documentService.upload(actor.sub, fields, multipart.file),
        "Dokumen berhasil diunggah.",
        201
      );
    } catch (error: unknown) {
      if (error instanceof DocumentError) {
        await this.execute(response, async () => { throw error; }, "Upload gagal.");
        return;
      }
      console.error("[DocumentController] Parsing multipart gagal:", error);
      sendJson(response, 500, {
        statusCode: 500,
        error: "Internal Server Error",
        message: "Terjadi kesalahan pada server saat memproses upload.",
      });
    }
  }

  async listStudentDocuments(
    request: AuthenticatedRequest,
    response: ServerResponse
  ): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.STUDENT);
    if (!actor) return;
    await this.execute(
      response,
      () => documentService.listStudentDocuments(actor),
      "Riwayat dokumen berhasil diambil."
    );
  }

  async listSupervisorStudentDocuments(
    request: AuthenticatedRequest,
    response: ServerResponse,
    studentId: string
  ): Promise<void> {
    const actor = await this.authorize(request, response, UserRole.SUPERVISOR);
    if (!actor) return;
    if (!isValidUuid(studentId)) {
      await this.execute(response, async () => {
        throw new DocumentError(400, "ID mahasiswa harus berupa UUID yang valid.");
      }, "Permintaan tidak valid.");
      return;
    }
    await this.execute(
      response,
      () => documentService.listSupervisorStudentDocuments(actor, studentId),
      "Riwayat dokumen mahasiswa berhasil diambil."
    );
  }

  async listSupervisionDocuments(
    request: AuthenticatedRequest,
    response: ServerResponse,
    supervisionId: string
  ): Promise<void> {
    const actor = await this.authorize(request, response, [UserRole.STUDENT, UserRole.SUPERVISOR]);
    if (!actor) return;
    if (!isValidUuid(supervisionId)) {
      await this.execute(response, async () => {
        throw new DocumentError(400, "ID bimbingan harus berupa UUID yang valid.");
      }, "Permintaan tidak valid.");
      return;
    }
    await this.execute(
      response,
      () => documentService.listForSupervision(actor, supervisionId),
      "Riwayat dokumen berhasil diambil."
    );
  }

  async downloadDocument(
    request: AuthenticatedRequest,
    response: ServerResponse,
    documentId: string
  ): Promise<void> {
    const actor = await this.authorize(request, response, [UserRole.STUDENT, UserRole.SUPERVISOR]);
    if (!actor) return;
    if (!isValidUuid(documentId)) {
      await this.execute(response, async () => {
        throw new DocumentError(400, "ID dokumen harus berupa UUID yang valid.");
      }, "Permintaan tidak valid.");
      return;
    }
    try {
      const { document, bytes } = await documentService.download(actor, documentId);
      const filename = safeDownloadName(document.fileName);
      response.writeHead(200, {
        "Content-Type": document.mimeType,
        "Content-Length": bytes.length,
        "Content-Disposition": `attachment; filename="${filename}"; filename*=UTF-8''${encodeDownloadName(document.fileName)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      });
      response.end(bytes);
    } catch (error: unknown) {
      if (error instanceof DocumentError) {
        await this.execute(response, async () => { throw error; }, "Unduh gagal.");
        return;
      }
      console.error("[DocumentController] Unduh dokumen gagal:", error);
      sendJson(response, 500, {
        statusCode: 500,
        error: "Internal Server Error",
        message: "Terjadi kesalahan pada server saat mengunduh dokumen.",
      });
    }
  }
}

export const documentController = new DocumentController();
