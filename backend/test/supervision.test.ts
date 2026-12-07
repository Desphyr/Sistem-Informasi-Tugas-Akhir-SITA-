process.env.NODE_ENV = "test";

import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { UserRole, ThesisTitleStatus } from "@prisma/client";
import { createApplicationServer } from "../src/index.js";
import { authService, type SafeUser } from "../src/modules/auth/auth.service.js";
import { supervisionService } from "../src/modules/supervision/supervision.service.js";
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

describe("US-05: Penetapan Dosen Pembimbing & Judul Sementara", () => {
  let testServer: Server;
  let baseUrl: string;

  const adminUser: SafeUser = {
    id: "20000000-0000-0000-0000-000000000001",
    fullName: "Admin Akademik",
    email: "admin.akademik@sita.test",
    role: UserRole.ADMIN,
    identifierNumber: "ADM-999",
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
  };

  const supervisorUser: SafeUser = {
    id: "20000000-0000-0000-0000-000000000002",
    fullName: "Dr. Pembimbing Utama",
    email: "dosen.pembimbing@sita.test",
    role: UserRole.SUPERVISOR,
    identifierNumber: "197501012000031001",
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
  };

  const studentUser: SafeUser = {
    id: "20000000-0000-0000-0000-000000000003",
    fullName: "Mahasiswa Tingkat Akhir",
    email: "mhs.ta@sita.test",
    role: UserRole.STUDENT,
    identifierNumber: "120220100",
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
  };

  const otherStudentUser: SafeUser = {
    id: "20000000-0000-0000-0000-000000000004",
    fullName: "Mahasiswa Kedua",
    email: "mhs.kedua@sita.test",
    role: UserRole.STUDENT,
    identifierNumber: "120220101",
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
  };

  let adminToken: string;
  let supervisorToken: string;
  let studentToken: string;
  let otherStudentToken: string;

  before(async () => {
    adminToken = authService.generateToken(adminUser).token;
    supervisorToken = authService.generateToken(supervisorUser).token;
    studentToken = authService.generateToken(studentUser).token;
    otherStudentToken = authService.generateToken(otherStudentUser).token;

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
  // 1. RBAC & Akses Autorisasi
  // =========================================================================
  describe("1. RBAC & Autorisasi Endpoint Penetapan Pembimbing", () => {
    it("harus menolak request tanpa token autentikasi (401)", async () => {
      const { status, body } = await fetchJson(`${baseUrl}/api/admin/supervisions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: studentUser.id,
          supervisorId: supervisorUser.id,
          thesisTitle: "Rancang Bangun Sistem Informasi",
        }),
      });

      assert.equal(status, 401);
      assert.equal(body.statusCode, 401);
    });

    it("harus menolak role Dosen/Supervisor melakukan penetapan pembimbing (403)", async () => {
      const { status, body } = await fetchJson(`${baseUrl}/api/admin/supervisions`, {
        method: "POST",
        headers: makeAuthHeaders(supervisorToken),
        body: JSON.stringify({
          studentId: studentUser.id,
          supervisorId: supervisorUser.id,
          thesisTitle: "Rancang Bangun Sistem Informasi",
        }),
      });

      assert.equal(status, 403);
      assert.equal(body.statusCode, 403);
    });

    it("harus menolak role Mahasiswa/Student melakukan penetapan pembimbing (403)", async () => {
      const { status, body } = await fetchJson(`${baseUrl}/api/admin/supervisions`, {
        method: "POST",
        headers: makeAuthHeaders(studentToken),
        body: JSON.stringify({
          studentId: studentUser.id,
          supervisorId: supervisorUser.id,
          thesisTitle: "Rancang Bangun Sistem Informasi",
        }),
      });

      assert.equal(status, 403);
      assert.equal(body.statusCode, 403);
    });
  });

  // =========================================================================
  // 2. Validasi Input & Integritas Data (AC-1 & AC-2)
  // =========================================================================
  describe("2. Validasi Input & Pencegahan Data Tidak Valid", () => {
    it("harus menolak jika judul sementara kurang dari 5 karakter (400)", async () => {
      const { status, body } = await fetchJson(`${baseUrl}/api/admin/supervisions`, {
        method: "POST",
        headers: makeAuthHeaders(adminToken),
        body: JSON.stringify({
          studentId: studentUser.id,
          supervisorId: supervisorUser.id,
          thesisTitle: "TA", // Kurang dari 5 karakter
        }),
      });

      assert.equal(status, 400);
      assert.ok((body.message as string).includes("minimal 5 karakter"));
    });

    it("harus menolak jika studentId bukan format UUID yang valid (400)", async () => {
      const { status, body } = await fetchJson(`${baseUrl}/api/admin/supervisions`, {
        method: "POST",
        headers: makeAuthHeaders(adminToken),
        body: JSON.stringify({
          studentId: "invalid-uuid-123",
          supervisorId: supervisorUser.id,
          thesisTitle: "Rancang Bangun Sistem Informasi",
        }),
      });

      assert.equal(status, 400);
      assert.ok((body.message as string).includes("format UUID yang valid"));
    });

    it("harus menolak jika studentId dan supervisorId sama (400)", async () => {
      const { status, body } = await fetchJson(`${baseUrl}/api/admin/supervisions`, {
        method: "POST",
        headers: makeAuthHeaders(adminToken),
        body: JSON.stringify({
          studentId: studentUser.id,
          supervisorId: studentUser.id,
          thesisTitle: "Rancang Bangun Sistem Informasi",
        }),
      });

      assert.equal(status, 400);
      assert.ok((body.message as string).includes("tidak boleh sama"));
    });

    it("harus menolak jika mahasiswa tidak ditemukan (404)", async () => {
      const originalFindUnique = prisma.user.findUnique.bind(prisma.user);
      (prisma.user as unknown as Record<string, unknown>).findUnique = async () => null;

      try {
        const { status, body } = await fetchJson(`${baseUrl}/api/admin/supervisions`, {
          method: "POST",
          headers: makeAuthHeaders(adminToken),
          body: JSON.stringify({
            studentId: studentUser.id,
            supervisorId: supervisorUser.id,
            thesisTitle: "Rancang Bangun Sistem Informasi",
          }),
        });

        assert.equal(status, 404);
        assert.ok((body.message as string).includes("Mahasiswa tidak ditemukan"));
      } finally {
        (prisma.user as unknown as Record<string, unknown>).findUnique = originalFindUnique;
      }
    });

    it("harus menolak jika pengguna mahasiswa memiliki role bukan STUDENT (400)", async () => {
      const originalFindUnique = prisma.user.findUnique.bind(prisma.user);
      (prisma.user as unknown as Record<string, unknown>).findUnique = async (args: { where: { id?: string } }) => {
        if (args.where.id === studentUser.id) {
          return { ...studentUser, role: UserRole.SUPERVISOR, isActive: true };
        }
        return null;
      };

      try {
        const { status, body } = await fetchJson(`${baseUrl}/api/admin/supervisions`, {
          method: "POST",
          headers: makeAuthHeaders(adminToken),
          body: JSON.stringify({
            studentId: studentUser.id,
            supervisorId: supervisorUser.id,
            thesisTitle: "Rancang Bangun Sistem Informasi",
          }),
        });

        assert.equal(status, 400);
        assert.ok((body.message as string).includes("tidak memiliki role STUDENT"));
      } finally {
        (prisma.user as unknown as Record<string, unknown>).findUnique = originalFindUnique;
      }
    });

    it("harus menolak jika akun mahasiswa atau dosen berstatus nonaktif (400)", async () => {
      const originalFindUnique = prisma.user.findUnique.bind(prisma.user);
      (prisma.user as unknown as Record<string, unknown>).findUnique = async (args: { where: { id?: string } }) => {
        if (args.where.id === studentUser.id) {
          return { ...studentUser, role: UserRole.STUDENT, isActive: false }; // nonaktif
        }
        return null;
      };

      try {
        const { status, body } = await fetchJson(`${baseUrl}/api/admin/supervisions`, {
          method: "POST",
          headers: makeAuthHeaders(adminToken),
          body: JSON.stringify({
            studentId: studentUser.id,
            supervisorId: supervisorUser.id,
            thesisTitle: "Rancang Bangun Sistem Informasi",
          }),
        });

        assert.equal(status, 400);
        assert.ok((body.message as string).includes("tidak berstatus aktif"));
      } finally {
        (prisma.user as unknown as Record<string, unknown>).findUnique = originalFindUnique;
      }
    });

    it("harus menolak jika dosen pembimbing memiliki role bukan SUPERVISOR (400)", async () => {
      const originalFindUnique = prisma.user.findUnique.bind(prisma.user);
      (prisma.user as unknown as Record<string, unknown>).findUnique = async (args: { where: { id?: string } }) => {
        if (args.where.id === studentUser.id) {
          return { ...studentUser, role: UserRole.STUDENT, isActive: true };
        }
        if (args.where.id === supervisorUser.id) {
          return { ...supervisorUser, role: UserRole.STUDENT, isActive: true }; // role salah
        }
        return null;
      };

      try {
        const { status, body } = await fetchJson(`${baseUrl}/api/admin/supervisions`, {
          method: "POST",
          headers: makeAuthHeaders(adminToken),
          body: JSON.stringify({
            studentId: studentUser.id,
            supervisorId: supervisorUser.id,
            thesisTitle: "Rancang Bangun Sistem Informasi",
          }),
        });

        assert.equal(status, 400);
        assert.ok((body.message as string).includes("tidak memiliki role SUPERVISOR"));
      } finally {
        (prisma.user as unknown as Record<string, unknown>).findUnique = originalFindUnique;
      }
    });

    it("harus menolak penetapan ganda jika mahasiswa sudah memiliki pembimbing (409 Conflict)", async () => {
      const originalFindUniqueUser = prisma.user.findUnique.bind(prisma.user);
      const originalFindUniqueSupervision = prisma.supervision.findUnique.bind(prisma.supervision);

      (prisma.user as unknown as Record<string, unknown>).findUnique = async (args: { where: { id?: string } }) => {
        if (args.where.id === studentUser.id) return { ...studentUser, role: UserRole.STUDENT, isActive: true };
        if (args.where.id === supervisorUser.id) return { ...supervisorUser, role: UserRole.SUPERVISOR, isActive: true };
        return null;
      };

      (prisma.supervision as unknown as Record<string, unknown>).findUnique = async (args: { where: { studentId?: string } }) => {
        if (args.where.studentId === studentUser.id) {
          return { id: "existing-supervision-id", studentId: studentUser.id, supervisorId: supervisorUser.id };
        }
        return null;
      };

      try {
        const { status, body } = await fetchJson(`${baseUrl}/api/admin/supervisions`, {
          method: "POST",
          headers: makeAuthHeaders(adminToken),
          body: JSON.stringify({
            studentId: studentUser.id,
            supervisorId: supervisorUser.id,
            thesisTitle: "Judul Baru Yang Dicoba",
          }),
        });

        assert.equal(status, 409);
        assert.ok((body.message as string).includes("sudah memiliki dosen pembimbing"));
      } finally {
        (prisma.user as unknown as Record<string, unknown>).findUnique = originalFindUniqueUser;
        (prisma.supervision as unknown as Record<string, unknown>).findUnique = originalFindUniqueSupervision;
      }
    });
  });

  // =========================================================================
  // 3. Keberhasilan Penetapan Pembimbing & Judul PROVISIONAL (AC-1, AC-2, AC-3, AC-5)
  // =========================================================================
  describe("3. Keberhasilan Penetapan Pembimbing & Status Judul PROVISIONAL", () => {
    it("harus berhasil menetapkan pembimbing dengan status judul PROVISIONAL dan mencatat audit log", async () => {
      const mockCreatedSupervision = {
        id: "supervision-new-001",
        studentId: studentUser.id,
        supervisorId: supervisorUser.id,
        thesisTitle: "Analisis Sentimen Menggunakan Transformer pada SITA",
        thesisTitleStatus: ThesisTitleStatus.PROVISIONAL,
        startedAt: new Date("2026-12-01T00:00:00Z"),
        student: studentUser,
        supervisor: supervisorUser,
      };

      const originalFindUniqueUser = prisma.user.findUnique.bind(prisma.user);
      const originalFindUniqueSupervision = prisma.supervision.findUnique.bind(prisma.supervision);
      const originalTransaction = prisma.$transaction.bind(prisma);
      const originalAuditRecord = auditService.record.bind(auditService);

      let capturedAuditData: Record<string, unknown> | null = null;

      (prisma.user as unknown as Record<string, unknown>).findUnique = async (args: { where: { id?: string } }) => {
        if (args.where.id === studentUser.id) return { ...studentUser, role: UserRole.STUDENT, isActive: true };
        if (args.where.id === supervisorUser.id) return { ...supervisorUser, role: UserRole.SUPERVISOR, isActive: true };
        return null;
      };

      (prisma.supervision as unknown as Record<string, unknown>).findUnique = async () => null;

      // Mock transaction
      (prisma as unknown as Record<string, unknown>).$transaction = async (fn: (tx: unknown) => Promise<unknown>) => {
        const txMock = {
          supervision: {
            create: async () => mockCreatedSupervision,
          },
        };
        return fn(txMock);
      };

      auditService.record = async (entry) => {
        capturedAuditData = entry as unknown as Record<string, unknown>;
        return null;
      };

      try {
        const { status, body } = await fetchJson(`${baseUrl}/api/admin/supervisions`, {
          method: "POST",
          headers: makeAuthHeaders(adminToken),
          body: JSON.stringify({
            studentId: studentUser.id,
            supervisorId: supervisorUser.id,
            thesisTitle: "Analisis Sentimen Menggunakan Transformer pada SITA",
          }),
        });

        assert.equal(status, 201);
        assert.equal(body.statusCode, 201);

        const data = body.data as { supervision: Record<string, unknown> };
        assert.equal(data.supervision.studentId, studentUser.id);
        assert.equal(data.supervision.supervisorId, supervisorUser.id);
        assert.equal(data.supervision.thesisTitle, "Analisis Sentimen Menggunakan Transformer pada SITA");
        assert.equal(data.supervision.thesisTitleStatus, "PROVISIONAL");

        // Verifikasi audit log
        assert.ok(capturedAuditData !== null);
        assert.equal(capturedAuditData?.action, "SUPERVISOR_ASSIGNED");
        assert.equal(capturedAuditData?.actorId, adminUser.id);
        assert.equal(capturedAuditData?.entityType, "supervision");
      } finally {
        (prisma.user as unknown as Record<string, unknown>).findUnique = originalFindUniqueUser;
        (prisma.supervision as unknown as Record<string, unknown>).findUnique = originalFindUniqueSupervision;
        (prisma as unknown as Record<string, unknown>).$transaction = originalTransaction;
        auditService.record = originalAuditRecord;
      }
    });
  });

  // =========================================================================
  // 4. Integrasi Portal Mahasiswa dan Dosen (AC-4)
  // =========================================================================
  describe("4. Tampilan Relasi Pembimbing pada Portal Dosen dan Mahasiswa", () => {
    it("mahasiswa dapat melihat data pembimbing dan judul tugas akhir sementara miliknya (GET /api/student/supervision)", async () => {
      const mockSupervision = {
        id: "supervision-view-001",
        studentId: studentUser.id,
        supervisorId: supervisorUser.id,
        thesisTitle: "Judul Sementara Mahasiswa SITA",
        thesisTitleStatus: ThesisTitleStatus.PROVISIONAL,
        startedAt: new Date(),
        student: studentUser,
        supervisor: supervisorUser,
      };

      const originalFindUnique = prisma.supervision.findUnique.bind(prisma.supervision);
      (prisma.supervision as unknown as Record<string, unknown>).findUnique = async (args: { where: { studentId?: string } }) => {
        if (args.where.studentId === studentUser.id) return mockSupervision;
        return null;
      };

      try {
        const { status, body } = await fetchJson(`${baseUrl}/api/student/supervision`, {
          headers: makeAuthHeaders(studentToken),
        });

        assert.equal(status, 200);
        const data = body.data as { supervision: Record<string, unknown> };
        assert.equal(data.supervision.thesisTitle, "Judul Sementara Mahasiswa SITA");
        assert.equal(data.supervision.thesisTitleStatus, "PROVISIONAL");
        assert.equal(data.supervision.studentId, studentUser.id);
      } finally {
        (prisma.supervision as unknown as Record<string, unknown>).findUnique = originalFindUnique;
      }
    });

    it("dosen pembimbing dapat melihat daftar mahasiswa bimbingan beserta judul sementaranya (GET /api/lecturer/students)", async () => {
      const mockSupervisions = [
        {
          id: "sup-lec-01",
          studentId: studentUser.id,
          supervisorId: supervisorUser.id,
          thesisTitle: "Judul TA Mahasiswa Pertama",
          thesisTitleStatus: ThesisTitleStatus.PROVISIONAL,
          startedAt: new Date(),
          student: studentUser,
          supervisor: supervisorUser,
        },
        {
          id: "sup-lec-02",
          studentId: otherStudentUser.id,
          supervisorId: supervisorUser.id,
          thesisTitle: "Judul TA Mahasiswa Kedua",
          thesisTitleStatus: ThesisTitleStatus.PROVISIONAL,
          startedAt: new Date(),
          student: otherStudentUser,
          supervisor: supervisorUser,
        },
      ];

      const originalFindMany = prisma.supervision.findMany.bind(prisma.supervision);
      (prisma.supervision as unknown as Record<string, unknown>).findMany = async (args: { where: { supervisorId?: string } }) => {
        if (args.where.supervisorId === supervisorUser.id) return mockSupervisions;
        return [];
      };

      try {
        const { status, body } = await fetchJson(`${baseUrl}/api/lecturer/students`, {
          headers: makeAuthHeaders(supervisorToken),
        });

        assert.equal(status, 200);
        const data = body.data as { totalStudents: number; supervisions: Array<Record<string, unknown>> };
        assert.equal(data.totalStudents, 2);
        assert.equal(data.supervisions.length, 2);
        assert.equal(data.supervisions[0]?.thesisTitle, "Judul TA Mahasiswa Pertama");
      } finally {
        (prisma.supervision as unknown as Record<string, unknown>).findMany = originalFindMany;
      }
    });
  });

  // =========================================================================
  // 5. Pembaruan Judul Sementara oleh Admin & Audit Logging
  // =========================================================================
  describe("5. Pembaruan Judul Sementara (PATCH /api/admin/supervisions/:id/title)", () => {
    it("admin dapat memperbarui judul sementara dan tercatat di audit log", async () => {
      const targetSupervisionId = "20000000-0000-0000-0000-000000000051";
      const existingSupervision = {
        id: targetSupervisionId,
        studentId: studentUser.id,
        supervisorId: supervisorUser.id,
        thesisTitle: "Judul Lama Awal",
        thesisTitleStatus: ThesisTitleStatus.PROVISIONAL,
        startedAt: new Date(),
      };

      const updatedSupervision = {
        ...existingSupervision,
        thesisTitle: "Judul Baru Yang Telah Diperbaiki Oleh Admin",
      };

      const originalFindUnique = prisma.supervision.findUnique.bind(prisma.supervision);
      const originalUpdate = prisma.supervision.update.bind(prisma.supervision);
      const originalAudit = auditService.record.bind(auditService);

      let capturedAudit: Record<string, unknown> | null = null;

      (prisma.supervision as unknown as Record<string, unknown>).findUnique = async () => existingSupervision;
      (prisma.supervision as unknown as Record<string, unknown>).update = async () => updatedSupervision;
      auditService.record = async (entry) => {
        capturedAudit = entry as unknown as Record<string, unknown>;
        return null;
      };

      try {
        const { status, body } = await fetchJson(
          `${baseUrl}/api/admin/supervisions/${targetSupervisionId}/title`,
          {
            method: "PATCH",
            headers: makeAuthHeaders(adminToken),
            body: JSON.stringify({
              thesisTitle: "Judul Baru Yang Telah Diperbaiki Oleh Admin",
            }),
          }
        );

        assert.equal(status, 200);
        const data = body.data as { supervision: Record<string, unknown> };
        assert.equal(data.supervision.thesisTitle, "Judul Baru Yang Telah Diperbaiki Oleh Admin");

        assert.ok(capturedAudit !== null);
        assert.equal(capturedAudit?.action, "THESIS_TITLE_UPDATED");
        assert.equal(capturedAudit?.actorId, adminUser.id);
      } finally {
        (prisma.supervision as unknown as Record<string, unknown>).findUnique = originalFindUnique;
        (prisma.supervision as unknown as Record<string, unknown>).update = originalUpdate;
        auditService.record = originalAudit;
      }
    });

    it("menolak mahasiswa yang mencoba mengubah judul melalui endpoint admin (403)", async () => {
      const { status } = await fetchJson(
        `${baseUrl}/api/admin/supervisions/20000000-0000-0000-0000-000000000051/title`,
        {
          method: "PATCH",
          headers: makeAuthHeaders(studentToken),
          body: JSON.stringify({
            thesisTitle: "Upaya Mahasiswa Mengubah Judul Ilegal",
          }),
        }
      );

      assert.equal(status, 403);
    });
  });
});
