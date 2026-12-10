process.env.NODE_ENV = "test";

import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { after, before, describe, it } from "node:test";
import { Prisma, UserRole } from "@prisma/client";
import { createApplicationServer } from "../src/index.js";
import { authService, type SafeUser } from "../src/modules/auth/auth.service.js";
import { prisma } from "../src/config/prisma.js";
import {
  validateCreateScheduleRequestInput,
  validateRespondScheduleRequestInput,
  validateTimeRangeInput,
} from "../src/modules/scheduling/scheduling.validation.js";

const supervisorA: SafeUser = {
  id: "30000000-0000-0000-0000-000000000002",
  fullName: "Dosen A",
  email: "dosen.a@sita.test",
  role: UserRole.SUPERVISOR,
  createdAt: new Date("2026-01-01T00:00:00Z"),
};
const supervisorB: SafeUser = {
  id: "30000000-0000-0000-0000-000000000003",
  fullName: "Dosen B",
  email: "dosen.b@sita.test",
  role: UserRole.SUPERVISOR,
  createdAt: new Date("2026-01-01T00:00:00Z"),
};
const studentA: SafeUser = {
  id: "30000000-0000-0000-0000-000000000004",
  fullName: "Mahasiswa A",
  email: "mahasiswa.a@sita.test",
  role: UserRole.STUDENT,
  createdAt: new Date("2026-01-01T00:00:00Z"),
};
const studentB: SafeUser = {
  id: "30000000-0000-0000-0000-000000000005",
  fullName: "Mahasiswa B",
  email: "mahasiswa.b@sita.test",
  role: UserRole.STUDENT,
  createdAt: new Date("2026-01-01T00:00:00Z"),
};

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

function mockTransaction(tx: object): { restore: () => void; options: unknown[] } {
  const options: unknown[] = [];
  const restore = replaceMethod(
    prisma,
    "$transaction",
    async (work: (tx: Prisma.TransactionClient) => Promise<unknown>, transactionOptions?: unknown) => {
      options.push(transactionOptions);
      return work(tx as Prisma.TransactionClient);
    }
  );
  return { restore, options };
}

describe("Sprint 2 scheduling, target dates, and notifications", () => {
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

  describe("input validation", () => {
    it("rejects invalid time ranges and requires timezone-aware timestamps", () => {
      const later = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
      const earlier = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      assert.equal(validateTimeRangeInput({ startsAt: later, endsAt: earlier }).valid, false);
      assert.equal(
        validateTimeRangeInput({ startsAt: "2030-01-01T10:00:00", endsAt: "2030-01-01T11:00:00Z" }).valid,
        false
      );
      assert.equal(
        validateTimeRangeInput({
          startsAt: "2030-02-30T10:00:00Z",
          endsAt: "2030-03-01T11:00:00Z",
        }).valid,
        false
      );
    });

    it("accepts either a slot or an alternative time, never both", () => {
      const slotId = "30000000-0000-0000-0000-000000000006";
      const start = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
      const end = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();
      assert.equal(validateCreateScheduleRequestInput({ availabilitySlotId: slotId, topic: "Review bab 1" }).valid, true);
      assert.equal(
        validateCreateScheduleRequestInput({
          availabilitySlotId: slotId,
          startsAt: start,
          endsAt: end,
          topic: "Review bab 1",
        }).valid,
        false
      );
    });

    it("requires a reason and alternative times for the matching supervisor decision", () => {
      assert.equal(validateRespondScheduleRequestInput({ decision: "REJECT" }).valid, false);
      assert.equal(
        validateRespondScheduleRequestInput({
          decision: "RESCHEDULE",
          note: "Ada agenda lain",
        }).valid,
        false
      );
    });
  });

  describe("RBAC and data isolation", () => {
    it("requires authentication and denies students supervisor-only slot management", async () => {
      const unauthenticated = await fetchJson(`${baseUrl}/api/student/availability`);
      assert.equal(unauthenticated.status, 401);

      const forbidden = await fetchJson(`${baseUrl}/api/supervisor/availability`, {
        method: "POST",
        headers: headersFor(studentA),
        body: JSON.stringify({
          startsAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
          endsAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
        }),
      });
      assert.equal(forbidden.status, 403);
    });

    it("limits a student's availability lookup to their assigned supervisor", async () => {
      const expectedSupervision = {
        id: "30000000-0000-0000-0000-000000000010",
        studentId: studentA.id,
        supervisorId: supervisorA.id,
      };
      let queriedStudentId: string | undefined;
      const restoreAvailability = replaceMethod(
        prisma.availabilitySlot,
        "findMany",
        async (args: {
          where: { supervisor: { supervisedStudents: { some: { studentId?: string } } } };
        }) => {
          queriedStudentId = args.where.supervisor.supervisedStudents.some.studentId;
          return [];
        }
      );
      try {
        const response = await fetchJson(`${baseUrl}/api/student/availability`, {
          headers: headersFor(studentA),
        });
        assert.equal(response.status, 200);
        assert.equal(queriedStudentId, expectedSupervision.studentId);
      } finally {
        restoreAvailability();
      }
    });

    it("scopes the supervisor's incoming requests to the authenticated supervisor", async () => {
      let queriedSupervisorId: string | undefined;
      const restore = replaceMethod(
        prisma.scheduleRequest,
        "findMany",
        async (args: { where: { supervision: { supervisorId?: string } } }) => {
          queriedSupervisorId = args.where.supervision.supervisorId;
          return [];
        }
      );
      try {
        const response = await fetchJson(`${baseUrl}/api/supervisor/schedule-requests`, {
          headers: headersFor(supervisorB),
        });
        assert.equal(response.status, 200);
        assert.equal(queriedSupervisorId, supervisorB.id);
      } finally {
        restore();
      }
    });

    it("returns only notifications belonging to the authenticated user", async () => {
      let queriedUserId: string | undefined;
      const restore = replaceMethod(
        prisma.notification,
        "findMany",
        async (args: { where: { userId?: string } }) => {
          queriedUserId = args.where.userId;
          return [];
        }
      );
      try {
        const response = await fetchJson(`${baseUrl}/api/notifications`, {
          headers: headersFor(studentB),
        });
        assert.equal(response.status, 200);
        assert.equal(queriedUserId, studentB.id);
      } finally {
        restore();
      }
    });
  });

  describe("request workflow and errors", () => {
    it("creates a non-overlapping availability slot and records the change", async () => {
      const start = new Date(Date.now() + 4 * 60 * 60 * 1000);
      const end = new Date(start.getTime() + 60 * 60 * 1000);
      const slotId = "30000000-0000-0000-0000-000000000020";
      const audits: Array<Record<string, unknown>> = [];
      const tx = {
        availabilitySlot: {
          findMany: async () => [],
          create: async (args: { data: Record<string, unknown> }) => ({
            ...args.data,
            id: slotId,
            status: "AVAILABLE",
          }),
        },
        changeLog: {
          create: async (args: { data: Record<string, unknown> }) => {
            audits.push(args.data);
            return args.data;
          },
        },
      };
      const transaction = mockTransaction(tx);
      try {
        const response = await fetchJson(`${baseUrl}/api/supervisor/availability`, {
          method: "POST",
          headers: headersFor(supervisorA),
          body: JSON.stringify({
            startsAt: start.toISOString(),
            endsAt: end.toISOString(),
          }),
        });
        assert.equal(response.status, 201);
        assert.equal((response.body.data as { status: string }).status, "AVAILABLE");
        assert.equal(audits[0]?.action, "AVAILABILITY_SLOT_CREATED");
        assert.equal(audits[0]?.actorId, supervisorA.id);
      } finally {
        transaction.restore();
      }
    });

    it("returns 400 for malformed JSON and invalid supervisor status filters", async () => {
      const malformed = await fetchJson(`${baseUrl}/api/student/schedule-requests`, {
        method: "POST",
        headers: headersFor(studentA),
        body: "{",
      });
      assert.equal(malformed.status, 400);

      const invalidFilter = await fetchJson(
        `${baseUrl}/api/supervisor/schedule-requests?status=UNKNOWN`,
        { headers: headersFor(supervisorA) }
      );
      assert.equal(invalidFilter.status, 400);
    });

    it("rejects a request that overlaps another active schedule", async () => {
      const start = new Date(Date.now() + 2 * 60 * 60 * 1000);
      const end = new Date(start.getTime() + 60 * 60 * 1000);
      const restoreSupervision = replaceMethod(
        prisma.supervision,
        "findUnique",
        async () => ({
          id: "30000000-0000-0000-0000-000000000011",
          studentId: studentA.id,
          supervisorId: supervisorA.id,
        })
      );
      const tx = {
        supervision: {
          findUnique: async () => ({
            id: "30000000-0000-0000-0000-000000000011",
            studentId: studentA.id,
            supervisorId: supervisorA.id,
          }),
        },
        scheduleRequest: {
          findMany: async () => [
            {
              id: "30000000-0000-0000-0000-000000000012",
              startsAt: new Date(start.getTime() - 15 * 60 * 1000),
              endsAt: new Date(end.getTime() + 15 * 60 * 1000),
              proposedStartsAt: null,
              proposedEndsAt: null,
            },
          ],
        },
      };
      const transaction = mockTransaction(tx);
      try {
        const response = await fetchJson(`${baseUrl}/api/student/schedule-requests`, {
          method: "POST",
          headers: headersFor(studentA),
          body: JSON.stringify({
            startsAt: start.toISOString(),
            endsAt: end.toISOString(),
            topic: "Review hasil penelitian",
          }),
        });
        assert.equal(response.status, 409);
        assert.equal(transaction.options.length, 1);
        assert.equal(
          (transaction.options[0] as { isolationLevel?: string }).isolationLevel,
          Prisma.TransactionIsolationLevel.Serializable
        );
      } finally {
        transaction.restore();
        restoreSupervision();
      }
    });

    it("creates a pending request, notification, and audit record atomically", async () => {
      const start = new Date(Date.now() + 2 * 60 * 60 * 1000);
      const end = new Date(start.getTime() + 60 * 60 * 1000);
      const supervisionId = "30000000-0000-0000-0000-000000000013";
      const requestId = "30000000-0000-0000-0000-000000000014";
      const restoreSupervision = replaceMethod(
        prisma.supervision,
        "findUnique",
        async () => ({ id: supervisionId, studentId: studentA.id, supervisorId: supervisorA.id })
      );
      const notifications: Array<Record<string, unknown>> = [];
      const audits: Array<Record<string, unknown>> = [];
      const tx = {
        supervision: {
          findUnique: async () => ({ id: supervisionId, studentId: studentA.id, supervisorId: supervisorA.id }),
        },
        scheduleRequest: {
          findMany: async () => [],
          create: async (args: { data: Record<string, unknown> }) => ({
            ...args.data,
            id: requestId,
            status: "PENDING",
            createdAt: new Date(),
          }),
        },
        notification: {
          create: async (args: { data: Record<string, unknown> }) => {
            notifications.push(args.data);
            return args.data;
          },
        },
        changeLog: {
          create: async (args: { data: Record<string, unknown> }) => {
            audits.push(args.data);
            return args.data;
          },
        },
      };
      const transaction = mockTransaction(tx);
      try {
        const response = await fetchJson(`${baseUrl}/api/student/schedule-requests`, {
          method: "POST",
          headers: headersFor(studentA),
          body: JSON.stringify({
            startsAt: start.toISOString(),
            endsAt: end.toISOString(),
            topic: "Diskusi metodologi",
          }),
        });
        assert.equal(response.status, 201);
        assert.equal((response.body.data as { status: string }).status, "PENDING");
        assert.equal(notifications.length, 1);
        assert.equal(notifications[0]?.userId, supervisorA.id);
        assert.equal(audits[0]?.actorId, studentA.id);
        assert.equal(audits[0]?.action, "SCHEDULE_REQUESTED");
      } finally {
        transaction.restore();
        restoreSupervision();
      }
    });

    it("books the selected slot when a supervisor approves a request", async () => {
      const requestId = "30000000-0000-0000-0000-000000000024";
      const slotId = "30000000-0000-0000-0000-000000000025";
      const startsAt = new Date(Date.now() + 5 * 60 * 60 * 1000);
      const endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000);
      let slotStatus = "AVAILABLE";
      const requestRecord: Record<string, unknown> = {
        id: requestId,
        supervisionId: "30000000-0000-0000-0000-000000000026",
        availabilitySlotId: slotId,
        startsAt,
        endsAt,
        topic: "Review bab hasil",
        status: "PENDING",
        supervision: { studentId: studentA.id, supervisorId: supervisorA.id },
      };
      const tx = {
        scheduleRequest: {
          findUnique: async () => requestRecord,
          findMany: async () => [],
          update: async (args: { data: Record<string, unknown> }) => ({
            ...requestRecord,
            ...args.data,
          }),
        },
        availabilitySlot: {
          findUnique: async () => ({
            id: slotId,
            supervisorId: supervisorA.id,
            status: slotStatus,
          }),
          update: async (args: { data: { status: string } }) => {
            slotStatus = args.data.status;
            return { id: slotId, status: slotStatus };
          },
        },
        notification: {
          create: async (args: { data: Record<string, unknown> }) => args.data,
        },
        changeLog: {
          create: async (args: { data: Record<string, unknown> }) => args.data,
        },
      };
      const transaction = mockTransaction(tx);
      try {
        const response = await fetchJson(
          `${baseUrl}/api/supervisor/schedule-requests/${requestId}`,
          {
            method: "PATCH",
            headers: headersFor(supervisorA),
            body: JSON.stringify({ decision: "APPROVE" }),
          }
        );
        assert.equal(response.status, 200);
        assert.equal((response.body.data as { status: string }).status, "APPROVED");
        assert.equal(slotStatus, "BOOKED");
      } finally {
        transaction.restore();
      }
    });

    it("supports supervisor rescheduling and student acceptance of the proposed time", async () => {
      const initialStart = new Date(Date.now() + 4 * 60 * 60 * 1000);
      const initialEnd = new Date(initialStart.getTime() + 60 * 60 * 1000);
      const proposedStart = new Date(Date.now() + 8 * 60 * 60 * 1000);
      const proposedEnd = new Date(proposedStart.getTime() + 60 * 60 * 1000);
      const requestId = "30000000-0000-0000-0000-000000000021";
      let requestState: Record<string, unknown> = {
        id: requestId,
        supervisionId: "30000000-0000-0000-0000-000000000022",
        availabilitySlotId: "30000000-0000-0000-0000-000000000023",
        startsAt: initialStart,
        endsAt: initialEnd,
        topic: "Review rancangan",
        status: "PENDING",
        supervision: { studentId: studentA.id, supervisorId: supervisorA.id },
      };
      const tx = {
        scheduleRequest: {
          findUnique: async () => requestState,
          findMany: async () => [],
          update: async (args: { data: Record<string, unknown> }) => {
            requestState = { ...requestState, ...args.data };
            return requestState;
          },
        },
        availabilitySlot: {
          updateMany: async () => ({ count: 0 }),
        },
        notification: {
          create: async (args: { data: Record<string, unknown> }) => args.data,
        },
        changeLog: {
          create: async (args: { data: Record<string, unknown> }) => args.data,
        },
      };
      const transaction = mockTransaction(tx);
      try {
        const proposal = await fetchJson(
          `${baseUrl}/api/supervisor/schedule-requests/${requestId}`,
          {
            method: "PATCH",
            headers: headersFor(supervisorA),
            body: JSON.stringify({
              decision: "RESCHEDULE",
              note: "Mohon pilih waktu alternatif.",
              startsAt: proposedStart.toISOString(),
              endsAt: proposedEnd.toISOString(),
            }),
          }
        );
        assert.equal(proposal.status, 200);
        assert.equal((proposal.body.data as { status: string }).status, "RESCHEDULE_PROPOSED");

        const accepted = await fetchJson(
          `${baseUrl}/api/student/schedule-requests/${requestId}/accept-reschedule`,
          {
            method: "POST",
            headers: headersFor(studentA),
          }
        );
        assert.equal(accepted.status, 200);
        const acceptedRequest = accepted.body.data as {
          status: string;
          startsAt: Date;
          availabilitySlotId: string | null;
        };
        assert.equal(acceptedRequest.status, "APPROVED");
        assert.equal(new Date(acceptedRequest.startsAt).getTime(), proposedStart.getTime());
        assert.equal(acceptedRequest.availabilitySlotId, null);
      } finally {
        transaction.restore();
      }
    });

    it("lets a student decline a proposed reschedule and releases its active request", async () => {
      const requestId = "30000000-0000-0000-0000-000000000027";
      const requestRecord: Record<string, unknown> = {
        id: requestId,
        status: "RESCHEDULE_PROPOSED",
        supervision: { studentId: studentA.id, supervisorId: supervisorA.id },
      };
      const tx = {
        scheduleRequest: {
          findUnique: async () => requestRecord,
          update: async (args: { data: Record<string, unknown> }) => ({
            ...requestRecord,
            ...args.data,
          }),
        },
        notification: {
          create: async (args: { data: Record<string, unknown> }) => args.data,
        },
        changeLog: {
          create: async (args: { data: Record<string, unknown> }) => args.data,
        },
      };
      const transaction = mockTransaction(tx);
      try {
        const response = await fetchJson(
          `${baseUrl}/api/student/schedule-requests/${requestId}/decline-reschedule`,
          { method: "POST", headers: headersFor(studentA) }
        );
        assert.equal(response.status, 200);
        assert.equal((response.body.data as { status: string }).status, "CANCELLED");
      } finally {
        transaction.restore();
      }
    });

    it("schedules deadline reminders 24 hours before the target for both parties", async () => {
      const targetAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
      const supervisionId = "30000000-0000-0000-0000-000000000015";
      const targetId = "30000000-0000-0000-0000-000000000016";
      const notifications: Array<Record<string, unknown>> = [];
      const restoreSupervision = replaceMethod(
        prisma.supervision,
        "findUnique",
        async () => ({
          id: supervisionId,
          studentId: studentA.id,
          supervisorId: supervisorA.id,
        })
      );
      const tx = {
        supervision: {
          findUnique: async () => ({
            id: supervisionId,
            studentId: studentA.id,
            supervisorId: supervisorA.id,
          }),
        },
        targetDate: {
          create: async (args: { data: Record<string, unknown> }) => ({
            ...args.data,
            id: targetId,
            createdAt: new Date(),
          }),
        },
        notification: {
          create: async (args: { data: Record<string, unknown> }) => {
            notifications.push(args.data);
            return args.data;
          },
        },
        changeLog: {
          create: async (args: { data: Record<string, unknown> }) => args.data,
        },
      };
      const transaction = mockTransaction(tx);
      try {
        const response = await fetchJson(`${baseUrl}/api/supervision/targets`, {
          method: "POST",
          headers: headersFor(studentA),
          body: JSON.stringify({
            title: "Pengumpulan bab metodologi",
            targetAt: targetAt.toISOString(),
          }),
        });
        assert.equal(response.status, 201);
        assert.equal(notifications.length, 2);
        const expectedReminderAt = targetAt.getTime() - 24 * 60 * 60 * 1000;
        assert.ok(
          notifications.every(
            (notification) =>
              notification.availableAt instanceof Date &&
              notification.availableAt.getTime() === expectedReminderAt
          )
        );
        assert.deepEqual(
          new Set(notifications.map((notification) => notification.userId)),
          new Set([studentA.id, supervisorA.id])
        );
      } finally {
        transaction.restore();
        restoreSupervision();
      }
    });
  });
});
