export interface AssignSupervisorInput {
  studentId: string;
  supervisorId: string;
  thesisTitle: string;
}

export interface UpdateThesisTitleInput {
  thesisTitle: string;
}

export interface ValidationResult<T> {
  valid: boolean;
  message?: string;
  data?: T;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validateAssignSupervisorInput(body: unknown): ValidationResult<AssignSupervisorInput> {
  if (!body || typeof body !== "object") {
    return { valid: false, message: "Request body harus berupa JSON object." };
  }

  const { studentId, supervisorId, thesisTitle } = body as Record<string, unknown>;

  if (typeof studentId !== "string" || !UUID_REGEX.test(studentId.trim())) {
    return {
      valid: false,
      message: "ID Mahasiswa (studentId) harus berupa format UUID yang valid.",
    };
  }

  if (typeof supervisorId !== "string" || !UUID_REGEX.test(supervisorId.trim())) {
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
