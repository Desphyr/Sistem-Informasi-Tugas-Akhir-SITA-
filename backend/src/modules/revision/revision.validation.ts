import { RevisionCategory, RevisionStatus } from "@prisma/client";
import { isValidUuid } from "../../utils/validation.js";

export interface CreateRevisionInput {
  sessionId: string;
  description: string;
  category: RevisionCategory;
  documentId?: string;
}

export interface UpdateRevisionStatusInput {
  status: RevisionStatus;
  documentId?: string;
  note?: string;
}

export type RevisionValidation<T> =
  | { valid: true; data: T }
  | { valid: false; message: string };

export function validateCreateRevisionInput(value: unknown): RevisionValidation<CreateRevisionInput> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { valid: false, message: "Request body harus berupa JSON object." };
  }
  const input = value as Record<string, unknown>;
  if (!isValidUuid(input.sessionId)) {
    return { valid: false, message: "sessionId harus berupa UUID yang valid." };
  }
  if (
    typeof input.description !== "string" ||
    input.description.trim().length < 3 ||
    input.description.trim().length > 5000
  ) {
    return { valid: false, message: "description wajib berisi 3 sampai 5000 karakter." };
  }
  if (!Object.values(RevisionCategory).includes(input.category as RevisionCategory)) {
    return { valid: false, message: "category harus RINGAN, MAYOR, atau LAINNYA." };
  }
  if (input.documentId !== undefined && !isValidUuid(input.documentId)) {
    return { valid: false, message: "documentId harus berupa UUID yang valid." };
  }
  return {
    valid: true,
    data: {
      sessionId: input.sessionId,
      description: input.description.trim(),
      category: input.category as RevisionCategory,
      ...(typeof input.documentId === "string" ? { documentId: input.documentId } : {}),
    },
  };
}

export function validateUpdateRevisionStatusInput(
  value: unknown
): RevisionValidation<UpdateRevisionStatusInput> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { valid: false, message: "Request body harus berupa JSON object." };
  }
  const input = value as Record<string, unknown>;
  if (!Object.values(RevisionStatus).includes(input.status as RevisionStatus)) {
    return { valid: false, message: "status revisi tidak valid." };
  }
  if (input.documentId !== undefined && !isValidUuid(input.documentId)) {
    return { valid: false, message: "documentId harus berupa UUID yang valid." };
  }
  if (input.note !== undefined &&
      (typeof input.note !== "string" || input.note.trim().length > 1000)) {
    return { valid: false, message: "note harus berupa teks maksimal 1000 karakter." };
  }
  return {
    valid: true,
    data: {
      status: input.status as RevisionStatus,
      ...(typeof input.documentId === "string" ? { documentId: input.documentId } : {}),
      ...(typeof input.note === "string" && input.note.trim() ? { note: input.note.trim() } : {}),
    },
  };
}
