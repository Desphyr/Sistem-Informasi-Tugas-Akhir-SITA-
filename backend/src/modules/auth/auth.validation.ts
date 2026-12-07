export interface LoginInput {
  email: string;
  password: string;
}

export interface ValidationResult {
  valid: boolean;
  message?: string;
  data?: LoginInput;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLoginInput(payload: unknown): ValidationResult {
  if (!payload || typeof payload !== "object") {
    return {
      valid: false,
      message: "Request body harus berupa JSON object yang valid.",
    };
  }

  const { email, identifier, password } = payload as Record<string, unknown>;

  const hasIdentifier = typeof identifier === "string";
  const rawLogin = hasIdentifier ? identifier : email;

  if (typeof rawLogin !== "string" || !rawLogin.trim()) {
    return {
      valid: false,
      message: hasIdentifier ? "Email atau NIM/NIP wajib diisi." : "Email wajib diisi.",
    };
  }

  const trimmedLogin = rawLogin.trim();
  const isEmailInput = !hasIdentifier || trimmedLogin.includes("@");

  if (isEmailInput && !EMAIL_REGEX.test(trimmedLogin)) {
    return {
      valid: false,
      message: "Format email tidak valid.",
    };
  }

  if (hasIdentifier && !isEmailInput && trimmedLogin.length < 3) {
    return {
      valid: false,
      message: "Nomor identitas (NIM/NIP) minimal 3 karakter.",
    };
  }

  if (typeof password !== "string" || !password.trim()) {
    return {
      valid: false,
      message: "Kata sandi wajib diisi.",
    };
  }

  return {
    valid: true,
    data: {
      email: isEmailInput ? trimmedLogin.toLowerCase() : trimmedLogin,
      password,
    },
  };
}
