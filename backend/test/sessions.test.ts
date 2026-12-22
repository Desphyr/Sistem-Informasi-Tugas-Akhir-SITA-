process.env.NODE_ENV = "test";

import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { after, before, describe, it } from "node:test";
import {
  NotificationType,
  Prisma,
  SessionStatus,
  SessionVerificationStatus,
  UserRole,
} from "@prisma/client";
import { createApplicationServer } from "../src/index.js";
import { prisma } from "../src/config/prisma.js";
import { authService, type SafeUser } from "../src/modules/auth/auth.service.js";
import {
  validateCreateSessionNoteInput,
  validateSessionReviewInput,
  validateUpdateSessionNoteInput,
} from "../src/modules/session/session.validation.js";

const studentA: SafeUser = {
  id: "40000000-0000-0000-0000-000000000001",
  fullName: "Mahasiswa A",
  email: "mahasiswa.a@sita.test",
  role: UserRole.STUDENT,
  createdAt: new Date("2026-01-01T00:00:00Z"),
};
const studentB: SafeUser = {
  id: "40000000-0000-0000-0000-000000000002",
  fullName: "Mahasiswa B",
  email: "mahasiswa.b@sita.test",
  role: UserRole.STUDENT,
  createdAt: new Date("2026-01-01T00:00:00Z"),
};
const supervisorA: SafeUser = {
  id: "40000000-0000-0000-0000-000000000003",
  fullName: "Dosen A",
  email: "dosen.a@sita.test",
  role: UserRole.SUPERVISOR,
  createdAt: new Date("2026-01-01T00:00:00Z"),
};
const supervisorB: SafeUser = {
  id: "40000000-0000-0000-0000-000000000004",
  fullName: "Dosen B",
  email: "dosen.b@sita.test",
  role: UserRole.SUPERVISOR,
  createdAt: new Date("2026-01-01T00:00:00Z"),
};
const supervisionId = "40000000-0000-0000-0000-000000000010";
const sessionId = "40000000-0000-0000-0000-000000000011";

function headersFor(user: SafeUser): Record<string, string> {
  return {
    Authorization: `Bearer ${authService.generateToken(user).token}`,
    "Content-Type": "application/json",
  };
}

async function fetchJson(url: string, options: RequestInit = {}) {
  const response = await fetch(url, options);
  return { status: response.status, body: await response.json() as Record<string, unknown> };
}

function replaceMethod(target: object, key: string, implementation: unknown): () => void {
  const record = target as unknown as Record<string, unknown>;
  const original = record[key];
  record[key] = implementation;
  return () => {
    record[key] = original;
  };
}

function mockTransaction(tx: object): () => void {
  return replaceMethod(
    prisma,
    "$transaction",
    async (work: (transaction: Prisma.TransactionClient) => Promise<unknown>) =>
      work(tx as unknown as Prisma.TransactionClient)
  );
}

function validNote(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    scheduledAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    modality: "OFFLINE",
    topic: "Review Bab 1",
    discussionSummary: "Membahas fokus penelitian.",
    supervisorGuidance: "Perjelas rumusan masalah.",
    followUp: "Mahasiswa memperbarui Bab 1.",
    ...overrides,
  };
}

describe("US-11 session notes", () => {
  let server: Server;
  let baseUrl: string;

  before(async () => {
    server = createApplicationServer();
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => {
        const address = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  });

  it("validates required note fields and rejects future or timezone-free session times", () => {
    assert.equal(validateCreateSessionNoteInput(validNote()).valid, true);
    assert.equal(
      validateCreateSessionNoteInput(validNote({ discussionSummary: " " })).valid,
      false
    );
    assert.equal(
      validateCreateSessionNoteInput(
        validNote({ scheduledAt: new Date(Date.now() + 60_000).toISOString() })
      ).valid,
      false
    );
    assert.equal(
      validateUpdateSessionNoteInput(
        validNote({ scheduledAt: "2026-12-21T10:00:00" })
      ).valid,
      false
    );
  });

  it("requires explanatory feedback when asking for a correction", () => {
    assert.equal(
      validateSessionReviewInput({ decision: SessionVerificationStatus.PERLU_PERBAIKAN }).valid,
      false
    );
    assert.equal(
      validateSessionReviewInput({
        decision: SessionVerificationStatus.PERLU_PERBAIKAN,
        supervisorFeedback: "Perjelas hasil diskusi.",
      }).valid,
      true
    );
    assert.equal(
      validateSessionReviewInput({ decision: SessionVerificationStatus.MENUNGGU_VERIFIKASI }).valid,
      false
    );
  });

  it("creates an ad-hoc note as completed, pending verification, and audited", async () => {
    let createdData: Record<string, unknown> | undefined;
    let auditData: Record<string, unknown> | undefined;
    const tx = {
      supervision: {
        findUnique: async () => ({ id: supervisionId }),
      },
      session: {
        create: async (args: { data: Record<string, unknown> }) => {
          createdData = args.data;
          return { id: sessionId, ...args.data, scheduleRequest: null };
        },
      },
      changeLog: {
        create: async (args: { data: Record<string, unknown> }) => {
          auditData = args.data;
          return {};
        },
      },
    };
    const restoreTransaction = mockTransaction(tx);
    try {
      const response = await fetchJson(`${baseUrl}/api/student/sessions`, {
        method: "POST",
        headers: headersFor(studentA),
        body: JSON.stringify(validNote()),
      });
      const data = response.body.data as Record<string, unknown>;
      assert.equal(response.status, 201);
      assert.equal(data.status, "COMPLETED");
      assert.equal(data.verificationStatus, SessionVerificationStatus.MENUNGGU_VERIFIKASI);
      assert.equal(data.isVerified, false);
      assert.equal(createdData?.submittedById, studentA.id);
      assert.match(String(createdData?.logbookNotes), /Hasil Diskusi: Membahas fokus penelitian\./);
      assert.equal(auditData?.actorId, studentA.id);
      assert.equal(auditData?.action, "SESSION_NOTE_SUBMITTED");
    } finally {
      restoreTransaction();
    }
  });

  it("rejects a non-approved schedule request without creating a note", async () => {
    let created = false;
    const tx = {
      supervision: {
        findUnique: async () => ({ id: supervisionId }),
      },
      scheduleRequest: {
        findUnique: async () => ({ supervisionId, status: "PENDING" }),
      },
      session: {
        create: async () => {
          created = true;
          return {};
        },
      },
      changeLog: { create: async () => ({}) },
    };
    const restoreTransaction = mockTransaction(tx);
    try {
      const response = await fetchJson(`${baseUrl}/api/student/sessions`, {
        method: "POST",
        headers: headersFor(studentA),
        body: JSON.stringify(
          validNote({ scheduleRequestId: "40000000-0000-0000-0000-000000000020" })
        ),
      });
      assert.equal(response.status, 409);
      assert.equal(created, false);
    } finally {
      restoreTransaction();
    }
  });

  it("allows only the owning student to resubmit a note after correction", async () => {
    let updatedData: Record<string, unknown> | undefined;
    const tx = {
      session: {
        findUnique: async () => ({
          id: sessionId,
          supervision: { studentId: studentA.id },
          verificationStatus: SessionVerificationStatus.PERLU_PERBAIKAN,
        }),
        update: async (args: { data: Record<string, unknown> }) => {
          updatedData = args.data;
          return { id: sessionId, ...args.data, scheduleRequest: null };
        },
      },
      changeLog: { create: async () => ({}) },
    };
    const restoreTransaction = mockTransaction(tx);
    try {
      const response = await fetchJson(`${baseUrl}/api/student/sessions/${sessionId}`, {
        method: "PATCH",
        headers: headersFor(studentA),
        body: JSON.stringify(validNote()),
      });
      assert.equal(response.status, 200);
      assert.equal(updatedData?.verificationStatus, SessionVerificationStatus.MENUNGGU_VERIFIKASI);
      assert.equal(updatedData?.isVerified, false);
      assert.equal(updatedData?.submittedAt instanceof Date, true);
    } finally {
      restoreTransaction();
    }
  });

  it("denies a different student access to another student's session", async () => {
    let updated = false;
    const tx = {
      session: {
        findUnique: async () => ({
          id: sessionId,
          supervision: { studentId: studentB.id },
          verificationStatus: SessionVerificationStatus.PERLU_PERBAIKAN,
        }),
        update: async () => {
          updated = true;
          return {};
        },
      },
      changeLog: { create: async () => ({}) },
    };
    const restoreTransaction = mockTransaction(tx);
    try {
      const response = await fetchJson(`${baseUrl}/api/student/sessions/${sessionId}`, {
        method: "PATCH",
        headers: headersFor(studentA),
        body: JSON.stringify(validNote()),
      });
      assert.equal(response.status, 403);
      assert.equal(updated, false);
    } finally {
      restoreTransaction();
    }
  });

  it("rejects edits unless the note was returned for correction", async () => {
    let updated = false;
    const tx = {
      session: {
        findUnique: async () => ({
          id: sessionId,
          supervision: { studentId: studentA.id },
          verificationStatus: SessionVerificationStatus.TERVERIFIKASI,
        }),
        update: async () => {
          updated = true;
          return {};
        },
      },
      changeLog: { create: async () => ({}) },
    };
    const restoreTransaction = mockTransaction(tx);
    try {
      const response = await fetchJson(`${baseUrl}/api/student/sessions/${sessionId}`, {
        method: "PATCH",
        headers: headersFor(studentA),
        body: JSON.stringify(validNote()),
      });
      assert.equal(response.status, 409);
      assert.equal(updated, false);
    } finally {
      restoreTransaction();
    }
  });

  it("limits lecturer session lists to the assigned supervisor", async () => {
    let listCalled = false;
    const tx = {
      supervision: {
        findUnique: async () => ({
          id: supervisionId,
          supervisorId: "40000000-0000-0000-0000-000000000099",
        }),
      },
      session: {
        findMany: async () => {
          listCalled = true;
          return [];
        },
      }
    };
    const restoreTransaction = mockTransaction(tx);
    try {
      const response = await fetchJson(
        `${baseUrl}/api/lecturer/students/${studentA.id}/sessions`,
        { headers: headersFor(supervisorA) }
      );
      assert.equal(response.status, 403);
      assert.equal(listCalled, false);
    } finally {
      restoreTransaction();
    }
  });

  it("returns session notes to the student's assigned supervisor", async () => {
    let queriedSupervisionId: string | undefined;
    const tx = {
      supervision: {
        findUnique: async () => ({ id: supervisionId, supervisorId: supervisorA.id }),
      },
      session: {
        findMany: async (args: { where: { supervisionId: string } }) => {
          queriedSupervisionId = args.where.supervisionId;
          return [{ id: sessionId }];
        },
      },
    };
    const restoreTransaction = mockTransaction(tx);
    try {
      const response = await fetchJson(
        `${baseUrl}/api/lecturer/students/${studentA.id}/sessions`,
        { headers: headersFor(supervisorA) }
      );
      assert.equal(response.status, 200);
      assert.equal(queriedSupervisionId, supervisionId);
      assert.deepEqual(response.body.data, [{ id: sessionId }]);
    } finally {
      restoreTransaction();
    }
  });

  it("verifies an owned session and atomically records audit and notification", async () => {
    let updateData: Record<string, unknown> | undefined;
    let notificationData: Record<string, unknown> | undefined;
    let auditData: Record<string, unknown> | undefined;
    const tx = {
      session: {
        findUnique: async () => ({
          id: sessionId,
          status: SessionStatus.COMPLETED,
          submittedById: studentA.id,
          verificationStatus: SessionVerificationStatus.MENUNGGU_VERIFIKASI,
          supervision: { studentId: studentA.id, supervisorId: supervisorA.id },
        }),
        update: async (args: { data: Record<string, unknown> }) => {
          updateData = args.data;
          return {
            id: sessionId,
            ...args.data,
            verifiedBy: { id: supervisorA.id, fullName: supervisorA.fullName },
            scheduleRequest: null,
          };
        },
      },
      notification: {
        create: async (args: { data: Record<string, unknown> }) => {
          notificationData = args.data;
          return {};
        },
      },
      changeLog: {
        create: async (args: { data: Record<string, unknown> }) => {
          auditData = args.data;
          return {};
        },
      },
    };
    const restoreTransaction = mockTransaction(tx);
    try {
      const response = await fetchJson(
        `${baseUrl}/api/lecturer/sessions/${sessionId}/verify`,
        {
          method: "PATCH",
          headers: headersFor(supervisorA),
          body: JSON.stringify({
            decision: SessionVerificationStatus.TERVERIFIKASI,
            supervisorFeedback: "Catatan sesuai.",
          }),
        }
      );
      const data = response.body.data as Record<string, unknown>;
      assert.equal(response.status, 200);
      assert.equal(data.verificationStatus, SessionVerificationStatus.TERVERIFIKASI);
      assert.equal(updateData?.isVerified, true);
      assert.equal(updateData?.verifiedById, supervisorA.id);
      assert.equal(updateData?.verifiedAt instanceof Date, true);
      assert.equal(notificationData?.userId, studentA.id);
      assert.equal(notificationData?.type, NotificationType.SESSION_FEEDBACK);
      assert.equal(auditData?.actorId, supervisorA.id);
      assert.equal(auditData?.action, "SESSION_VERIFIED");
    } finally {
      restoreTransaction();
    }
  });

  it("returns a note for correction and keeps it out of the verified-session count", async () => {
    let updateData: Record<string, unknown> | undefined;
    let notificationData: Record<string, unknown> | undefined;
    const tx = {
      session: {
        findUnique: async () => ({
          id: sessionId,
          status: SessionStatus.COMPLETED,
          submittedById: studentA.id,
          verificationStatus: SessionVerificationStatus.MENUNGGU_VERIFIKASI,
          supervision: { studentId: studentA.id, supervisorId: supervisorA.id },
        }),
        update: async (args: { data: Record<string, unknown> }) => {
          updateData = args.data;
          return { id: sessionId, ...args.data, scheduleRequest: null, verifiedBy: null };
        },
      },
      notification: {
        create: async (args: { data: Record<string, unknown> }) => {
          notificationData = args.data;
          return {};
        },
      },
      changeLog: { create: async () => ({}) },
    };
    const restoreTransaction = mockTransaction(tx);
    try {
      const response = await fetchJson(
        `${baseUrl}/api/lecturer/sessions/${sessionId}/verify`,
        {
          method: "PATCH",
          headers: headersFor(supervisorA),
          body: JSON.stringify({
            decision: SessionVerificationStatus.PERLU_PERBAIKAN,
            supervisorFeedback: "Mohon lengkapi tindak lanjut.",
          }),
        }
      );
      assert.equal(response.status, 200);
      assert.equal(updateData?.verificationStatus, SessionVerificationStatus.PERLU_PERBAIKAN);
      assert.equal(updateData?.isVerified, false);
      assert.equal(updateData?.supervisorFeedback, "Mohon lengkapi tindak lanjut.");
      assert.equal(notificationData?.type, NotificationType.SESSION_FEEDBACK);
    } finally {
      restoreTransaction();
    }
  });

  it("denies review by a different supervisor and rejects already-reviewed sessions", async () => {
    let updated = false;
    const tx = {
      session: {
        findUnique: async () => ({
          id: sessionId,
          status: SessionStatus.COMPLETED,
          submittedById: studentA.id,
          verificationStatus: SessionVerificationStatus.TERVERIFIKASI,
          supervision: { studentId: studentA.id, supervisorId: supervisorA.id },
        }),
        update: async () => {
          updated = true;
          return {};
        },
      },
      notification: { create: async () => ({}) },
      changeLog: { create: async () => ({}) },
    };
    const restoreTransaction = mockTransaction(tx);
    try {
      const otherSupervisor = await fetchJson(
        `${baseUrl}/api/lecturer/sessions/${sessionId}/verify`,
        {
          method: "PATCH",
          headers: headersFor(supervisorB),
          body: JSON.stringify({ decision: SessionVerificationStatus.TERVERIFIKASI }),
        }
      );
      assert.equal(otherSupervisor.status, 403);

      const alreadyReviewed = await fetchJson(
        `${baseUrl}/api/lecturer/sessions/${sessionId}/verify`,
        {
          method: "PATCH",
          headers: headersFor(supervisorA),
          body: JSON.stringify({ decision: SessionVerificationStatus.TERVERIFIKASI }),
        }
      );
      assert.equal(alreadyReviewed.status, 409);
      assert.equal(updated, false);
    } finally {
      restoreTransaction();
    }
  });
});
