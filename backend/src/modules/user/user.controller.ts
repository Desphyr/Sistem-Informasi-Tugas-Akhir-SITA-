import type { ServerResponse } from "node:http";
import { UserRole } from "@prisma/client";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import { requirePermission } from "../../middleware/auth.middleware.js";
import {
  isDatabaseUnavailableError,
  isInvalidUuidPrismaError,
  isValidUuid,
  parseJsonBody,
  sendJson,
} from "../../utils/response.js";
import { Permission } from "../authorization/permissions.js";
import { ProtectedAccountError, userService } from "./user.service.js";
import {
  validateCreateUserInput,
  validateUpdateUserInput,
} from "./user.validation.js";

export class UserController {
  /**
   * POST /api/admin/users
   * Membuat pengguna baru (Admin only via Permission.MANAGE_USERS)
   */
  async createUser(request: AuthenticatedRequest, response: ServerResponse): Promise<void> {
    const checkPermission = requirePermission(Permission.MANAGE_USERS);
    const payload = await checkPermission(request, response);
    if (!payload) return;

    try {
      const body = await parseJsonBody(request);
      const validation = validateCreateUserInput(body);

      if (!validation.valid || !validation.data) {
        sendJson(response, 400, {
          statusCode: 400,
          error: "Bad Request",
          message: validation.message,
        });
        return;
      }

      try {
        const user = await userService.createUser(validation.data, payload.sub);
        sendJson(response, 201, {
          statusCode: 201,
          message: "Akun pengguna berhasil dibuat.",
          data: { user },
        });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Gagal membuat akun pengguna.";
        const isConflict = message.includes("sudah terdaftar");
        sendJson(response, isConflict ? 409 : 500, {
          statusCode: isConflict ? 409 : 500,
          error: isConflict ? "Conflict" : "Internal Server Error",
          message,
        });
      }
    } catch (parseError: unknown) {
      sendJson(response, 400, {
        statusCode: 400,
        error: "Bad Request",
        message: parseError instanceof Error ? parseError.message : "Request body tidak valid.",
      });
    }
  }

  /**
   * GET /api/admin/users
   * Mengambil daftar seluruh pengguna dengan filter dan pencarian
   */
  async listUsers(request: AuthenticatedRequest, response: ServerResponse): Promise<void> {
    const checkPermission = requirePermission(Permission.MANAGE_USERS);
    const payload = await checkPermission(request, response);
    if (!payload) return;

    try {
      const url = new URL(request.url ?? "/", "http://localhost");
      const search = url.searchParams.get("search") ?? undefined;
      const roleParam = url.searchParams.get("role") ?? undefined;
      const isActiveParam = url.searchParams.get("isActive") ?? undefined;
      const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "50", 10) || 50, 200);
      const offset = Math.max(parseInt(url.searchParams.get("offset") ?? "0", 10) || 0, 0);

      let role: UserRole | undefined;
      if (roleParam && Object.values(UserRole).includes(roleParam as UserRole)) {
        role = roleParam as UserRole;
      }

      let isActive: boolean | undefined;
      if (isActiveParam !== undefined) {
        if (isActiveParam === "true") isActive = true;
        if (isActiveParam === "false") isActive = false;
      }

      const result = await userService.listUsers({
        search,
        role,
        isActive,
        limit,
        offset,
      });

      sendJson(response, 200, {
        statusCode: 200,
        message: "Daftar pengguna berhasil diambil.",
        data: {
          users: result.users,
          pagination: {
            total: result.total,
            limit,
            offset,
          },
        },
      });
    } catch (err: unknown) {
      console.error("[UserController] Gagal mengambil daftar pengguna:", err);
      sendJson(response, 500, {
        statusCode: 500,
        error: "Internal Server Error",
        message: "Terjadi kesalahan pada server saat mengambil daftar pengguna.",
      });
    }
  }

  /**
   * GET /api/admin/users/:id
   * Mengambil detail satu akun pengguna
   */
  async getUserById(
    request: AuthenticatedRequest,
    response: ServerResponse,
    userId: string
  ): Promise<void> {
    const checkPermission = requirePermission(Permission.MANAGE_USERS);
    const payload = await checkPermission(request, response);
    if (!payload) return;

    if (!isValidUuid(userId)) {
      sendJson(response, 400, {
        statusCode: 400,
        error: "Bad Request",
        message: "Format ID pengguna tidak valid (harus berupa UUID).",
      });
      return;
    }

    try {
      const user = await userService.getUserById(userId);
      if (!user) {
        sendJson(response, 404, {
          statusCode: 404,
          error: "Not Found",
          message: "Pengguna tidak ditemukan.",
        });
        return;
      }

      sendJson(response, 200, {
        statusCode: 200,
        message: "Data pengguna berhasil diambil.",
        data: { user },
      });
    } catch (err: unknown) {
      console.error("[UserController] Gagal mengambil pengguna:", err);
      const isUuidErr = isInvalidUuidPrismaError(err);
      const isDbDown = isDatabaseUnavailableError(err);
      const status = isUuidErr ? 400 : isDbDown ? 503 : 500;
      sendJson(response, status, {
        statusCode: status,
        error: isUuidErr ? "Bad Request" : isDbDown ? "Service Unavailable" : "Internal Server Error",
        message: isUuidErr ? "Format ID pengguna tidak valid." : "Terjadi kesalahan pada server.",
      });
    }
  }

  /**
   * PATCH /api/admin/users/:id
   * Memperbarui profil akun pengguna
   */
  async updateUser(
    request: AuthenticatedRequest,
    response: ServerResponse,
    userId: string
  ): Promise<void> {
    const checkPermission = requirePermission(Permission.MANAGE_USERS);
    const payload = await checkPermission(request, response);
    if (!payload) return;

    if (!isValidUuid(userId)) {
      sendJson(response, 400, {
        statusCode: 400,
        error: "Bad Request",
        message: "Format ID pengguna tidak valid (harus berupa UUID).",
      });
      return;
    }

    try {
      const body = await parseJsonBody(request);
      const validation = validateUpdateUserInput(body);

      if (!validation.valid || !validation.data) {
        sendJson(response, 400, {
          statusCode: 400,
          error: "Bad Request",
          message: validation.message,
        });
        return;
      }

      try {
        const updated = await userService.updateUser(userId, validation.data, payload.sub);
        sendJson(response, 200, {
          statusCode: 200,
          message: "Data pengguna berhasil diperbarui.",
          data: { user: updated },
        });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Gagal memperbarui pengguna.";
        const isProtected = err instanceof ProtectedAccountError;
        const isNotFound = message.includes("tidak ditemukan");
        const isConflict = message.includes("sudah digunakan");
        const isUuidErr = isInvalidUuidPrismaError(err);
        const isDbDown = isDatabaseUnavailableError(err);

        const status = isUuidErr
          ? 400
          : isProtected
            ? 403
            : isNotFound
              ? 404
              : isConflict
                ? 409
                : isDbDown
                  ? 503
                  : 500;
        sendJson(response, status, {
          statusCode: status,
          error: isUuidErr
            ? "Bad Request"
            : isProtected
              ? "Forbidden"
              : isNotFound
                ? "Not Found"
                : isConflict
                  ? "Conflict"
                  : isDbDown
                    ? "Service Unavailable"
                    : "Internal Server Error",
          message: isUuidErr ? "Format ID pengguna tidak valid." : message,
        });
      }
    } catch (parseError: unknown) {
      sendJson(response, 400, {
        statusCode: 400,
        error: "Bad Request",
        message: parseError instanceof Error ? parseError.message : "Request body tidak valid.",
      });
    }
  }

  /**
   * DELETE /api/admin/users/:id
   * Menonaktifkan akun pengguna (soft delete)
   */
  async deactivateUser(
    request: AuthenticatedRequest,
    response: ServerResponse,
    userId: string
  ): Promise<void> {
    const checkPermission = requirePermission(Permission.MANAGE_USERS);
    const payload = await checkPermission(request, response);
    if (!payload) return;

    if (!isValidUuid(userId)) {
      sendJson(response, 400, {
        statusCode: 400,
        error: "Bad Request",
        message: "Format ID pengguna tidak valid (harus berupa UUID).",
      });
      return;
    }

    try {
      const deactivated = await userService.deactivateUser(userId, payload.sub);
      sendJson(response, 200, {
        statusCode: 200,
        message: "Akun pengguna berhasil dinonaktifkan.",
        data: { user: deactivated },
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal menonaktifkan pengguna.";
      const isProtected = err instanceof ProtectedAccountError;
      const isNotFound = message.includes("tidak ditemukan");
      const isUuidErr = isInvalidUuidPrismaError(err);
      const isDbDown = isDatabaseUnavailableError(err);
      const status = isUuidErr ? 400 : isProtected ? 403 : isNotFound ? 404 : isDbDown ? 503 : 500;
      sendJson(response, status, {
        statusCode: status,
        error: isUuidErr
          ? "Bad Request"
          : isProtected
            ? "Forbidden"
            : isNotFound
              ? "Not Found"
              : isDbDown
                ? "Service Unavailable"
                : "Internal Server Error",
        message: isUuidErr ? "Format ID pengguna tidak valid." : message,
      });
    }
  }
}

export const userController = new UserController();
