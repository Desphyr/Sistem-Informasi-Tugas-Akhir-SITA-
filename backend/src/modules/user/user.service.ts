import { UserRole } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { authService, type SafeUser } from "../auth/auth.service.js";
import { auditService } from "../audit/audit.service.js";
import type { CreateUserInput, UpdateUserInput } from "./user.validation.js";

export interface ListUsersFilter {
  search?: string;
  role?: UserRole;
  isActive?: boolean;
  limit?: number;
  offset?: number;
}

export class ProtectedAccountError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProtectedAccountError";
  }
}

const DEFAULT_ADMIN_EMAIL = "admin@sita.example";
const DEFAULT_ADMIN_IDENTIFIER = "ADM-001";

function isDefaultAdminUser(user: {
  email: string;
  identifierNumber?: string | null;
  role: UserRole;
}): boolean {
  return (
    user.role === UserRole.ADMIN &&
    (user.email.trim().toLowerCase() === DEFAULT_ADMIN_EMAIL ||
      user.identifierNumber?.trim().toUpperCase() === DEFAULT_ADMIN_IDENTIFIER)
  );
}

export class UserService {
  /**
   * Membuat akun pengguna baru oleh Admin.
   * - Memvalidasi keunikan email & identifierNumber
   * - Melakukan hash pada password (default atau kustom) menggunakan bcrypt
   * - Mencatat aksi CREATE ke audit log
   */
  async createUser(input: CreateUserInput, actorId?: string): Promise<SafeUser> {
    const existingEmail = await prisma.user.findUnique({
      where: { email: input.email },
    });
    if (existingEmail) {
      throw new Error("Email sudah terdaftar dalam sistem.");
    }

    const existingIdentifier = await prisma.user.findUnique({
      where: { identifierNumber: input.identifierNumber },
    });
    if (existingIdentifier) {
      throw new Error("Nomor identitas (NIM/NIP) sudah terdaftar dalam sistem.");
    }

    const rawPassword = input.password || "Password123!";
    const passwordHash = await authService.hashPassword(rawPassword);

    const user = await prisma.user.create({
      data: {
        fullName: input.fullName,
        email: input.email,
        role: input.role,
        identifierNumber: input.identifierNumber,
        passwordHash,
        isActive: true,
      },
    });

    const safeUser: SafeUser = {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      identifierNumber: user.identifierNumber,
      isActive: user.isActive,
      createdAt: user.createdAt,
    };

    // Audit log
    await auditService.record({
      actorId: actorId || null,
      entityType: "user",
      entityId: user.id,
      action: "USER_CREATED",
      changes: {
        field: "account",
        oldValue: null,
        newValue: {
          fullName: user.fullName,
          email: user.email,
          role: user.role,
          identifierNumber: user.identifierNumber,
        },
      },
    });

    return safeUser;
  }

  /**
   * Mengambil daftar pengguna dengan filter dan paginasi.
   */
  async listUsers(filter: ListUsersFilter = {}): Promise<{ users: SafeUser[]; total: number }> {
    const { search, role, isActive, limit = 50, offset = 0 } = filter;

    const where: Record<string, unknown> = {};

    if (role) {
      where.role = role;
    }

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    if (search && search.trim()) {
      const term = search.trim();
      where.OR = [
        { fullName: { contains: term, mode: "insensitive" } },
        { email: { contains: term, mode: "insensitive" } },
        { identifierNumber: { contains: term, mode: "insensitive" } },
      ];
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: Math.min(limit, 200),
        skip: offset,
      }),
      prisma.user.count({ where }),
    ]);

    const safeUsers: SafeUser[] = users.map((u) => ({
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      role: u.role,
      identifierNumber: u.identifierNumber,
      isActive: u.isActive,
      createdAt: u.createdAt,
    }));

    return { users: safeUsers, total };
  }

  /**
   * Mengambil satu pengguna berdasarkan ID.
   */
  async getUserById(id: string): Promise<SafeUser | null> {
    const user = await prisma.user.findUnique({
      where: { id },
    });
    if (!user) return null;

    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      identifierNumber: user.identifierNumber,
      isActive: user.isActive,
      createdAt: user.createdAt,
    };
  }

  /**
   * Memperbarui profil pengguna.
   * - Memeriksa keunikan email / identifierNumber jika diubah
   * - Mencatat perubahan ke audit log
   */
  async updateUser(id: string, input: UpdateUserInput, actorId?: string): Promise<SafeUser> {
    const existing = await prisma.user.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new Error("Pengguna tidak ditemukan.");
    }

    if (isDefaultAdminUser(existing)) {
      if (input.isActive === false) {
        throw new ProtectedAccountError("Akun Administrator default tidak dapat dinonaktifkan.");
      }
      if (input.role !== undefined && input.role !== UserRole.ADMIN) {
        throw new ProtectedAccountError("Role Administrator default tidak dapat diubah.");
      }
    }

    if (actorId && actorId === id) {
      if (input.isActive === false) {
        throw new ProtectedAccountError("Anda tidak dapat menonaktifkan akun Anda sendiri yang sedang digunakan.");
      }
      if (input.role !== undefined && input.role !== existing.role) {
        throw new ProtectedAccountError("Anda tidak dapat mengubah role akun Anda sendiri.");
      }
    }

    if (input.email && input.email !== existing.email) {
      const emailConflict = await prisma.user.findUnique({
        where: { email: input.email },
      });
      if (emailConflict) {
        throw new Error("Email sudah digunakan oleh akun lain.");
      }
    }

    if (input.identifierNumber && input.identifierNumber !== existing.identifierNumber) {
      const identifierConflict = await prisma.user.findUnique({
        where: { identifierNumber: input.identifierNumber },
      });
      if (identifierConflict) {
        throw new Error("Nomor identitas (NIM/NIP) sudah digunakan oleh akun lain.");
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
        ...(input.role !== undefined ? { role: input.role } : {}),
        ...(input.identifierNumber !== undefined ? { identifierNumber: input.identifierNumber } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    const safeUser: SafeUser = {
      id: updated.id,
      fullName: updated.fullName,
      email: updated.email,
      role: updated.role,
      identifierNumber: updated.identifierNumber,
      isActive: updated.isActive,
      createdAt: updated.createdAt,
    };

    if (input.isActive !== undefined) {
      authService.markUserActiveState(id, updated.isActive);
    }

    const changedFields: string[] = [];
    const oldValue: Record<string, unknown> = {};
    const newValue: Record<string, unknown> = {};

    if (input.fullName !== undefined) {
      changedFields.push("fullName");
      oldValue.fullName = existing.fullName;
      newValue.fullName = updated.fullName;
    }
    if (input.email !== undefined) {
      changedFields.push("email");
      oldValue.email = existing.email;
      newValue.email = updated.email;
    }
    if (input.role !== undefined) {
      changedFields.push("role");
      oldValue.role = existing.role;
      newValue.role = updated.role;
    }
    if (input.identifierNumber !== undefined) {
      changedFields.push("identifierNumber");
      oldValue.identifierNumber = existing.identifierNumber;
      newValue.identifierNumber = updated.identifierNumber;
    }
    if (input.isActive !== undefined) {
      changedFields.push("isActive");
      oldValue.isActive = existing.isActive;
      newValue.isActive = updated.isActive;
    }

    // Audit log
    await auditService.record({
      actorId: actorId || null,
      entityType: "user",
      entityId: id,
      action: "USER_UPDATED",
      changes: {
        field: changedFields.join(", "),
        oldValue,
        newValue,
      },
    });

    return safeUser;
  }

  /**
   * Menonaktifkan akun pengguna (soft delete).
   * - Mengubah isActive menjadi false
   * - Mencatat USER_DEACTIVATED ke audit log
   */
  async deactivateUser(id: string, actorId?: string): Promise<SafeUser> {
    const existing = await prisma.user.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new Error("Pengguna tidak ditemukan.");
    }

    if (isDefaultAdminUser(existing)) {
      throw new ProtectedAccountError("Akun Administrator default tidak dapat dinonaktifkan.");
    }

    if (actorId && actorId === id) {
      throw new ProtectedAccountError("Anda tidak dapat menonaktifkan akun Anda sendiri yang sedang digunakan.");
    }

    if (!existing.isActive) {
      authService.markUserActiveState(id, false);
      // Akun sudah nonaktif
      return {
        id: existing.id,
        fullName: existing.fullName,
        email: existing.email,
        role: existing.role,
        identifierNumber: existing.identifierNumber,
        isActive: existing.isActive,
        createdAt: existing.createdAt,
      };
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { isActive: false },
    });

    authService.markUserActiveState(id, false);

    const safeUser: SafeUser = {
      id: updated.id,
      fullName: updated.fullName,
      email: updated.email,
      role: updated.role,
      identifierNumber: updated.identifierNumber,
      isActive: updated.isActive,
      createdAt: updated.createdAt,
    };

    // Audit log
    await auditService.record({
      actorId: actorId || null,
      entityType: "user",
      entityId: id,
      action: "USER_DEACTIVATED",
      changes: {
        field: "isActive",
        oldValue: true,
        newValue: false,
      },
    });

    return safeUser;
  }
}

export const userService = new UserService();
