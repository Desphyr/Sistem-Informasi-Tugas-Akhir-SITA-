import { DocumentType } from "@prisma/client";
import { isValidUuid } from "../../utils/validation.js";

export interface UploadedFile {
  fileName: string;
  mimeType: string;
  bytes: Buffer;
}

export interface DocumentUploadFields {
  documentType: DocumentType;
  sessionId?: string;
}

export class DocumentError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "DocumentError";
  }
}

export function validateUploadFile(file: UploadedFile, maxSizeBytes: number): void {
  if (file.bytes.length > maxSizeBytes) {
    throw new DocumentError(413, "Ukuran file melampaui batas upload.");
  }
  const extension = file.fileName.toLowerCase().split(".").pop();
  if (
    (extension === "pdf" &&
      file.mimeType === "application/pdf" &&
      file.bytes.subarray(0, 5).toString("ascii") === "%PDF-") ||
    (extension === "docx" &&
      file.mimeType ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document" &&
      file.bytes.length >= 4 &&
      file.bytes[0] === 0x50 &&
      file.bytes[1] === 0x4b &&
      [0x03, 0x05, 0x07].includes(file.bytes[2] ?? -1) &&
      [0x04, 0x06, 0x08].includes(file.bytes[3] ?? -1))
  ) {
    return;
  }
  throw new DocumentError(400, "File harus PDF atau DOCX yang valid dengan MIME type yang sesuai.");
}

export function validateDocumentUploadFields(
  fields: Record<string, string>
): DocumentUploadFields {
  const allowedFields = new Set(["documentType", "sessionId"]);
  if (Object.keys(fields).some((name) => !allowedFields.has(name))) {
    throw new DocumentError(400, "Form upload hanya boleh berisi documentType dan sessionId.");
  }

  const documentType = fields.documentType ?? DocumentType.DRAFT_TA;
  if (!Object.values(DocumentType).includes(documentType as DocumentType)) {
    throw new DocumentError(400, "documentType harus DRAFT_TA atau FINAL.");
  }

  if (fields.sessionId !== undefined && !isValidUuid(fields.sessionId)) {
    throw new DocumentError(400, "sessionId harus berupa UUID yang valid.");
  }

  return {
    documentType: documentType as DocumentType,
    ...(fields.sessionId ? { sessionId: fields.sessionId } : {}),
  };
}
