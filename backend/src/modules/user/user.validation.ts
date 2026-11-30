import { UserRole } from "@prisma/client";

export interface CreateUserInput {
  fullName: string;
  email: string;
  role: UserRole;
  identifierNumber: string;
  password?: string;
}

export interface UpdateUserInput {
  fullName?: string;
  email?: string;
  role?: UserRole;
  identifierNumber?: string;
  isActive?: boolean;
}

export interface ValidationResult<T> {
  valid: boolean;
  message?: string;
  data?: T;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateCreateUserInput(body: unknown): ValidationResult<CreateUserInput> {
  if (!body || typeof body !== "object") {
    return { valid: false, message: "Request body harus berupa JSON object." };
  }

  const { fullName, email, role, identifierNumber, password } = body as Record<string, unknown>;

  if (typeof fullName !== "string" || fullName.trim().length < 3) {
    return {
      valid: false,
      message: "Nama lengkap (fullName) wajib diisi minimal 3 karakter.",
    };
  }

  if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim().toLowerCase())) {
    return {
      valid: false,
      message: "Format email tidak valid.",
    };
  }

  if (
    typeof role !== "string" ||
    !Object.values(UserRole).includes(role as UserRole)
  ) {
    return {
      valid: false,
      message: `Role pengguna tidak valid. Pilihan role: ${Object.values(UserRole).join(", ")}.`,
    };
  }

  if (typeof identifierNumber !== "string" || identifierNumber.trim().length < 3) {
    return {
      valid: false,
      message: "Nomor identitas (NIM/NIP) wajib diisi minimal 3 karakter.",
    };
  }

  if (password !== undefined && (typeof password !== "string" || password.length < 8)) {
    return {
      valid: false,
      message: "Kata sandi kustom minimal harus memiliki panjang 8 karakter.",
    };
  }

  return {
    valid: true,
    data: {
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      role: role as UserRole,
      identifierNumber: identifierNumber.trim(),
      password: typeof password === "string" ? password : undefined,
    },
  };
}

export function validateUpdateUserInput(body: unknown): ValidationResult<UpdateUserInput> {
  if (!body || typeof body !== "object") {
    return { valid: false, message: "Request body harus berupa JSON object." };
  }

  const { fullName, email, role, identifierNumber, isActive } = body as Record<string, unknown>;

  const data: UpdateUserInput = {};

  if (fullName !== undefined) {
    if (typeof fullName !== "string" || fullName.trim().length < 3) {
      return {
        valid: false,
        message: "Nama lengkap (fullName) minimal 3 karakter.",
      };
    }
    data.fullName = fullName.trim();
  }

  if (email !== undefined) {
    if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim().toLowerCase())) {
      return {
        valid: false,
        message: "Format email tidak valid.",
      };
    }
    data.email = email.trim().toLowerCase();
  }

  if (role !== undefined) {
    if (
      typeof role !== "string" ||
      !Object.values(UserRole).includes(role as UserRole)
    ) {
      return {
        valid: false,
        message: `Role tidak valid. Pilihan: ${Object.values(UserRole).join(", ")}.`,
      };
    }
    data.role = role as UserRole;
  }

  if (identifierNumber !== undefined) {
    if (typeof identifierNumber !== "string" || identifierNumber.trim().length < 3) {
      return {
        valid: false,
        message: "Nomor identitas (NIM/NIP) minimal 3 karakter.",
      };
    }
    data.identifierNumber = identifierNumber.trim();
  }

  if (isActive !== undefined) {
    if (typeof isActive !== "boolean") {
      return {
        valid: false,
        message: "Field isActive harus bertipe boolean.",
      };
    }
    data.isActive = isActive;
  }

  if (Object.keys(data).length === 0) {
    return {
      valid: false,
      message: "Minimal harus ada satu field data yang diperbarui.",
    };
  }

  return {
    valid: true,
    data,
  };
}
