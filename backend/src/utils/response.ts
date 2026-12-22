import type { IncomingMessage, ServerResponse } from "node:http";

export interface ApiResponse<T = unknown> {
  statusCode: number;
  message?: string;
  error?: string;
  data?: T;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

export function isDatabaseUnavailableError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const errObj = error as { name?: string; code?: string; message?: string };
  if (errObj.name === "PrismaClientInitializationError") {
    return true;
  }

  if (errObj.code && ["P1001", "P1002", "P1008", "P1017"].includes(errObj.code)) {
    return true;
  }

  const msg = (errObj.message || "").toLowerCase();
  return (
    msg.includes("can't reach database") ||
    msg.includes("database_url") ||
    msg.includes("connection refused") ||
    msg.includes("econnrefused")
  );
}

export function isInvalidUuidPrismaError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const errObj = error as { code?: string };
  return errObj.code === "P2023";
}

export function sendJson<T>(
  response: ServerResponse,
  statusCode: number,
  payload: ApiResponse<T>
): void {
  response.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify(payload));
}

export async function parseJsonBody<T = Record<string, unknown>>(
  request: IncomingMessage
): Promise<T> {
  return new Promise((resolve, reject) => {
    let body = "";

    request.on("data", (chunk: Buffer) => {
      body += chunk.toString("utf-8");
      // Prevent payload too large (max 1MB)
      if (body.length > 1e6) {
        request.destroy();
        reject(new Error("Payload too large"));
      }
    });

    request.on("end", () => {
      if (!body.trim()) {
        resolve({} as T);
        return;
      }
      try {
        const parsed = JSON.parse(body) as T;
        resolve(parsed);
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });

    request.on("error", (err) => {
      reject(err);
    });
  });
}
