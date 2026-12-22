import {
  AvailabilityStatus,
  NotificationType,
  Prisma,
  ScheduleRequestStatus,
  TargetDateStatus,
  UserRole,
} from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import type { TokenPayload } from "../auth/auth.service.js";
import type {
  CreateScheduleRequestInput,
  TargetDateInput,
  TimeRangeInput,
  UpdateScheduleRequestInput,
} from "./scheduling.validation.js";

const ACTIVE_REQUEST_STATUSES = [
  ScheduleRequestStatus.SCHEDULED,
  ScheduleRequestStatus.PENDING,
  ScheduleRequestStatus.APPROVED,
  ScheduleRequestStatus.RESCHEDULE_PROPOSED,
];

const REMINDER_LEAD_TIME_MS = 24 * 60 * 60 * 1000;
const ACTIVE_TARGET_NOTIFICATION_FILTER: Prisma.NotificationWhereInput = {
  OR: [
    { targetDateId: null },
    { targetDate: { is: { status: TargetDateStatus.OPEN } } },
  ],
};

export class SchedulingError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "SchedulingError";
  }
}

type Transaction = Prisma.TransactionClient;

async function writeAudit(
  tx: Transaction,
  actorId: string,
  entityType: string,
  entityId: string,
  action: string,
  changes: Record<string, string | number | boolean | null>
): Promise<void> {
  await tx.changeLog.create({
    data: {
      actorId,
      entityType,
      entityId,
      action,
      changes: changes as Prisma.InputJsonValue,
    },
  });
}

async function createNotification(
  tx: Transaction,
  userId: string,
  type: NotificationType,
  title: string,
  message: string,
  relatedId: string,
  availableAt = new Date(),
  targetDateId?: string
): Promise<void> {
  await tx.notification.create({
    data: {
      userId,
      type,
      title,
      message,
      relatedId,
      availableAt,
      ...(targetDateId ? { targetDateId } : {}),
    },
  });
}

function overlaps(
  startsAt: Date,
  endsAt: Date,
  otherStartsAt: Date,
  otherEndsAt: Date
): boolean {
  return startsAt < otherEndsAt && endsAt > otherStartsAt;
}

export class SchedulingService {
  private async inTransaction<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
    try {
      return await prisma.$transaction(work, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2034" || error.code === "P2002") {
          throw new SchedulingError(409, "Jadwal berbenturan atau telah berubah. Muat ulang data dan coba kembali.");
        }
      }
      throw error;
    }
  }

  private async assertNoAvailabilityOverlap(
    tx: Transaction,
    supervisorId: string,
    startsAt: Date,
    endsAt: Date,
    excludeId?: string
  ): Promise<void> {
    const existingSlots = await tx.availabilitySlot.findMany({
      where: {
        supervisorId,
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });
    if (existingSlots.length > 0) {
      throw new SchedulingError(409, "Slot ketersediaan bertumpang tindih dengan slot lain.");
    }
  }

  private async assertNoScheduleConflict(
    tx: Transaction,
    supervisorId: string,
    startsAt: Date,
    endsAt: Date,
    excludeRequestId?: string
  ): Promise<void> {
    const requests = await tx.scheduleRequest.findMany({
      where: {
        status: { in: ACTIVE_REQUEST_STATUSES },
        supervision: { supervisorId },
        ...(excludeRequestId ? { id: { not: excludeRequestId } } : {}),
      },
      select: {
        id: true,
        startsAt: true,
        endsAt: true,
        proposedStartsAt: true,
        proposedEndsAt: true,
      },
    });

    const conflict = requests.some((request) => {
      const currentOverlaps = overlaps(startsAt, endsAt, request.startsAt, request.endsAt);
      const proposalOverlaps =
        request.proposedStartsAt !== null &&
        request.proposedEndsAt !== null &&
        overlaps(startsAt, endsAt, request.proposedStartsAt, request.proposedEndsAt);
      return currentOverlaps || proposalOverlaps;
    });
    if (conflict) {
      throw new SchedulingError(409, "Jadwal berbenturan dengan permintaan atau sesi lain yang masih aktif.");
    }
  }

  private async reserveAvailability(
    tx: Transaction,
    supervisorId: string,
    startsAt: Date,
    endsAt: Date,
    availabilitySlotId?: string
  ): Promise<void> {
    if (availabilitySlotId) {
      const slot = await tx.availabilitySlot.findUnique({ where: { id: availabilitySlotId } });
      if (!slot || slot.supervisorId !== supervisorId || slot.status !== AvailabilityStatus.AVAILABLE) {
        throw new SchedulingError(409, "Slot yang dipilih tidak lagi tersedia.");
      }
      await tx.availabilitySlot.update({
        where: { id: availabilitySlotId },
        data: { status: AvailabilityStatus.BOOKED },
      });
      return;
    }

    await tx.availabilitySlot.updateMany({
      where: {
        supervisorId,
        status: AvailabilityStatus.AVAILABLE,
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
      data: { status: AvailabilityStatus.BOOKED },
    });
  }

  private async findStudentSupervision(studentId: string, tx?: Transaction) {
    const supervision = tx
      ? await tx.supervision.findUnique({
          where: { studentId },
          select: { id: true, studentId: true, supervisorId: true },
        })
      : await prisma.supervision.findUnique({
          where: { studentId },
          select: { id: true, studentId: true, supervisorId: true },
        });
    if (!supervision) {
      throw new SchedulingError(404, "Data bimbingan mahasiswa tidak ditemukan.");
    }
    return supervision;
  }

  async listSupervisorAvailability(supervisorId: string) {
    return prisma.availabilitySlot.findMany({
      where: { supervisorId },
      orderBy: { startsAt: "asc" },
    });
  }

  async listStudentAvailability(studentId: string) {
    return prisma.availabilitySlot.findMany({
      where: {
        supervisor: { supervisedStudents: { some: { studentId } } },
        status: AvailabilityStatus.AVAILABLE,
        startsAt: { gt: new Date() },
        scheduleRequests: {
          none: { status: { in: ACTIVE_REQUEST_STATUSES } },
        },
      },
      orderBy: { startsAt: "asc" },
    });
  }

  async createAvailability(supervisorId: string, input: TimeRangeInput) {
    if (input.startsAt <= new Date()) {
      throw new SchedulingError(400, "Slot tidak boleh berada pada waktu lampau.");
    }
    return this.inTransaction(async (tx) => {
      await this.assertNoAvailabilityOverlap(tx, supervisorId, input.startsAt, input.endsAt);
      const slot = await tx.availabilitySlot.create({
        data: {
          supervisorId,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
        },
      });
      await writeAudit(tx, supervisorId, "availability_slot", slot.id, "AVAILABILITY_SLOT_CREATED", {
        startsAt: slot.startsAt.toISOString(),
        endsAt: slot.endsAt.toISOString(),
      });
      return slot;
    });
  }

  async updateAvailability(supervisorId: string, id: string, input: TimeRangeInput) {
    if (input.startsAt <= new Date()) {
      throw new SchedulingError(400, "Slot tidak boleh berada pada waktu lampau.");
    }
    return this.inTransaction(async (tx) => {
      const existing = await tx.availabilitySlot.findUnique({ where: { id } });
      if (!existing || existing.supervisorId !== supervisorId) {
        throw new SchedulingError(404, "Slot ketersediaan tidak ditemukan.");
      }
      if (existing.status !== AvailabilityStatus.AVAILABLE) {
        throw new SchedulingError(409, "Slot yang sudah terisi atau tidak tersedia tidak dapat diubah.");
      }
      const activeRequests = await tx.scheduleRequest.count({
        where: {
          availabilitySlotId: id,
          status: { in: ACTIVE_REQUEST_STATUSES },
        },
      });
      if (activeRequests > 0) {
        throw new SchedulingError(409, "Slot memiliki permintaan jadwal aktif dan tidak dapat diubah.");
      }
      await this.assertNoAvailabilityOverlap(tx, supervisorId, input.startsAt, input.endsAt, id);
      const updated = await tx.availabilitySlot.update({
        where: { id },
        data: { startsAt: input.startsAt, endsAt: input.endsAt },
      });
      await writeAudit(tx, supervisorId, "availability_slot", id, "AVAILABILITY_SLOT_UPDATED", {
        startsAt: updated.startsAt.toISOString(),
        endsAt: updated.endsAt.toISOString(),
      });
      return updated;
    });
  }

  async deleteAvailability(supervisorId: string, id: string): Promise<void> {
    await this.inTransaction(async (tx) => {
      const existing = await tx.availabilitySlot.findUnique({ where: { id } });
      if (!existing || existing.supervisorId !== supervisorId) {
        throw new SchedulingError(404, "Slot ketersediaan tidak ditemukan.");
      }
      if (existing.status !== AvailabilityStatus.AVAILABLE) {
        throw new SchedulingError(409, "Slot yang sudah terisi atau tidak tersedia tidak dapat dihapus.");
      }
      const activeRequests = await tx.scheduleRequest.count({
        where: {
          availabilitySlotId: id,
          status: { in: ACTIVE_REQUEST_STATUSES },
        },
      });
      if (activeRequests > 0) {
        throw new SchedulingError(409, "Slot memiliki permintaan jadwal aktif dan tidak dapat dihapus.");
      }
      await tx.availabilitySlot.delete({ where: { id } });
      await writeAudit(tx, supervisorId, "availability_slot", id, "AVAILABILITY_SLOT_DELETED", {});
    });
  }

  async createScheduleRequest(studentId: string, input: CreateScheduleRequestInput) {
    return this.inTransaction(async (tx) => {
      const supervision = await this.findStudentSupervision(studentId, tx);
      let startsAt = input.startsAt;
      let endsAt = input.endsAt;
      if (input.availabilitySlotId) {
        const slot = await tx.availabilitySlot.findUnique({
          where: { id: input.availabilitySlotId },
        });
        if (!slot || slot.supervisorId !== supervision.supervisorId) {
          throw new SchedulingError(404, "Slot ketersediaan tidak ditemukan.");
        }
        if (slot.status !== AvailabilityStatus.AVAILABLE) {
          throw new SchedulingError(409, "Slot yang dipilih tidak lagi tersedia.");
        }
        startsAt = slot.startsAt;
        endsAt = slot.endsAt;
      }
      if (!startsAt || !endsAt || startsAt <= new Date()) {
        throw new SchedulingError(400, "Jadwal harus berada pada waktu mendatang.");
      }
      await this.assertNoScheduleConflict(tx, supervision.supervisorId, startsAt, endsAt);

      const created = await tx.scheduleRequest.create({
        data: {
          supervisionId: supervision.id,
          availabilitySlotId: input.availabilitySlotId,
          startsAt,
          endsAt,
          topic: input.topic,
          status: ScheduleRequestStatus.SCHEDULED,
        },
        include: { availabilitySlot: true },
      });
      if (input.availabilitySlotId) {
        await this.reserveAvailability(
          tx,
          supervision.supervisorId,
          startsAt,
          endsAt,
          input.availabilitySlotId
        );
      }
      await createNotification(
        tx,
        supervision.supervisorId,
        NotificationType.SCHEDULE_REQUESTED,
        "Rencana jadwal bimbingan dicatat",
        `Mahasiswa mencatat bimbingan: ${created.topic}`,
        created.id
      );
      await writeAudit(tx, studentId, "schedule_request", created.id, "SCHEDULE_REQUESTED", {
        startsAt: created.startsAt.toISOString(),
        endsAt: created.endsAt.toISOString(),
        topic: created.topic,
      });
      return created;
    });
  }

  async listStudentScheduleRequests(studentId: string) {
    const supervision = await this.findStudentSupervision(studentId);
    return prisma.scheduleRequest.findMany({
      where: { supervisionId: supervision.id },
      include: { availabilitySlot: true },
      orderBy: { createdAt: "desc" },
    });
  }

  async listSupervisorScheduleRequests(supervisorId: string, status?: ScheduleRequestStatus) {
    return prisma.scheduleRequest.findMany({
      where: {
        supervision: { supervisorId },
        ...(status ? { status } : {}),
      },
      include: {
        supervision: {
          select: {
            id: true,
            student: { select: { id: true, fullName: true, identifierNumber: true } },
          },
        },
        availabilitySlot: true,
      },
      orderBy: { createdAt: "asc" },
    });
  }

  async updateScheduleRequest(
    actor: TokenPayload,
    id: string,
    input: UpdateScheduleRequestInput
  ) {
    return this.inTransaction(async (tx) => {
      const request = await tx.scheduleRequest.findUnique({
        where: { id },
        include: { supervision: true, availabilitySlot: true },
      });
      if (!request) {
        throw new SchedulingError(404, "Jadwal bimbingan tidak ditemukan.");
      }
      const isParticipant =
        (actor.role === UserRole.STUDENT && request.supervision.studentId === actor.sub) ||
        (actor.role === UserRole.SUPERVISOR && request.supervision.supervisorId === actor.sub);
      if (!isParticipant) {
        throw new SchedulingError(404, "Jadwal bimbingan tidak dapat diakses.");
      }
      if (request.status === ScheduleRequestStatus.CANCELLED) {
        throw new SchedulingError(409, "Jadwal yang dibatalkan tidak dapat diperbarui.");
      }
      if (request.startsAt <= new Date() && request.status === ScheduleRequestStatus.SCHEDULED) {
        throw new SchedulingError(409, "Jadwal yang sudah lewat hanya dapat ditelusuri.");
      }
      await this.assertNoScheduleConflict(
        tx,
        request.supervision.supervisorId,
        input.startsAt,
        input.endsAt,
        request.id
      );

      if (request.availabilitySlotId) {
        await tx.availabilitySlot.update({
          where: { id: request.availabilitySlotId },
          data: { status: AvailabilityStatus.AVAILABLE },
        });
      }
      const updated = await tx.scheduleRequest.update({
        where: { id },
        data: {
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          topic: input.topic,
          status: ScheduleRequestStatus.SCHEDULED,
          availabilitySlotId: null,
          responseNote: null,
          proposedStartsAt: null,
          proposedEndsAt: null,
        },
        include: { availabilitySlot: true },
      });
      await createNotification(
        tx,
        actor.role === UserRole.STUDENT
          ? request.supervision.supervisorId
          : request.supervision.studentId,
        NotificationType.SCHEDULE_REQUESTED,
        "Jadwal bimbingan diperbarui",
        `Waktu bimbingan diperbarui menjadi ${input.startsAt.toISOString()}.`,
        request.id
      );
      await writeAudit(tx, actor.sub, "schedule_request", id, "SCHEDULE_UPDATED", {
        startsAt: input.startsAt.toISOString(),
        endsAt: input.endsAt.toISOString(),
        topic: input.topic,
      });
      return updated;
    });
  }

  private async findAccessibleSupervision(
    tx: Transaction,
    actor: TokenPayload,
    requestedSupervisionId?: string
  ) {
    const supervision =
      actor.role === UserRole.STUDENT
        ? await tx.supervision.findUnique({
            where: { studentId: actor.sub },
            select: { id: true, studentId: true, supervisorId: true },
          })
        : requestedSupervisionId
          ? await tx.supervision.findFirst({
              where: { id: requestedSupervisionId, supervisorId: actor.sub },
              select: { id: true, studentId: true, supervisorId: true },
            })
          : null;
    if (!supervision) {
      throw new SchedulingError(404, "Data bimbingan tidak ditemukan atau tidak dapat diakses.");
    }
    return supervision;
  }

  async listTargetDates(actor: TokenPayload, supervisionId?: string) {
    const where =
      actor.role === UserRole.STUDENT
        ? { supervision: { studentId: actor.sub } }
        : supervisionId
          ? { supervisionId, supervision: { supervisorId: actor.sub } }
          : { supervision: { supervisorId: actor.sub } };
    if (actor.role === UserRole.SUPERVISOR && supervisionId) {
      const accessible = await prisma.supervision.findFirst({
        where: { id: supervisionId, supervisorId: actor.sub },
        select: { id: true },
      });
      if (!accessible) {
        throw new SchedulingError(404, "Data bimbingan tidak ditemukan atau tidak dapat diakses.");
      }
    }
    return prisma.targetDate.findMany({
      where,
      include: {
        createdBy: { select: { id: true, fullName: true, role: true } },
        supervision: {
          select: { id: true, student: { select: { id: true, fullName: true } } },
        },
      },
      orderBy: { targetAt: "asc" },
    });
  }

  async createTargetDate(actor: TokenPayload, input: TargetDateInput) {
    if (input.targetAt <= new Date()) {
      throw new SchedulingError(400, "targetAt harus berada pada waktu mendatang.");
    }
    return this.inTransaction(async (tx) => {
      const supervision = await this.findAccessibleSupervision(tx, actor, input.supervisionId);
      const created = await tx.targetDate.create({
        data: {
          supervisionId: supervision.id,
          createdById: actor.sub,
          title: input.title,
          targetAt: input.targetAt,
        },
      });
      const reminderAt = new Date(created.targetAt.getTime() - REMINDER_LEAD_TIME_MS);
      for (const userId of new Set([supervision.studentId, supervision.supervisorId])) {
        await createNotification(
          tx,
          userId,
          NotificationType.TARGET_DEADLINE,
          "Pengingat target bimbingan",
          `Target "${created.title}" akan jatuh tempo pada ${created.targetAt.toISOString()}.`,
          created.id,
          reminderAt,
          created.id
        );
      }
      await writeAudit(tx, actor.sub, "target_date", created.id, "TARGET_DATE_CREATED", {
        title: created.title,
        targetAt: created.targetAt.toISOString(),
      });
      return created;
    });
  }

  async updateTargetDate(
    actor: TokenPayload,
    id: string,
    input: Pick<TargetDateInput, "title" | "targetAt">
  ) {
    return this.inTransaction(async (tx) => {
      const existing = await tx.targetDate.findUnique({
        where: { id },
        include: { supervision: true },
      });
      if (!existing || existing.createdById !== actor.sub) {
        throw new SchedulingError(404, "Target bimbingan tidak ditemukan.");
      }
      const supervision = await this.findAccessibleSupervision(tx, actor, existing.supervisionId);
      if (supervision.id !== existing.supervisionId) {
        throw new SchedulingError(404, "Target bimbingan tidak ditemukan atau tidak dapat diakses.");
      }
      if (existing.status === TargetDateStatus.COMPLETED) {
        throw new SchedulingError(409, "Target yang telah selesai tidak dapat diubah.");
      }
      if (input.targetAt <= new Date()) {
        throw new SchedulingError(400, "targetAt harus berada pada waktu mendatang.");
      }
      const updated = await tx.targetDate.update({
        where: { id },
        data: { title: input.title, targetAt: input.targetAt },
      });
      await tx.notification.updateMany({
        where: { targetDateId: id, readAt: null },
        data: {
          title: "Pengingat target bimbingan",
          message: `Target "${updated.title}" akan jatuh tempo pada ${updated.targetAt.toISOString()}.`,
          availableAt: new Date(updated.targetAt.getTime() - REMINDER_LEAD_TIME_MS),
        },
      });
      await writeAudit(tx, actor.sub, "target_date", id, "TARGET_DATE_UPDATED", {
        title: updated.title,
        targetAt: updated.targetAt.toISOString(),
      });
      return updated;
    });
  }

  async completeTargetDate(actor: TokenPayload, id: string) {
    return this.inTransaction(async (tx) => {
      const existing = await tx.targetDate.findUnique({
        where: { id },
        include: { supervision: true },
      });
      if (!existing) {
        throw new SchedulingError(404, "Target bimbingan tidak ditemukan.");
      }
      const supervision = await this.findAccessibleSupervision(tx, actor, existing.supervisionId);
      if (supervision.id !== existing.supervisionId) {
        throw new SchedulingError(404, "Target bimbingan tidak ditemukan atau tidak dapat diakses.");
      }
      if (existing.status === TargetDateStatus.COMPLETED) {
        return existing;
      }

      const completedAt = new Date();
      const result = await tx.targetDate.updateMany({
        where: { id, status: TargetDateStatus.OPEN },
        data: { status: TargetDateStatus.COMPLETED, completedAt },
      });
      if (result.count === 0) {
        const current = await tx.targetDate.findUnique({ where: { id } });
        if (current?.status === TargetDateStatus.COMPLETED) {
          return current;
        }
        throw new SchedulingError(409, "Status target berubah. Muat ulang data dan coba kembali.");
      }

      await tx.notification.deleteMany({
        where: { targetDateId: id, readAt: null },
      });
      await writeAudit(tx, actor.sub, "target_date", id, "TARGET_DATE_COMPLETED", {
        status: TargetDateStatus.COMPLETED,
        completedAt: completedAt.toISOString(),
      });
      return tx.targetDate.findUnique({ where: { id } });
    });
  }

  async deleteTargetDate(actor: TokenPayload, id: string): Promise<void> {
    await this.inTransaction(async (tx) => {
      const existing = await tx.targetDate.findUnique({
        where: { id },
        include: { supervision: true },
      });
      if (!existing || existing.createdById !== actor.sub) {
        throw new SchedulingError(404, "Target bimbingan tidak ditemukan.");
      }
      await this.findAccessibleSupervision(tx, actor, existing.supervisionId);
      await tx.targetDate.delete({ where: { id } });
      await writeAudit(tx, actor.sub, "target_date", id, "TARGET_DATE_DELETED", {});
    });
  }

  async listNotifications(userId: string) {
    return prisma.notification.findMany({
      where: {
        userId,
        readAt: null,
        availableAt: { lte: new Date() },
        ...ACTIVE_TARGET_NOTIFICATION_FILTER,
      },
      include: { targetDate: { select: { id: true, title: true, targetAt: true } } },
      orderBy: [{ availableAt: "desc" }, { createdAt: "desc" }],
    });
  }

  async markNotificationRead(userId: string, id: string) {
    const now = new Date();
    const result = await prisma.notification.updateMany({
      where: {
        id,
        userId,
        readAt: null,
        availableAt: { lte: now },
        ...ACTIVE_TARGET_NOTIFICATION_FILTER,
      },
      data: { readAt: now },
    });
    if (result.count === 0) {
      throw new SchedulingError(404, "Notifikasi aktif tidak ditemukan.");
    }
    return prisma.notification.findUnique({ where: { id } });
  }
}

export const schedulingService = new SchedulingService();
