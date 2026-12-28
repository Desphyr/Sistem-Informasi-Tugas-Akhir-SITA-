import { isValidUuid } from "../../utils/validation.js";

export interface CreateDocumentCommentInput {
  body: string;
  reference?: string;
  parentId?: string;
}

export function validateCreateDocumentCommentInput(
  value: unknown
): { valid: true; data: CreateDocumentCommentInput } | { valid: false; message: string } {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { valid: false, message: "Request body harus berupa JSON object." };
  }
  const input = value as Record<string, unknown>;
  if (typeof input.body !== "string" || input.body.trim().length < 1 || input.body.trim().length > 5000) {
    return { valid: false, message: "body wajib berisi 1 sampai 5000 karakter." };
  }
  if (input.reference !== undefined &&
      (typeof input.reference !== "string" || input.reference.trim().length > 500)) {
    return { valid: false, message: "reference harus berupa teks maksimal 500 karakter." };
  }
  if (input.parentId !== undefined && !isValidUuid(input.parentId)) {
    return { valid: false, message: "parentId harus berupa UUID yang valid." };
  }
  return {
    valid: true,
    data: {
      body: input.body.trim(),
      ...(typeof input.reference === "string" && input.reference.trim()
        ? { reference: input.reference.trim() }
        : {}),
      ...(typeof input.parentId === "string" ? { parentId: input.parentId } : {}),
    },
  };
}
