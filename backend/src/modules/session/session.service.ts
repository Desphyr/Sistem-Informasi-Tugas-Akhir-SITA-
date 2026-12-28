import {
  NotificationType,
  Prisma,
  ScheduleRequestStatus,
  SessionStatus,
  SessionVerificationStatus,
} from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { createLogbookPdf } from "./logbook-pdf.js";
import type {
  CreateSessionNoteInput,
  SessionNoteFields,
  SessionReviewInput,
} from "./session.validation.js";

export class SessionError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "SessionError";
  }
}

type Transaction = Prisma.TransactionClient;

function logbookNotes(input: SessionNoteFields): string {
  return [
    `Hasil Diskusi: ${input.discussionSummary}`,
    `Arahan Dosen: ${input.supervisorGuidance}`,
    `Tindak Lanjut: ${input.followUp}`,
  ].join("\n");
}

async function writeAudit(
  tx: Transaction,
  actorId: string,
  sessionId: string,
  action: string,
  changes: Record<string, string | boolean | null>
): Promise<void> {
  await tx.changeLog.create({
    data: {
      actorId,
      entityType: "session",
      entityId: sessionId,
      action,
      changes: changes as Prisma.InputJsonValue,
    },
  });
}

export class SessionService {
  private async inTransaction<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
    try {
      return await prisma.$transaction(work, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002" || error.code === "P2034") {
          throw new SessionError(
            409,
            "Data sesi berubah bersamaan atau bertentangan. Muat ulang data dan coba kembali."
          );
        }
      }
      throw error;
    }
  }

  async createStudentSession(studentId: string, input: CreateSessionNoteInput) {
    return this.inTransaction(async (tx) => {
      const supervision = await tx.supervision.findUnique({
        where: { studentId },
        select: { id: true },
      });
      if (!supervision) {
        throw new SessionError(404, "Data bimbingan mahasiswa tidak ditemukan.");
      }

      if (input.scheduleRequestId) {
        const scheduleRequest = await tx.scheduleRequest.findUnique({
          where: { id: input.scheduleRequestId },
          select: { supervisionId: true, status: true },
        });
        if (!scheduleRequest || scheduleRequest.supervisionId !== supervision.id) {
          throw new SessionError(404, "Jadwal bimbingan tidak ditemukan.");
        }
        if (scheduleRequest.status !== ScheduleRequestStatus.APPROVED) {
          throw new SessionError(409, "Catatan sesi hanya dapat ditautkan ke jadwal yang disetujui.");
        }
      }

      const session = await tx.session.create({
        data: {
          supervisionId: supervision.id,
          ...(input.scheduleRequestId ? { scheduleRequestId: input.scheduleRequestId } : {}),
          scheduledAt: input.scheduledAt,
          modality: input.modality,
          topic: input.topic,
          discussionSummary: input.discussionSummary,
          supervisorGuidance: input.supervisorGuidance,
          followUp: input.followUp,
          status: SessionStatus.COMPLETED,
          verificationStatus: SessionVerificationStatus.MENUNGGU_VERIFIKASI,
          logbookNotes: logbookNotes(input),
          isVerified: false,
          submittedById: studentId,
        },
        include: {
          scheduleRequest: {
            select: { id: true, startsAt: true, endsAt: true, status: true },
          },
          verifiedBy: { select: { id: true, fullName: true } },
        },
      });
      await writeAudit(tx, studentId, session.id, "SESSION_NOTE_SUBMITTED", {
        status: SessionVerificationStatus.MENUNGGU_VERIFIKASI,
        scheduleRequestId: input.scheduleRequestId ?? null,
      });
      return session;
    });
  }

  async updateStudentSession(studentId: string, sessionId: string, input: SessionNoteFields) {
    return this.inTransaction(async (tx) => {
      const existing = await tx.session.findUnique({
        where: { id: sessionId },
        select: {
          id: true,
          supervision: { select: { studentId: true } },
          verificationStatus: true,
        },
      });
      if (!existing) {
        throw new SessionError(404, "Catatan sesi tidak ditemukan.");
      }
      if (existing.supervision.studentId !== studentId) {
        throw new SessionError(403, "Anda tidak berwenang mengubah catatan sesi ini.");
      }
      if (existing.verificationStatus !== SessionVerificationStatus.PERLU_PERBAIKAN) {
        throw new SessionError(
          409,
          "Catatan hanya dapat disunting setelah dosen meminta perbaikan."
        );
      }

      const updated = await tx.session.update({
        where: { id: sessionId },
        data: {
          ...input,
          verificationStatus: SessionVerificationStatus.MENUNGGU_VERIFIKASI,
          logbookNotes: logbookNotes(input),
          isVerified: false,
          submittedAt: new Date(),
        },
        include: {
          scheduleRequest: {
            select: { id: true, startsAt: true, endsAt: true, status: true },
          },
          verifiedBy: { select: { id: true, fullName: true } },
        },
      });
      await writeAudit(tx, studentId, sessionId, "SESSION_NOTE_RESUBMITTED", {
        previousStatus: SessionVerificationStatus.PERLU_PERBAIKAN,
        status: SessionVerificationStatus.MENUNGGU_VERIFIKASI,
      });
      return updated;
    });
  }

  async listStudentSessions(studentId: string) {
    return this.inTransaction(async (tx) => {
      const supervision = await tx.supervision.findUnique({
        where: { studentId },
        select: { id: true },
      });
      if (!supervision) {
        throw new SessionError(404, "Data bimbingan mahasiswa tidak ditemukan.");
      }

      return tx.session.findMany({
        where: { supervisionId: supervision.id, submittedById: { not: null } },
        include: {
          scheduleRequest: {
            select: { id: true, startsAt: true, endsAt: true, status: true },
          },
          verifiedBy: { select: { id: true, fullName: true } },
        },
        orderBy: [{ scheduledAt: "desc" }, { createdAt: "desc" }],
      });
    });
  }

  async listStudentSessionsForSupervisor(supervisorId: string, studentId: string) {
    return this.inTransaction(async (tx) => {
      const supervision = await tx.supervision.findUnique({
        where: { studentId },
        select: { id: true, supervisorId: true },
      });
      if (!supervision) {
        throw new SessionError(404, "Data bimbingan mahasiswa tidak ditemukan.");
      }
      if (supervision.supervisorId !== supervisorId) {
        throw new SessionError(403, "Mahasiswa tersebut bukan mahasiswa bimbingan Anda.");
      }

      return tx.session.findMany({
        where: {
          supervisionId: supervision.id,
          submittedById: { not: null },
        },
        include: {
          scheduleRequest: {
            select: { id: true, startsAt: true, endsAt: true, status: true },
          },
          verifiedBy: { select: { id: true, fullName: true } },
        },
        orderBy: [{ scheduledAt: "desc" }, { createdAt: "desc" }],
      });
    });
  }

  async reviewSession(
    supervisorId: string,
    sessionId: string,
    input: SessionReviewInput
  ) {
    return this.inTransaction(async (tx) => {
      const session = await tx.session.findUnique({
        where: { id: sessionId },
        select: {
          id: true,
          status: true,
          submittedById: true,
          verificationStatus: true,
          supervision: {
            select: { studentId: true, supervisorId: true },
          },
        },
      });
      if (!session) {
        throw new SessionError(404, "Catatan sesi tidak ditemukan.");
      }
      if (session.supervision.supervisorId !== supervisorId) {
        throw new SessionError(403, "Anda bukan dosen pembimbing mahasiswa ini.");
      }
      if (
        !session.submittedById ||
        session.status !== SessionStatus.COMPLETED ||
        session.verificationStatus !== SessionVerificationStatus.MENUNGGU_VERIFIKASI
      ) {
        throw new SessionError(409, "Hanya catatan sesi yang menunggu verifikasi yang dapat diproses.");
      }

      const isVerified = input.decision === SessionVerificationStatus.TERVERIFIKASI;
      const reviewedAt = new Date();
      const updated = await tx.session.update({
        where: { id: sessionId },
        data: {
          verificationStatus: input.decision,
          isVerified,
          supervisorFeedback: input.supervisorFeedback ?? null,
          verifiedById: supervisorId,
          verifiedAt: reviewedAt,
        },
        include: {
          scheduleRequest: {
            select: { id: true, startsAt: true, endsAt: true, status: true },
          },
          verifiedBy: { select: { id: true, fullName: true } },
        },
      });
      await tx.notification.create({
        data: {
          userId: session.supervision.studentId,
          type: NotificationType.SESSION_FEEDBACK,
          title: isVerified
            ? "Catatan bimbingan terverifikasi"
            : "Catatan bimbingan perlu diperbaiki",
          message: isVerified
            ? "Dosen pembimbing telah memverifikasi catatan bimbingan Anda."
            : "Dosen pembimbing meminta perbaikan pada catatan bimbingan Anda.",
          relatedId: sessionId,
        },
      });
      await writeAudit(
        tx,
        supervisorId,
        sessionId,
        isVerified ? "SESSION_VERIFIED" : "SESSION_REVISION_REQUESTED",
        {
          previousStatus: session.verificationStatus,
          status: input.decision,
          isVerified,
          feedbackProvided: Boolean(input.supervisorFeedback),
        }
      );
      return updated;
    });
  }

  async exportStudentLogbook(studentId: string): Promise<Buffer> {
    const supervision = await prisma.supervision.findUnique({
      where: { studentId },
      select: {
        thesisTitle: true,
        student: { select: { fullName: true, identifierNumber: true } },
        supervisor: { select: { fullName: true } },
        sessions: {
          where: {
            status: SessionStatus.COMPLETED,
            verificationStatus: SessionVerificationStatus.TERVERIFIKASI,
            isVerified: true,
            submittedById: { not: null },
          },
          orderBy: [{ scheduledAt: "asc" }, { createdAt: "asc" }],
          select: {
            scheduledAt: true,
            topic: true,
            discussionSummary: true,
            supervisorGuidance: true,
            followUp: true,
            supervisorFeedback: true,
            verifiedAt: true,
            verifiedBy: { select: { fullName: true } },
          },
        },
      },
    });
    if (!supervision) {
      throw new SessionError(404, "Data bimbingan mahasiswa tidak ditemukan.");
    }
    return createLogbookPdf(supervision);
  }
}

export const sessionService = new SessionService();
