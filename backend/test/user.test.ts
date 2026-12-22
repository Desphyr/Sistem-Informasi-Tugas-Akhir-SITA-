process.env.NODE_ENV = "test";

import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { UserRole } from "@prisma/client";
import { createApplicationServer } from "../src/index.js";
import { authService, type SafeUser } from "../src/modules/auth/auth.service.js";
import { userService } from "../src/modules/user/user.service.js";
import { auditService } from "../src/modules/audit/audit.service.js";
import { prisma } from "../src/config/prisma.js";

function makeAuthHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

async function fetchJson(
  url: string,
  options: RequestInit = {}
): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await fetch(url, options);
  const body = (await res.json()) as Record<string, unknown>;
  return { status: res.status, body };
}

describe("US-04: Pendaftaran & Manajemen Akun Pengguna", () => {
  let testServer: Server;
  let baseUrl: string;

  const adminUser: SafeUser = {
    id: "10000000-0000-0000-0000-000000000001",
    fullName: "Admin Sistem",
    email: "admin.user@sita.test",
    role: UserRole.ADMIN,
    identifierNumber: "ADM-001",
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
  };

  const supervisorUser: SafeUser = {
    id: "10000000-0000-0000-0000-000000000002",
    fullName: "Dosen Penguji",
    email: "dosen.penguji@sita.test",
    role: UserRole.SUPERVISOR,
    identifierNumber: "198001012010121001",
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
  };

  const studentUser: SafeUser = {
    id: "10000000-0000-0000-0000-000000000003",
    fullName: "Mahasiswa Aktif",
    email: "mahasiswa.aktif@sita.test",
    role: UserRole.STUDENT,
    identifierNumber: "120220001",
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
  };

  let adminToken: string;
  let supervisorToken: string;
  let studentToken: string;

  before(async () => {
    adminToken = authService.generateToken(adminUser).token;
    supervisorToken = authService.generateToken(supervisorUser).token;
    studentToken = authService.generateToken(studentUser).token;

    testServer = createApplicationServer();
    await new Promise<void>((resolve) => {
      testServer.listen(0, "127.0.0.1", () => {
        const address = testServer.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      testServer.close((err) => (err ? reject(err) : resolve()));
    });
    await prisma.$disconnect();
  });

  // =========================================================================
  // 1. RBAC & Access Control
  // =========================================================================
  describe("1. RBAC & Autorisasi Endpoint Manajemen Pengguna", () => {
    it("harus menolak request tanpa token autentikasi (401)", async () => {
      const { status, body } = await fetchJson(`${baseUrl}/api/admin/users`);
      assert.equal(status, 401);
      assert.equal(body.statusCode, 401);
    });

    it("harus menolak role Dosen/Supervisor (403)", async () => {
      const { status, body } = await fetchJson(`${baseUrl}/api/admin/users`, {
        headers: makeAuthHeaders(supervisorToken),
      });
      assert.equal(status, 403);
      assert.equal(body.statusCode, 403);
    });

    it("harus menolak role Mahasiswa/Student (403)", async () => {
      const { status, body } = await fetchJson(`${baseUrl}/api/admin/users`, {
        headers: makeAuthHeaders(studentToken),
      });
      assert.equal(status, 403);
      assert.equal(body.statusCode, 403);
    });
  });

  // =========================================================================
  // 2. Pembuatan Akun Baru (AC-1 & AC-2)
  // =========================================================================
  describe("2. Pembuatan Akun Baru (POST /api/admin/users)", () => {
    it("harus memvalidasi kelengkapan data input (nama, email, role, nim/nip)", async () => {
      const { status, body } = await fetchJson(`${baseUrl}/api/admin/users`, {
        method: "POST",
        headers: makeAuthHeaders(adminToken),
        body: JSON.stringify({
          fullName: "AB", // kurang dari 3 char
          email: "invalid-email",
          role: "SUPER_ADMIN", // role tidak valid
          identifierNumber: "",
        }),
      });

      assert.equal(status, 400);
      assert.equal(body.statusCode, 400);
    });

    it("harus menolak pembuatan akun dengan email yang sudah terdaftar (409 Conflict)", async () => {
      const originalFindUnique = prisma.user.findUnique.bind(prisma.user);
      (prisma.user as unknown as Record<string, unknown>).findUnique = async (args: { where: { email?: string } }) => {
        if (args.where.email === "duplikat@sita.test") {
          return { id: "existing-id", email: "duplikat@sita.test" };
        }
        return null;
      };

      try {
        const { status, body } = await fetchJson(`${baseUrl}/api/admin/users`, {
          method: "POST",
          headers: makeAuthHeaders(adminToken),
          body: JSON.stringify({
            fullName: "Pengguna Duplikat",
            email: "duplikat@sita.test",
            role: "STUDENT",
            identifierNumber: "120220999",
          }),
        });

        assert.equal(status, 409);
        assert.ok((body.message as string).includes("Email sudah terdaftar"));
      } finally {
        (prisma.user as unknown as Record<string, unknown>).findUnique = originalFindUnique;
      }
    });

    it("harus menolak pembuatan akun dengan NIM/NIP yang sudah terdaftar (409 Conflict)", async () => {
      const originalFindUnique = prisma.user.findUnique.bind(prisma.user);
      (prisma.user as unknown as Record<string, unknown>).findUnique = async (args: { where: { email?: string; identifierNumber?: string } }) => {
        if (args.where.identifierNumber === "120220888") {
          return { id: "existing-id", identifierNumber: "120220888" };
        }
        return null;
      };

      try {
        const { status, body } = await fetchJson(`${baseUrl}/api/admin/users`, {
          method: "POST",
          headers: makeAuthHeaders(adminToken),
          body: JSON.stringify({
            fullName: "Mahasiswa Baru",
            email: "mhs.baru@sita.test",
            role: "STUDENT",
            identifierNumber: "120220888",
          }),
        });

        assert.equal(status, 409);
        assert.ok((body.message as string).includes("Nomor identitas (NIM/NIP) sudah terdaftar"));
      } finally {
        (prisma.user as unknown as Record<string, unknown>).findUnique = originalFindUnique;
      }
    });

    it("harus berhasil membuat akun baru dengan password ter-hash dan audit log tercatat", async () => {
      const createdUserObj = {
        id: "new-user-001",
        fullName: "Dr. Dosen Baru",
        email: "dosen.baru@sita.test",
        role: UserRole.SUPERVISOR,
        identifierNumber: "198501012015011002",
        passwordHash: "$2a$10$hashedPasswordHere",
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const originalFindUnique = prisma.user.findUnique.bind(prisma.user);
      const originalCreate = prisma.user.create.bind(prisma.user);
      const originalAuditRecord = auditService.record.bind(auditService);

      let capturedUserData: Record<string, unknown> | null = null;
      let capturedAuditData: Record<string, unknown> | null = null;

      (prisma.user as unknown as Record<string, unknown>).findUnique = async () => null;
      (prisma.user as unknown as Record<string, unknown>).create = async (args: { data: Record<string, unknown> }) => {
        capturedUserData = args.data;
        return createdUserObj;
      };
      auditService.record = async (entry) => {
        capturedAuditData = entry as unknown as Record<string, unknown>;
        return null;
      };

      try {
        const { status, body } = await fetchJson(`${baseUrl}/api/admin/users`, {
          method: "POST",
          headers: makeAuthHeaders(adminToken),
          body: JSON.stringify({
            fullName: "Dr. Dosen Baru",
            email: "dosen.baru@sita.test",
            role: "SUPERVISOR",
            identifierNumber: "198501012015011002",
          }),
        });

        assert.equal(status, 201);
        assert.equal(body.statusCode, 201);
        const data = body.data as { user: SafeUser };
        assert.equal(data.user.email, "dosen.baru@sita.test");
        assert.equal(data.user.role, "SUPERVISOR");
        assert.equal(data.user.identifierNumber, "198501012015011002");
        assert.equal(data.user.isActive, true);
        assert.equal("passwordHash" in data.user, false, "passwordHash tidak boleh dibocorkan ke respons");

        // Verifikasi password telah di-hash
        assert.ok(capturedUserData !== null);
        assert.ok(typeof capturedUserData?.passwordHash === "string");
        assert.ok(
          (capturedUserData?.passwordHash as string).startsWith("$2a$") ||
            (capturedUserData?.passwordHash as string).startsWith("$2b$")
        );

        // Verifikasi audit log
        assert.ok(capturedAuditData !== null);
        assert.equal(capturedAuditData?.action, "USER_CREATED");
        assert.equal(capturedAuditData?.actorId, adminUser.id);
        assert.equal(capturedAuditData?.entityType, "user");
      } finally {
        (prisma.user as unknown as Record<string, unknown>).findUnique = originalFindUnique;
        (prisma.user as unknown as Record<string, unknown>).create = originalCreate;
        auditService.record = originalAuditRecord;
      }
    });
  });

  // =========================================================================
  // 3. Daftar Akun Pengguna & Filter (AC-4)
  // =========================================================================
  describe("3. Daftar Akun Pengguna (GET /api/admin/users)", () => {
    it("harus dapat mengambil daftar seluruh akun dengan filter role dan search", async () => {
      const mockUsers = [
        {
          id: "u-1",
          fullName: "Dosen Pembimbing A",
          email: "dosen.a@sita.test",
          role: UserRole.SUPERVISOR,
          identifierNumber: "1980001",
          isActive: true,
          createdAt: new Date(),
        },
        {
          id: "u-2",
          fullName: "Dosen Pembimbing B",
          email: "dosen.b@sita.test",
          role: UserRole.SUPERVISOR,
          identifierNumber: "1980002",
          isActive: true,
          createdAt: new Date(),
        },
      ];

      const originalFindMany = prisma.user.findMany.bind(prisma.user);
      const originalCount = prisma.user.count.bind(prisma.user);

      let capturedQueryWhere: Record<string, unknown> | null = null;
      (prisma.user as unknown as Record<string, unknown>).findMany = async (args: { where: Record<string, unknown> }) => {
        capturedQueryWhere = args.where;
        return mockUsers;
      };
      (prisma.user as unknown as Record<string, unknown>).count = async () => mockUsers.length;

      try {
        const { status, body } = await fetchJson(
          `${baseUrl}/api/admin/users?role=SUPERVISOR&search=Pembimbing&limit=10&offset=0`,
          { headers: makeAuthHeaders(adminToken) }
        );

        assert.equal(status, 200);
        const data = body.data as { users: SafeUser[]; pagination: { total: number } };
        assert.equal(data.users.length, 2);
        assert.equal(data.pagination.total, 2);

        assert.equal(capturedQueryWhere?.role, UserRole.SUPERVISOR);
        assert.ok("OR" in (capturedQueryWhere || {}));
      } finally {
        (prisma.user as unknown as Record<string, unknown>).findMany = originalFindMany;
        (prisma.user as unknown as Record<string, unknown>).count = originalCount;
      }
    });
  });

  // =========================================================================
  // 4. Pembaruan & Penonaktifan Akun (AC-3)
  // =========================================================================
  describe("4. Pembaruan dan Penonaktifan Akun (PATCH & DELETE)", () => {
    it("harus dapat memperbarui profil pengguna (PATCH /api/admin/users/:id)", async () => {
      const targetUserId = "10000000-0000-0000-0000-000000000011";
      const existingUser = {
        id: targetUserId,
        fullName: "Nama Lama",
        email: "lama@sita.test",
        role: UserRole.STUDENT,
        identifierNumber: "120220010",
        isActive: true,
        createdAt: new Date(),
      };

      const updatedUser = {
        ...existingUser,
        fullName: "Nama Baru Terkoreksi",
      };

      const originalFindUnique = prisma.user.findUnique.bind(prisma.user);
      const originalUpdate = prisma.user.update.bind(prisma.user);
      const originalAudit = auditService.record.bind(auditService);

      let capturedAudit: Record<string, unknown> | null = null;

      (prisma.user as unknown as Record<string, unknown>).findUnique = async (args: { where: { id?: string } }) => {
        if (args.where.id === targetUserId) return existingUser;
        return null;
      };
      (prisma.user as unknown as Record<string, unknown>).update = async () => updatedUser;
      auditService.record = async (entry) => {
        capturedAudit = entry as unknown as Record<string, unknown>;
        return null;
      };

      try {
        const { status, body } = await fetchJson(`${baseUrl}/api/admin/users/${targetUserId}`, {
          method: "PATCH",
          headers: makeAuthHeaders(adminToken),
          body: JSON.stringify({ fullName: "Nama Baru Terkoreksi" }),
        });

        assert.equal(status, 200);
        const data = body.data as { user: SafeUser };
        assert.equal(data.user.fullName, "Nama Baru Terkoreksi");

        assert.ok(capturedAudit !== null);
        assert.equal(capturedAudit?.action, "USER_UPDATED");
        assert.equal(capturedAudit?.actorId, adminUser.id);
      } finally {
        (prisma.user as unknown as Record<string, unknown>).findUnique = originalFindUnique;
        (prisma.user as unknown as Record<string, unknown>).update = originalUpdate;
        auditService.record = originalAudit;
      }
    });

    it("harus dapat menonaktifkan akun / soft delete (DELETE /api/admin/users/:id)", async () => {
      const deactivateUserId = "10000000-0000-0000-0000-000000000012";
      const activeUser = {
        id: deactivateUserId,
        fullName: "Pengguna Nonaktif",
        email: "nonaktif@sita.test",
        role: UserRole.STUDENT,
        identifierNumber: "120220020",
        isActive: true,
        createdAt: new Date(),
      };

      const deactivatedUser = {
        ...activeUser,
        isActive: false,
      };

      const originalFindUnique = prisma.user.findUnique.bind(prisma.user);
      const originalUpdate = prisma.user.update.bind(prisma.user);
      const originalAudit = auditService.record.bind(auditService);

      let capturedAudit: Record<string, unknown> | null = null;

      (prisma.user as unknown as Record<string, unknown>).findUnique = async () => activeUser;
      (prisma.user as unknown as Record<string, unknown>).update = async () => deactivatedUser;
      auditService.record = async (entry) => {
        capturedAudit = entry as unknown as Record<string, unknown>;
        return null;
      };

      try {
        const { status, body } = await fetchJson(`${baseUrl}/api/admin/users/${deactivateUserId}`, {
          method: "DELETE",
          headers: makeAuthHeaders(adminToken),
        });

        assert.equal(status, 200);
        const data = body.data as { user: SafeUser };
        assert.equal(data.user.isActive, false);

        assert.ok(capturedAudit !== null);
        assert.equal(capturedAudit?.action, "USER_DEACTIVATED");
        assert.equal(capturedAudit?.actorId, adminUser.id);
      } finally {
        (prisma.user as unknown as Record<string, unknown>).findUnique = originalFindUnique;
        (prisma.user as unknown as Record<string, unknown>).update = originalUpdate;
        auditService.record = originalAudit;
      }
    });

    it("pengguna yang nonaktif (isActive=false) harus ditolak saat login", async () => {
      const inactiveUser = {
        id: "inactive-login-id",
        fullName: "Mahasiswa Nonaktif",
        email: "nonaktif.login@sita.test",
        role: UserRole.STUDENT,
        identifierNumber: "120220030",
        passwordHash: await authService.hashPassword("Secret123!"),
        isActive: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const originalFindUnique = prisma.user.findUnique.bind(prisma.user);
      (prisma.user as unknown as Record<string, unknown>).findUnique = async (args: { where: { email?: string } }) => {
        if (args.where.email === "nonaktif.login@sita.test") return inactiveUser;
        return null;
      };

      try {
        await assert.rejects(
          async () => {
            await authService.authenticateUser("nonaktif.login@sita.test", "Secret123!");
          },
          (err: Error) => {
            return err.message.includes("Akun Anda telah dinonaktifkan");
          }
        );
      } finally {
        (prisma.user as unknown as Record<string, unknown>).findUnique = originalFindUnique;
      }
    });

    it("harus menolak penonaktifan Administrator default (DELETE /api/admin/users/:id)", async () => {
      const defaultAdminId = "10000000-0000-0000-0000-000000000099";
      const defaultAdminRecord = {
        id: defaultAdminId,
        fullName: "Admin SITA",
        email: "admin@sita.example",
        role: UserRole.ADMIN,
        identifierNumber: "ADM-001",
        isActive: true,
        createdAt: new Date(),
      };

      const originalFindUnique = prisma.user.findUnique.bind(prisma.user);
      (prisma.user as unknown as Record<string, unknown>).findUnique = async (args: { where: { id?: string } }) => {
        if (args.where.id === adminUser.id) return { isActive: true };
        if (args.where.id === defaultAdminId) return defaultAdminRecord;
        return null;
      };

      try {
        const { status, body } = await fetchJson(`${baseUrl}/api/admin/users/${defaultAdminId}`, {
          method: "DELETE",
          headers: makeAuthHeaders(adminToken),
        });

        assert.equal(status, 403);
        assert.match(String(body.message), /Administrator default tidak dapat dinonaktifkan/i);
      } finally {
        (prisma.user as unknown as Record<string, unknown>).findUnique = originalFindUnique;
      }
    });

    it("harus menolak perubahan role atau isActive=false pada Administrator default (PATCH)", async () => {
      const defaultAdminId = "10000000-0000-0000-0000-000000000099";
      const defaultAdminRecord = {
        id: defaultAdminId,
        fullName: "Admin SITA",
        email: "admin@sita.example",
        role: UserRole.ADMIN,
        identifierNumber: "ADM-001",
        isActive: true,
        createdAt: new Date(),
      };

      const originalFindUnique = prisma.user.findUnique.bind(prisma.user);
      (prisma.user as unknown as Record<string, unknown>).findUnique = async (args: { where: { id?: string } }) => {
        if (args.where.id === adminUser.id) return { isActive: true };
        if (args.where.id === defaultAdminId) return defaultAdminRecord;
        return null;
      };

      try {
        const deactivateAttempt = await fetchJson(`${baseUrl}/api/admin/users/${defaultAdminId}`, {
          method: "PATCH",
          headers: makeAuthHeaders(adminToken),
          body: JSON.stringify({ isActive: false }),
        });
        assert.equal(deactivateAttempt.status, 403);
        assert.match(String(deactivateAttempt.body.message), /Administrator default tidak dapat dinonaktifkan/i);

        const roleAttempt = await fetchJson(`${baseUrl}/api/admin/users/${defaultAdminId}`, {
          method: "PATCH",
          headers: makeAuthHeaders(adminToken),
          body: JSON.stringify({ role: UserRole.STUDENT }),
        });
        assert.equal(roleAttempt.status, 403);
        assert.match(String(roleAttempt.body.message), /Role Administrator default tidak dapat diubah/i);
      } finally {
        (prisma.user as unknown as Record<string, unknown>).findUnique = originalFindUnique;
      }
    });

    it("harus menolak penonaktifan akun sendiri yang sedang login (DELETE /api/admin/users/:id)", async () => {
      const secondaryAdminId = "10000000-0000-0000-0000-000000000088";
      const secondaryAdmin: SafeUser = {
        id: secondaryAdminId,
        fullName: "Admin Kedua",
        email: "admin.kedua@sita.test",
        role: UserRole.ADMIN,
        identifierNumber: "ADM-002",
        isActive: true,
        createdAt: new Date(),
      };
      const secondaryToken = authService.generateToken(secondaryAdmin).token;

      const originalFindUnique = prisma.user.findUnique.bind(prisma.user);
      (prisma.user as unknown as Record<string, unknown>).findUnique = async (args: { where: { id?: string } }) => {
        if (args.where.id === secondaryAdminId) return secondaryAdmin;
        return null;
      };

      try {
        const { status, body } = await fetchJson(`${baseUrl}/api/admin/users/${secondaryAdminId}`, {
          method: "DELETE",
          headers: makeAuthHeaders(secondaryToken),
        });

        assert.equal(status, 403);
        assert.match(String(body.message), /menonaktifkan akun Anda sendiri/i);
      } finally {
        (prisma.user as unknown as Record<string, unknown>).findUnique = originalFindUnique;
      }
    });
  });
});
