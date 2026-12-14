const SENSITIVE_KEY_PATTERN = /(password|token|secret|authorization|cookie|database_url|direct_url|jwt)/i;

/**
 * Redacts sensitive credentials and Bearer tokens before writing logs.
 */
export function sanitizeLogString(input: string): string {
  return input
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]")
    .replace(/(postgresql:\/\/[^:\s/]+:)[^@\s]+(@)/gi, "$1[REDACTED]$2");
}

export function sanitizeLogValue(value: unknown, depth = 0): unknown {
  if (depth > 4) {
    return "[TRUNCATED]";
  }
  if (typeof value === "string") {
    return sanitizeLogString(value);
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: sanitizeLogString(value.message),
    };
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeLogValue(item, depth + 1));
  }
  if (value && typeof value === "object") {
    const sanitized: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      sanitized[key] = SENSITIVE_KEY_PATTERN.test(key)
        ? "[REDACTED]"
        : sanitizeLogValue(entry, depth + 1);
    }
    return sanitized;
  }
  return value;
}

export function logInfo(message: string, context?: Record<string, unknown>): void {
  const payload = {
    timestamp: new Date().toISOString(),
    level: "info",
    message: sanitizeLogString(message),
    ...(context ? { context: sanitizeLogValue(context) } : {}),
  };
  console.info(JSON.stringify(payload));
}

export function logError(
  message: string,
  error?: unknown,
  context?: Record<string, unknown>,
): void {
  const payload = {
    timestamp: new Date().toISOString(),
    level: "error",
    message: sanitizeLogString(message),
    ...(error !== undefined ? { error: sanitizeLogValue(error) } : {}),
    ...(context ? { context: sanitizeLogValue(context) } : {}),
  };
  console.error(JSON.stringify(payload));
}
