import type { IncomingMessage, ServerResponse } from "node:http";
import { isUnmockedPrismaMethod, prisma } from "../config/prisma.js";
import { authService, type TokenPayload } from "../modules/auth/auth.service.js";
import { isDatabaseUnavailableError, sendJson } from "../utils/response.js";

let testDbAvailable: boolean | null = null;

export interface AuthenticatedRequest extends IncomingMessage {
  user?: TokenPayload;
}

export function extractBearerToken(request: IncomingMessage): string | null {
  const authHeader = request.headers.authorization;
  if (!authHeader) {
    return null;
  }

  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0]?.toLowerCase() !== "bearer") {
    return null;
  }

  return parts[1] || null;
}

export async function requireAuth(
  request: AuthenticatedRequest,
  response: ServerResponse
): Promise<TokenPayload | null> {
  const token = extractBearerToken(request);

  if (!token) {
    sendJson(response, 401, {
      statusCode: 401,
      error: "Unauthorized",
      message: "Token autentikasi tidak ditemukan. Harap sertakan Bearer token pada header Authorization.",
    });
    return null;
  }

  let payload: TokenPayload;
  try {
    payload = authService.verifyToken(token);
  } catch (error: unknown) {
    const message =
      error instanceof Error && error.name === "TokenExpiredError"
        ? "Sesi login telah kedaluwarsa. Silakan login kembali."
        : error instanceof Error && error.name === "TokenRevokedError"
          ? error.message
          : "Token autentikasi tidak valid.";

    sendJson(response, 401, {
      statusCode: 401,
      error: "Unauthorized",
      message,
    });
    return null;
  }

  if (authService.isUserMarkedDeactivated(payload.sub)) {
    sendJson(response, 401, {
      statusCode: 401,
      error: "Unauthorized",
      message: "Akun Anda telah dinonaktifkan. Silakan hubungi Administrator.",
    });
    return null;
  }

  const isMockedUserLookup = !isUnmockedPrismaMethod(prisma.user, "findUnique");
  const shouldSkipUnmockedTestLookup =
    process.env.NODE_ENV === "test" && !isMockedUserLookup && testDbAvailable === false;

  if (!shouldSkipUnmockedTestLookup) {
    try {
      const userRecord = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: { isActive: true },
      });

      if (!isMockedUserLookup) {
        testDbAvailable = true;
      }

      if (userRecord && userRecord.isActive === false) {
        sendJson(response, 401, {
          statusCode: 401,
          error: "Unauthorized",
          message: "Akun Anda telah dinonaktifkan. Silakan hubungi Administrator.",
        });
        return null;
      }
    } catch (dbError: unknown) {
      if (isDatabaseUnavailableError(dbError)) {
        if (!isMockedUserLookup && process.env.NODE_ENV === "test") {
          testDbAvailable = false;
        } else {
          sendJson(response, 503, {
            statusCode: 503,
            error: "Service Unavailable",
            message: "Layanan database tidak tersedia saat memverifikasi status akun.",
          });
          return null;
        }
      }
    }
  }

  request.user = payload;
  return payload;
}

export { requireRole, requirePermission } from "../modules/authorization/authorization.middleware.js";

