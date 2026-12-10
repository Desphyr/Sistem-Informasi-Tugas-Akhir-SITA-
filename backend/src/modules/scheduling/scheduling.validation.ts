import { ScheduleRequestStatus } from "@prisma/client";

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

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATETIME_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|([+-])(\d{2}):(\d{2}))$/i;

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value);
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string") {
    return null;
  }
  const parts = ISO_DATETIME_REGEX.exec(value);
  if (!parts) {
    return null;
  }
  const year = Number(parts[1]);
  const month = Number(parts[2]);
  const day = Number(parts[3]);
  const hours = Number(parts[4]);
  const minutes = Number(parts[5]);
  const seconds = Number(parts[6] ?? "0");
  const offsetHours = Number(parts[9] ?? "0");
  const offsetMinutes = Number(parts[10] ?? "0");
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysPerMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > (daysPerMonth[month - 1] ?? 0) ||
    hours > 23 ||
    minutes > 59 ||
    seconds > 59 ||
    offsetHours > 14 ||
    offsetMinutes > 59 ||
    (offsetHours === 14 && offsetMinutes !== 0)
  ) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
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
  const startsAt = parseDate(input.startsAt);
  const endsAt = parseDate(input.endsAt);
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
    if (!isUuid(input.availabilitySlotId)) {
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

  const startsAt = parseDate(input.startsAt);
  const endsAt = parseDate(input.endsAt);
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
    const startsAt = parseDate(input.startsAt);
    const endsAt = parseDate(input.endsAt);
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
  const targetAt = parseDate(input.targetAt);
  if (!targetAt) {
    return { valid: false, message: "targetAt harus berupa tanggal ISO 8601 dengan zona waktu." };
  }
  if (targetAt <= new Date()) {
    return { valid: false, message: "targetAt harus berada pada waktu mendatang." };
  }

  let supervisionId: string | undefined;
  if (requireSupervisionId) {
    if (!isUuid(input.supervisionId)) {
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
  return UUID_REGEX.test(value);
}
