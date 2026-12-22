import { ScheduleRequestStatus } from "@prisma/client";
import { isValidUuid, parseIsoDateTime } from "../../utils/validation.js";

export interface ValidationResult<T> {
  valid: boolean;
  message?: string;
  data?: T;
}

export interface TimeRangeInput {
  startsAt: Date;
  endsAt: Date;
}

export interface CreateScheduleRequestInput {
  availabilitySlotId?: string;
  startsAt?: Date;
  endsAt?: Date;
  topic: string;
}

export interface RespondScheduleRequestInput {
  decision: "APPROVE" | "REJECT" | "RESCHEDULE";
  note?: string;
  startsAt?: Date;
  endsAt?: Date;
}

export interface TargetDateInput {
  supervisionId?: string;
  title: string;
  targetAt: Date;
}

function validateTimeRange(startsAt: Date | null, endsAt: Date | null): string | null {
  if (!startsAt || !endsAt) {
    return "startsAt dan endsAt harus berupa tanggal ISO 8601 dengan zona waktu.";
  }
  if (endsAt <= startsAt) {
    return "endsAt harus lebih besar dari startsAt.";
  }
  if (startsAt <= new Date()) {
    return "Jadwal tidak boleh berada pada waktu lampau.";
  }
  return null;
}

export function validateTimeRangeInput(body: unknown): ValidationResult<TimeRangeInput> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Request body harus berupa JSON object." };
  }

  const input = body as Record<string, unknown>;
  const startsAt = parseIsoDateTime(input.startsAt);
  const endsAt = parseIsoDateTime(input.endsAt);
  const error = validateTimeRange(startsAt, endsAt);
  if (error) {
    return { valid: false, message: error };
  }

  return { valid: true, data: { startsAt: startsAt as Date, endsAt: endsAt as Date } };
}

export function validateCreateScheduleRequestInput(
  body: unknown
): ValidationResult<CreateScheduleRequestInput> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Request body harus berupa JSON object." };
  }

  const input = body as Record<string, unknown>;
  if (typeof input.topic !== "string" || input.topic.trim().length < 3 || input.topic.trim().length > 500) {
    return { valid: false, message: "topic wajib berisi 3 sampai 500 karakter." };
  }

  if (input.availabilitySlotId !== undefined) {
    if (!isValidUuid(input.availabilitySlotId)) {
      return { valid: false, message: "availabilitySlotId harus berupa UUID yang valid." };
    }
    if (input.startsAt !== undefined || input.endsAt !== undefined) {
      return {
        valid: false,
        message: "Pilih availabilitySlotId atau startsAt/endsAt, tidak boleh keduanya.",
      };
    }
    return {
      valid: true,
      data: { availabilitySlotId: input.availabilitySlotId, topic: input.topic.trim() },
    };
  }

  const startsAt = parseIsoDateTime(input.startsAt);
  const endsAt = parseIsoDateTime(input.endsAt);
  const error = validateTimeRange(startsAt, endsAt);
  if (error) {
    return { valid: false, message: error };
  }
  return {
    valid: true,
    data: { startsAt: startsAt as Date, endsAt: endsAt as Date, topic: input.topic.trim() },
  };
}

export function validateRespondScheduleRequestInput(
  body: unknown
): ValidationResult<RespondScheduleRequestInput> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Request body harus berupa JSON object." };
  }

  const input = body as Record<string, unknown>;
  if (!["APPROVE", "REJECT", "RESCHEDULE"].includes(String(input.decision))) {
    return { valid: false, message: "decision harus APPROVE, REJECT, atau RESCHEDULE." };
  }

  const decision = input.decision as RespondScheduleRequestInput["decision"];
  const note = input.note;
  if (note !== undefined && (typeof note !== "string" || note.trim().length > 1000)) {
    return { valid: false, message: "note harus berupa teks dengan panjang maksimal 1000 karakter." };
  }
  if (decision !== "APPROVE" && (typeof note !== "string" || note.trim().length === 0)) {
    return { valid: false, message: "note wajib diisi untuk penolakan atau usulan jadwal ulang." };
  }

  if (decision === "RESCHEDULE") {
    const startsAt = parseIsoDateTime(input.startsAt);
    const endsAt = parseIsoDateTime(input.endsAt);
    const error = validateTimeRange(startsAt, endsAt);
    if (error) {
      return { valid: false, message: error };
    }
    return {
      valid: true,
      data: {
        decision,
        note: (note as string).trim(),
        startsAt: startsAt as Date,
        endsAt: endsAt as Date,
      },
    };
  }

  if (input.startsAt !== undefined || input.endsAt !== undefined) {
    return { valid: false, message: "startsAt dan endsAt hanya dapat diisi untuk decision RESCHEDULE." };
  }
  return {
    valid: true,
    data: {
      decision,
      ...(typeof note === "string" ? { note: note.trim() } : {}),
    },
  };
}

export function validateTargetDateInput(
  body: unknown,
  requireSupervisionId: boolean
): ValidationResult<TargetDateInput> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Request body harus berupa JSON object." };
  }

  const input = body as Record<string, unknown>;
  if (typeof input.title !== "string" || input.title.trim().length < 3 || input.title.trim().length > 160) {
    return { valid: false, message: "title wajib berisi 3 sampai 160 karakter." };
  }
  const targetAt = parseIsoDateTime(input.targetAt);
  if (!targetAt) {
    return { valid: false, message: "targetAt harus berupa tanggal ISO 8601 dengan zona waktu." };
  }
  if (targetAt <= new Date()) {
    return { valid: false, message: "targetAt harus berada pada waktu mendatang." };
  }

  let supervisionId: string | undefined;
  if (requireSupervisionId) {
    if (!isValidUuid(input.supervisionId)) {
      return { valid: false, message: "supervisionId wajib berupa UUID yang valid." };
    }
    supervisionId = input.supervisionId;
  } else if (input.supervisionId !== undefined) {
    return { valid: false, message: "Mahasiswa tidak boleh menentukan supervisionId." };
  }

  return {
    valid: true,
    data: {
      ...(supervisionId ? { supervisionId } : {}),
      title: input.title.trim(),
      targetAt,
    },
  };
}

export function validateUpdateTargetDateInput(
  body: unknown
): ValidationResult<Pick<TargetDateInput, "title" | "targetAt">> {
  const result = validateTargetDateInput(body, false);
  if (!result.valid || !result.data) {
    return { valid: false, message: result.message };
  }
  return {
    valid: true,
    data: { title: result.data.title, targetAt: result.data.targetAt },
  };
}

export function validateScheduleStatus(value: string | null): ValidationResult<ScheduleRequestStatus | undefined> {
  if (value === null) {
    return { valid: true, data: undefined };
  }
  if (Object.values(ScheduleRequestStatus).includes(value as ScheduleRequestStatus)) {
    return { valid: true, data: value as ScheduleRequestStatus };
  }
  return { valid: false, message: "status bukan status permintaan jadwal yang valid." };
}

export function validateUuid(value: string): boolean {
  return isValidUuid(value);
}
