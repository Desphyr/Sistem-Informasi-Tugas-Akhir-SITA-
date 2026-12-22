import { SessionModality, SessionVerificationStatus } from "@prisma/client";
import { isValidUuid, parseIsoDateTime } from "../../utils/validation.js";

export interface ValidationResult<T> {
  valid: boolean;
  message?: string;
  data?: T;
}

export interface SessionNoteFields {
  scheduledAt: Date;
  modality: SessionModality;
  topic: string;
  discussionSummary: string;
  supervisorGuidance: string;
  followUp: string;
}

export interface CreateSessionNoteInput extends SessionNoteFields {
  scheduleRequestId?: string;
}

export interface SessionReviewInput {
  decision: "TERVERIFIKASI" | "PERLU_PERBAIKAN";
  supervisorFeedback?: string;
}

function validateSessionNoteFields(body: unknown): ValidationResult<SessionNoteFields> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Request body harus berupa JSON object." };
  }

  const input = body as Record<string, unknown>;
  const scheduledAt = parseIsoDateTime(input.scheduledAt);
  if (!scheduledAt) {
    return {
      valid: false,
      message: "scheduledAt harus berupa tanggal ISO 8601 dengan zona waktu.",
    };
  }
  if (scheduledAt > new Date()) {
    return { valid: false, message: "Waktu sesi bimbingan tidak boleh berada di masa depan." };
  }
  if (!Object.values(SessionModality).includes(input.modality as SessionModality)) {
    return { valid: false, message: "modality harus ONLINE atau OFFLINE." };
  }
  if (typeof input.topic !== "string" || input.topic.trim().length < 3 || input.topic.trim().length > 500) {
    return { valid: false, message: "topic wajib berisi 3 sampai 500 karakter." };
  }

  const textFields = [
    [input.discussionSummary, "discussionSummary"],
    [input.supervisorGuidance, "supervisorGuidance"],
    [input.followUp, "followUp"],
  ] as const;
  for (const [value, label] of textFields) {
    if (typeof value !== "string" || value.trim().length === 0 || value.trim().length > 5000) {
      return {
        valid: false,
        message: `${label} wajib berisi 1 sampai 5000 karakter.`,
      };
    }
  }

  return {
    valid: true,
    data: {
      scheduledAt,
      modality: input.modality as SessionModality,
      topic: input.topic.trim(),
      discussionSummary: (input.discussionSummary as string).trim(),
      supervisorGuidance: (input.supervisorGuidance as string).trim(),
      followUp: (input.followUp as string).trim(),
    },
  };
}

export function validateCreateSessionNoteInput(body: unknown): ValidationResult<CreateSessionNoteInput> {
  const fields = validateSessionNoteFields(body);
  if (!fields.valid || !fields.data) {
    return { valid: false, message: fields.message };
  }

  const input = body as Record<string, unknown>;
  if (input.scheduleRequestId !== undefined && !isValidUuid(input.scheduleRequestId)) {
    return {
      valid: false,
      message: "scheduleRequestId harus berupa UUID yang valid.",
    };
  }

  return {
    valid: true,
    data: {
      ...fields.data,
      ...(typeof input.scheduleRequestId === "string"
        ? { scheduleRequestId: input.scheduleRequestId }
        : {}),
    },
  };
}

export function validateUpdateSessionNoteInput(body: unknown): ValidationResult<SessionNoteFields> {
  return validateSessionNoteFields(body);
}

export function validateSessionReviewInput(body: unknown): ValidationResult<SessionReviewInput> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Request body harus berupa JSON object." };
  }

  const input = body as Record<string, unknown>;
  if (
    input.decision !== SessionVerificationStatus.TERVERIFIKASI &&
    input.decision !== SessionVerificationStatus.PERLU_PERBAIKAN
  ) {
    return {
      valid: false,
      message: "decision harus TERVERIFIKASI atau PERLU_PERBAIKAN.",
    };
  }

  const feedback = input.supervisorFeedback;
  if (feedback !== undefined && (typeof feedback !== "string" || feedback.trim().length > 5000)) {
    return {
      valid: false,
      message: "supervisorFeedback harus berupa teks maksimal 5000 karakter.",
    };
  }
  if (
    input.decision === SessionVerificationStatus.PERLU_PERBAIKAN &&
    (typeof feedback !== "string" || feedback.trim().length === 0)
  ) {
    return {
      valid: false,
      message: "supervisorFeedback wajib diisi saat meminta perbaikan.",
    };
  }

  return {
    valid: true,
    data: {
      decision: input.decision,
      ...(typeof feedback === "string" && feedback.trim()
        ? { supervisorFeedback: feedback.trim() }
        : {}),
    },
  };
}
