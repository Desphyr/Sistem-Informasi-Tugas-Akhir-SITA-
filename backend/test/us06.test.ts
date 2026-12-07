process.env.NODE_ENV = "test";

import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { UserRole, ThesisTitleStatus, SessionStatus } from "@prisma/client";
import { createApplicationServer } from "../src/index.js";
import { authService, type SafeUser } from "../src/modules/auth/auth.service.js";
import { auditService } from "../src/modules/audit/audit.service.js";
import { evaluateSupervisionCompliance } from "../src/modules/supervision/supervision.service.js";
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

describe("US-06 & QA Bugfix Verification Suite", () => {
  let testServer: Server;
  let baseUrl: string;

  const adminUser: SafeUser = {
    id: "40000000-0000-0000-0000-000000000001",
    fullName: "Admin Koordinator TA",
    email: "admin.us06@sita.test",
    role: UserRole.ADMIN,
    identifierNumber: "ADM-006",
    isActive: true,
    createdAt: new Date("2026-12-01T00:00:00Z"),
  };

  const supervisorUser: SafeUser = {
    id: "40000000-0000-0000-0000-000000000002",
    fullName: "Dr. Pembimbing US-06",
    email: "dosen.us06@sita.test",
    role: UserRole.SUPERVISOR,
    identifierNumber: "198501012015011006",
    isActive: true,
    createdAt: new Date("2026-12-01T00:00:00Z"),
  };

  const studentUser: SafeUser = {
    id: "40000000-0000-0000-0000-000000000003",
    fullName: "Mahasiswa Uji US-06",
    email: "mhs.us06@sita.test",
    role: UserRole.STUDENT,
    identifierNumber: "120220601",
    isActive: true,
    createdAt: new Date("2026-12-01T00:00:00Z"),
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
  });

  // =========================================================================
  // 1. Unit Tests: Validasi Kelengkapan Parameter Wajib (FR-16)
  // =========================================================================
  describe("1. Unit Evaluasi Parameter Wajib & Kelengkapan Logbook (US-06)", () => {
    it("menandai BELUM_MEMENUHI jika sesi terverifikasi di bawah kuota minimal (mis. 3 dari 8)", () => {
      const sessions = Array.from({ length: 3 }, (_, idx) => ({
        id: `s-${idx + 1}`,
        status: SessionStatus.COMPLETED,
        isVerified: true,
        logbookNotes: `Catatan bimbingan ke-${idx + 1}`,
      }));

      const result = evaluateSupervisionCompliance(sessions, {
        minVerifiedSessions: 8,
        requireLogbookNotes: true,
      });

      assert.equal(result.eligible, false);
      assert.equal(result.status, "BELUM_MEMENUHI");
      assert.equal(result.verifiedSessions, 3);
      assert.equal(result.remainingSessions, 5);
      assert.equal(result.isQuotaMet, false);
      assert.ok(result.reasons.length >= 1);
    });

    it("menandai BELUM_MEMENUHI jika kuota sesi tercapai tetapi logbook belum lengkap", () => {
      const sessions = Array.from({ length: 8 }, (_, idx) => ({
        id: `s-${idx + 1}`,
        status: SessionStatus.COMPLETED,
        isVerified: true,
        logbookNotes: idx < 5 ? "Sudah diisi" : null,
      }));

      const result = evaluateSupervisionCompliance(sessions, {
        minVerifiedSessions: 8,
        requireLogbookNotes: true,
      });

      assert.equal(result.isQuotaMet, true);
      assert.equal(result.isLogbookComplete, false);
      assert.equal(result.eligible, false);
      assert.equal(result.status, "BELUM_MEMENUHI");
      assert.equal(result.logbookFilledSessions, 5);
    });

    it("menandai MEMENUHI jika sesi terverifikasi dan kelengkapan logbook memenuhi parameter minimal", () => {
      const sessions = Array.from({ length: 8 }, (_, idx) => ({
        id: `s-${idx + 1}`,
        status: SessionStatus.COMPLETED,
        isVerified: true,
        logbookNotes: `Hasil bimbingan sesi ${idx + 1}`,
      }));

      const result = evaluateSupervisionCompliance(sessions, {
        minVerifiedSessions: 8,
        requireLogbookNotes: true,
      });

      assert.equal(result.eligible, true);
      assert.equal(result.status, "MEMENUHI");
      assert.equal(result.isQuotaMet, true);
      assert.equal(result.isLogbookComplete, true);
      assert.equal(result.remainingSessions, 0);
      assert.equal(result.reasons.length, 0);
    });
  });

  // =========================================================================
  // 2. Pengaturan Parameter Wajib Bimbingan (Admin)
  // =========================================================================
  describe("2. Pengaturan Parameter Wajib (GET/PATCH /api/admin/supervision-parameters)", () => {
    it("menolak non-ADMIN (STUDENT / SUPERVISOR) mengubah parameter wajib (403)", async () => {
      const resStudent = await fetchJson(`${baseUrl}/api/admin/supervision-parameters`, {
        method: "PATCH",
        headers: makeAuthHeaders(studentToken),
        body: JSON.stringify({ minVerifiedSessions: 4 }),
      });
      assert.equal(resStudent.status, 403);

      const resLecturer = await fetchJson(`${baseUrl}/api/admin/supervision-parameters`, {
        method: "PATCH",
        headers: makeAuthHeaders(supervisorToken),
        body: JSON.stringify({ minVerifiedSessions: 4 }),
      });
      assert.equal(resLecturer.status, 403);
    });

    it("memvalidasi rentang parameter minVerifiedSessions (1..50)", async () => {
      const { status, body } = await fetchJson(`${baseUrl}/api/admin/supervision-parameters`, {
        method: "PATCH",
        headers: makeAuthHeaders(adminToken),
        body: JSON.stringify({ minVerifiedSessions: 0 }),
      });

      assert.equal(status, 400);
      assert.ok((body.message as string).includes("antara 1 hingga 50"));
    });

    it("Admin dapat memperbarui parameter wajib dan mencatat audit log dengan format standar", async () => {
      const paramId = "40000000-0000-0000-0000-000000000099";
      const originalFindUnique = prisma.supervisionParameter.findUnique.bind(
        prisma.supervisionParameter
      );
      const originalUpsert = prisma.supervisionParameter.upsert.bind(prisma.supervisionParameter);
      const originalAudit = auditService.record.bind(auditService);

      let capturedAudit: Record<string, unknown> | null = null;

      (prisma.supervisionParameter as unknown as Record<string, unknown>).findUnique = async () => ({
        id: paramId,
        key: "DEFAULT",
        minVerifiedSessions: 8,
        requireLogbookNotes: true,
        updatedById: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      (prisma.supervisionParameter as unknown as Record<string, unknown>).upsert = async () => ({
        id: paramId,
        key: "DEFAULT",
        minVerifiedSessions: 10,
        requireLogbookNotes: true,
        updatedById: adminUser.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      auditService.record = async (entry) => {
        capturedAudit = entry as unknown as Record<string, unknown>;
        return null;
      };

      try {
        const { status, body } = await fetchJson(`${baseUrl}/api/admin/supervision-parameters`, {
          method: "PATCH",
          headers: makeAuthHeaders(adminToken),
          body: JSON.stringify({ minVerifiedSessions: 10 }),
        });

        assert.equal(status, 200);
        const data = body.data as { parameter: { minVerifiedSessions: number } };
        assert.equal(data.parameter.minVerifiedSessions, 10);

        assert.ok(capturedAudit !== null);
        assert.equal(capturedAudit?.action, "SUPERVISION_PARAMETER_UPDATED");
        const changes = capturedAudit?.changes as Record<string, unknown>;
        assert.equal(changes.field, "minVerifiedSessions");
        assert.deepEqual(changes.oldValue, { minVerifiedSessions: 8 });
        assert.deepEqual(changes.newValue, { minVerifiedSessions: 10 });
      } finally {
        (prisma.supervisionParameter as unknown as Record<string, unknown>).findUnique =
          originalFindUnique;
        (prisma.supervisionParameter as unknown as Record<string, unknown>).upsert = originalUpsert;
        auditService.record = originalAudit;
      }
    });
  });

  // =========================================================================
  // 3. Indikator Kelayakan di Dashboard Mahasiswa, Dosen & Admin Compliance
  // =========================================================================
  describe("3. Indikator Kelayakan Administrasi pada Dashboard (AC-2 & AC-3)", () => {
    it("menampilkan indikator status kelayakan di dashboard mahasiswa dan dosen", async () => {
      const mockSupervision = {
        id: "40000000-0000-0000-0000-000000000021",
        studentId: studentUser.id,
        supervisorId: supervisorUser.id,
        thesisTitle: "Implementasi Validasi Kelayakan Bimbingan SITA",
        thesisTitleStatus: ThesisTitleStatus.PROVISIONAL,
        startedAt: new Date(),
        student: studentUser,
        supervisor: supervisorUser,
        sessions: [
          {
            id: "40000000-0000-0000-0000-000000000031",
            status: SessionStatus.COMPLETED,
            isVerified: true,
            logbookNotes: "Review BAB 1 selesai",
            _count: { revisionItems: 0, documents: 0 },
          },
        ],
      };

      const originalFindUnique = prisma.supervision.findUnique.bind(prisma.supervision);
      const originalFindMany = prisma.supervision.findMany.bind(prisma.supervision);
      (prisma.supervision as unknown as Record<string, unknown>).findUnique = async () =>
        mockSupervision;
      (prisma.supervision as unknown as Record<string, unknown>).findMany = async () => [
        mockSupervision,
      ];

      try {
        const studentRes = await fetchJson(`${baseUrl}/api/student/supervision`, {
          headers: makeAuthHeaders(studentToken),
        });
        assert.equal(studentRes.status, 200);
        const sData = studentRes.body.data as {
          eligibility: { verifiedSessions: number; minVerifiedSessions: number; status: string };
        };
        assert.equal(sData.eligibility.verifiedSessions, 1);
        assert.equal(sData.eligibility.minVerifiedSessions, 8);
        assert.equal(sData.eligibility.status, "BELUM_MEMENUHI");

        const lecturerRes = await fetchJson(`${baseUrl}/api/lecturer/students`, {
          headers: makeAuthHeaders(supervisorToken),
        });
        assert.equal(lecturerRes.status, 200);
        const lData = lecturerRes.body.data as {
          notEligibleCount: number;
          eligibleCount: number;
          supervisions: Array<{ eligibility: { status: string } }>;
        };
        assert.equal(lData.eligibleCount, 0);
        assert.equal(lData.notEligibleCount, 1);
        assert.equal(lData.supervisions[0]?.eligibility.status, "BELUM_MEMENUHI");

        const adminComplianceRes = await fetchJson(`${baseUrl}/api/admin/supervisions/compliance`, {
          headers: makeAuthHeaders(adminToken),
        });
        assert.equal(adminComplianceRes.status, 200);
        const cData = adminComplianceRes.body.data as {
          summary: { totalStudents: number; notEligibleCount: number };
        };
        assert.equal(cData.summary.totalStudents, 1);
        assert.equal(cData.summary.notEligibleCount, 1);
      } finally {
        (prisma.supervision as unknown as Record<string, unknown>).findUnique = originalFindUnique;
        (prisma.supervision as unknown as Record<string, unknown>).findMany = originalFindMany;
      }
    });
  });

  // =========================================================================
  // 4. Regresi Bugfix QA (BUG-02, Non-UUID 400, Logout Revocation, Nonaktif Token, Login NIM)
  // =========================================================================
  describe("4. Verifikasi Perbaikan Bug Laporan QA", () => {
    it("BUG-02: endpoint portal mengembalikan 503 (bukan 200 kosong) jika DB tidak terhubung", async () => {
      const originalFindUnique = prisma.supervision.findUnique.bind(prisma.supervision);
      const originalFindMany = prisma.supervision.findMany.bind(prisma.supervision);

      const dbDownError = new Error("Can't reach database server at `localhost:5432`");
      dbDownError.name = "PrismaClientInitializationError";

      (prisma.supervision as unknown as Record<string, unknown>).findUnique = async () => {
        throw dbDownError;
      };
      (prisma.supervision as unknown as Record<string, unknown>).findMany = async () => {
        throw dbDownError;
      };

      try {
        const studentRes = await fetchJson(`${baseUrl}/api/student/supervision`, {
          headers: makeAuthHeaders(studentToken),
        });
        assert.equal(studentRes.status, 503);

        const lecturerRes = await fetchJson(`${baseUrl}/api/lecturer/students`, {
          headers: makeAuthHeaders(supervisorToken),
        });
        assert.equal(lecturerRes.status, 503);
      } finally {
        (prisma.supervision as unknown as Record<string, unknown>).findUnique = originalFindUnique;
        (prisma.supervision as unknown as Record<string, unknown>).findMany = originalFindMany;
      }
    });

    it("parameter :id non-UUID harus mengembalikan 400 Bad Request (bukan 500)", async () => {
      const resSup = await fetchJson(`${baseUrl}/api/supervisions/not-a-uuid`, {
        headers: makeAuthHeaders(adminToken),
      });
      assert.equal(resSup.status, 400);

      const resUser = await fetchJson(`${baseUrl}/api/admin/users/not-a-uuid`, {
        headers: makeAuthHeaders(adminToken),
      });
      assert.equal(resUser.status, 400);

      const resAudit = await fetchJson(`${baseUrl}/api/audit/logs?actorId=not-a-uuid`, {
        headers: makeAuthHeaders(adminToken),
      });
      assert.equal(resAudit.status, 400);
    });

    it("token yang sudah logout harus dicabut dan ditolak dengan 401 saat dipakai ulang", async () => {
      const sessionToken = authService.generateToken(studentUser).token;

      const logoutRes = await fetchJson(`${baseUrl}/auth/logout`, {
        method: "POST",
        headers: makeAuthHeaders(sessionToken),
      });
      assert.equal(logoutRes.status, 200);

      const reuseRes = await fetchJson(`${baseUrl}/api/me/dashboard`, {
        headers: makeAuthHeaders(sessionToken),
      });
      assert.equal(reuseRes.status, 401);
      assert.ok((reuseRes.body.message as string).includes("diakhiri"));
    });

    it("token lama milik akun yang baru dinonaktifkan harus ditolak dengan 401", async () => {
      const deactivatedUser: SafeUser = {
        id: "40000000-0000-0000-0000-000000000077",
        fullName: "Akun Baru Dinonaktifkan",
        email: "nonaktif.token@sita.test",
        role: UserRole.STUDENT,
        identifierNumber: "120220777",
        isActive: false,
        createdAt: new Date(),
      };
      const oldToken = authService.generateToken(deactivatedUser).token;

      const originalFindUnique = prisma.user.findUnique.bind(prisma.user);
      (prisma.user as unknown as Record<string, unknown>).findUnique = async (args: {
        where: { id?: string };
      }) => {
        if (args.where.id === deactivatedUser.id) {
          return { isActive: false };
        }
        return null;
      };

      try {
        const res = await fetchJson(`${baseUrl}/api/me/dashboard`, {
          headers: makeAuthHeaders(oldToken),
        });
        assert.equal(res.status, 401);
        assert.ok((res.body.message as string).includes("dinonaktifkan"));
      } finally {
        (prisma.user as unknown as Record<string, unknown>).findUnique = originalFindUnique;
      }
    });

    it("login mendukung identifier NIM/NIP selain email", async () => {
      const passwordHash = await authService.hashPassword("Password123!");
      const originalFindUnique = prisma.user.findUnique.bind(prisma.user);
      const originalAudit = auditService.record.bind(auditService);

      (prisma.user as unknown as Record<string, unknown>).findUnique = async (args: {
        where: { identifierNumber?: string };
      }) => {
        if (args.where.identifierNumber === "120220601") {
          return {
            ...studentUser,
            passwordHash,
            updatedAt: new Date(),
          };
        }
        return null;
      };
      auditService.record = async () => null;

      try {
        const { status, body } = await fetchJson(`${baseUrl}/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            identifier: "120220601",
            password: "Password123!",
          }),
        });
        assert.equal(status, 200);
        const data = body.data as { token: string; user: SafeUser };
        assert.ok(data.token);
        assert.equal(data.user.identifierNumber, "120220601");
      } finally {
        (prisma.user as unknown as Record<string, unknown>).findUnique = originalFindUnique;
        auditService.record = originalAudit;
      }
    });
  });
});
