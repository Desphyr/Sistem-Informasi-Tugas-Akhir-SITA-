import { isValidUuid } from "../../utils/response.js";

export interface AssignSupervisorInput {
  studentId: string;
  supervisorId: string;
  thesisTitle: string;
}

export interface UpdateThesisTitleInput {
  thesisTitle: string;
}

export interface UpdateSupervisionParameterInput {
  minVerifiedSessions?: number;
  requireLogbookNotes?: boolean;
}

export interface ValidationResult<T> {
  valid: boolean;
  message?: string;
  data?: T;
}

export function validateAssignSupervisorInput(body: unknown): ValidationResult<AssignSupervisorInput> {
  if (!body || typeof body !== "object") {
    return { valid: false, message: "Request body harus berupa JSON object." };
  }

  const { studentId, supervisorId, thesisTitle } = body as Record<string, unknown>;

  if (typeof studentId !== "string" || !isValidUuid(studentId)) {
    return {
      valid: false,
      message: "ID Mahasiswa (studentId) harus berupa format UUID yang valid.",
    };
  }

  if (typeof supervisorId !== "string" || !isValidUuid(supervisorId)) {
    return {
      valid: false,
      message: "ID Dosen Pembimbing (supervisorId) harus berupa format UUID yang valid.",
    };
  }

  if (studentId.trim().toLowerCase() === supervisorId.trim().toLowerCase()) {
    return {
      valid: false,
      message: "ID Mahasiswa dan ID Dosen Pembimbing tidak boleh sama.",
    };
  }

  if (typeof thesisTitle !== "string" || thesisTitle.trim().length < 5) {
    return {
      valid: false,
      message: "Judul tugas akhir sementara (thesisTitle) wajib diisi minimal 5 karakter.",
    };
  }

  return {
    valid: true,
    data: {
      studentId: studentId.trim(),
      supervisorId: supervisorId.trim(),
      thesisTitle: thesisTitle.trim(),
    },
  };
}

export function validateUpdateThesisTitleInput(body: unknown): ValidationResult<UpdateThesisTitleInput> {
  if (!body || typeof body !== "object") {
    return { valid: false, message: "Request body harus berupa JSON object." };
  }

  const { thesisTitle } = body as Record<string, unknown>;

  if (typeof thesisTitle !== "string" || thesisTitle.trim().length < 5) {
    return {
      valid: false,
      message: "Judul tugas akhir (thesisTitle) wajib diisi minimal 5 karakter.",
    };
  }

  return {
    valid: true,
    data: {
      thesisTitle: thesisTitle.trim(),
    },
  };
}

export function validateUpdateSupervisionParameterInput(
  body: unknown
): ValidationResult<UpdateSupervisionParameterInput> {
  if (!body || typeof body !== "object") {
    return { valid: false, message: "Request body harus berupa JSON object." };
  }

  const { minVerifiedSessions, requireLogbookNotes } = body as Record<string, unknown>;
  const data: UpdateSupervisionParameterInput = {};

  if (minVerifiedSessions !== undefined) {
    if (
      typeof minVerifiedSessions !== "number" ||
      !Number.isInteger(minVerifiedSessions) ||
      minVerifiedSessions < 1 ||
      minVerifiedSessions > 50
    ) {
      return {
        valid: false,
        message: "Minimal jumlah bimbingan wajib (minVerifiedSessions) harus berupa bilangan bulat antara 1 hingga 50.",
      };
    }
    data.minVerifiedSessions = minVerifiedSessions;
  }

  if (requireLogbookNotes !== undefined) {
    if (typeof requireLogbookNotes !== "boolean") {
      return {
        valid: false,
        message: "Parameter kelengkapan logbook (requireLogbookNotes) harus bertipe boolean.",
      };
    }
    data.requireLogbookNotes = requireLogbookNotes;
  }

  if (Object.keys(data).length === 0) {
    return {
      valid: false,
      message: "Minimal satu parameter (minVerifiedSessions atau requireLogbookNotes) harus diisi.",
    };
  }

  return {
    valid: true,
    data,
  };
}
