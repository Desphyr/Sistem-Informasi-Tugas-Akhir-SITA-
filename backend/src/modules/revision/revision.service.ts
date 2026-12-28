import { Prisma, RevisionStatus, UserRole } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import type { TokenPayload } from "../auth/auth.service.js";
import type { CreateRevisionInput, UpdateRevisionStatusInput } from "./revision.validation.js";

export class RevisionError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "RevisionError";
  }
}

const revisionInclude = {
  session: { select: { id: true, scheduledAt: true, topic: true } },
  document: { select: { id: true, fileName: true, versionNumber: true, documentType: true } },
  history: {
    orderBy: { createdAt: "asc" as const },
    include: { changedBy: { select: { id: true, fullName: true, role: true } } },
  },
};

function transitionAllowed(
  role: UserRole,
  current: RevisionStatus,
  next: RevisionStatus
): boolean {
  if (role === UserRole.STUDENT) {
    return (
      (current === RevisionStatus.OPEN && next === RevisionStatus.IN_PROGRESS) ||
      (current === RevisionStatus.IN_PROGRESS && next === RevisionStatus.AWAITING_REVIEW)
    );
  }
  if (role === UserRole.SUPERVISOR) {
    return (
      current === RevisionStatus.AWAITING_REVIEW &&
      (next === RevisionStatus.COMPLETED || next === RevisionStatus.IN_PROGRESS)
    );
  }
  return false;
}

export class RevisionService {
  async listForStudent(studentId: string) {
    const supervision = await prisma.supervision.findUnique({
      where: { studentId },
      select: { id: true },
    });
    if (!supervision) {
      throw new RevisionError(404, "Data bimbingan mahasiswa tidak ditemukan.");
    }
    return prisma.revisionItem.findMany({
      where: { session: { supervisionId: supervision.id } },
      orderBy: [{ createdAt: "desc" }],
      include: revisionInclude,
    });
  }

  async listForSupervisor(supervisorId: string, studentId: string) {
    const supervision = await prisma.supervision.findUnique({
      where: { studentId },
      select: { id: true, supervisorId: true },
    });
    if (!supervision) {
      throw new RevisionError(404, "Data bimbingan mahasiswa tidak ditemukan.");
    }
    if (supervision.supervisorId !== supervisorId) {
      throw new RevisionError(403, "Mahasiswa tersebut bukan mahasiswa bimbingan Anda.");
    }
    return prisma.revisionItem.findMany({
      where: { session: { supervisionId: supervision.id } },
      orderBy: [{ createdAt: "desc" }],
      include: revisionInclude,
    });
  }

  async create(supervisorId: string, studentId: string, input: CreateRevisionInput) {
    return prisma.$transaction(async (tx) => {
      const supervision = await tx.supervision.findUnique({
        where: { studentId },
        select: { id: true, supervisorId: true },
      });
      if (!supervision) {
        throw new RevisionError(404, "Data bimbingan mahasiswa tidak ditemukan.");
      }
      if (supervision.supervisorId !== supervisorId) {
        throw new RevisionError(403, "Mahasiswa tersebut bukan mahasiswa bimbingan Anda.");
      }
      const session = await tx.session.findUnique({
        where: { id: input.sessionId },
        select: { supervisionId: true },
      });
      if (!session || session.supervisionId !== supervision.id) {
        throw new RevisionError(404, "Sesi bimbingan tidak ditemukan.");
      }
      if (input.documentId) {
        const document = await tx.document.findUnique({
          where: { id: input.documentId },
          select: { supervisionId: true },
        });
        if (!document || document.supervisionId !== supervision.id) {
          throw new RevisionError(404, "Dokumen tidak ditemukan pada bimbingan mahasiswa ini.");
        }
      }

      const revision = await tx.revisionItem.create({
        data: {
          sessionId: input.sessionId,
          description: input.description,
          category: input.category,
          ...(input.documentId ? { documentId: input.documentId } : {}),
        },
        include: revisionInclude,
      });
      await tx.revisionHistory.create({
        data: {
          revisionItemId: revision.id,
          changedById: supervisorId,
          status: RevisionStatus.OPEN,
          note: "Butir revisi dibuat.",
        },
      });
      await tx.changeLog.create({
        data: {
          actorId: supervisorId,
          entityType: "revision_item",
          entityId: revision.id,
          action: "REVISION_CREATED",
          changes: {
            description: input.description,
            category: input.category,
            status: RevisionStatus.OPEN,
            sessionId: input.sessionId,
            documentId: input.documentId ?? null,
          },
        },
      });
      return tx.revisionItem.findUniqueOrThrow({
        where: { id: revision.id },
        include: revisionInclude,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async updateStatus(actor: TokenPayload, revisionId: string, input: UpdateRevisionStatusInput) {
    try {
      return await prisma.$transaction(async (tx) => {
        const revision = await tx.revisionItem.findUnique({
          where: { id: revisionId },
          select: {
            id: true,
            status: true,
            documentId: true,
            session: {
              select: {
                supervision: { select: { id: true, studentId: true, supervisorId: true } },
              },
            },
          },
        });
        if (!revision) {
          throw new RevisionError(404, "Butir revisi tidak ditemukan.");
        }
        const supervision = revision.session.supervision;
        const ownsSupervision =
          (actor.role === UserRole.STUDENT && actor.sub === supervision.studentId) ||
          (actor.role === UserRole.SUPERVISOR && actor.sub === supervision.supervisorId);
        if (!ownsSupervision) {
          throw new RevisionError(403, "Anda tidak memiliki akses ke butir revisi ini.");
        }
        if (actor.role === UserRole.STUDENT && input.status === RevisionStatus.COMPLETED) {
          throw new RevisionError(403, "Mahasiswa tidak berwenang menyelesaikan revisi.");
        }
        if (!transitionAllowed(actor.role, revision.status, input.status)) {
          throw new RevisionError(409, "Perpindahan status revisi tidak diizinkan.");
        }
        if (input.status === RevisionStatus.AWAITING_REVIEW && !input.documentId) {
          throw new RevisionError(400, "documentId wajib ditautkan saat mengajukan review revisi.");
        }
        if (input.documentId) {
          const document = await tx.document.findUnique({
            where: { id: input.documentId },
            select: { supervisionId: true },
          });
          if (!document || document.supervisionId !== supervision.id) {
            throw new RevisionError(404, "Dokumen tidak ditemukan pada bimbingan ini.");
          }
        }

        const updated = await tx.revisionItem.update({
          where: { id: revisionId },
          data: {
            status: input.status,
            ...(input.documentId ? { documentId: input.documentId } : {}),
          },
          include: revisionInclude,
        });
        await tx.revisionHistory.create({
          data: {
            revisionItemId: revisionId,
            changedById: actor.sub,
            previousStatus: revision.status,
            status: input.status,
            note: input.note ?? null,
          },
        });
        await tx.changeLog.create({
          data: {
            actorId: actor.sub,
            entityType: "revision_item",
            entityId: revisionId,
            action: "REVISION_STATUS_CHANGED",
            changes: {
              previousStatus: revision.status,
              status: input.status,
              documentId: input.documentId ?? revision.documentId,
              note: input.note ?? null,
            },
          },
        });
        return updated;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
        throw new RevisionError(409, "Butir revisi berubah bersamaan. Muat ulang dan coba kembali.");
      }
      throw error;
    }
  }
}

export const revisionService = new RevisionService();
