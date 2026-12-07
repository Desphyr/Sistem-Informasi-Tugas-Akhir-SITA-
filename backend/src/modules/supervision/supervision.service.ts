import { UserRole, ThesisTitleStatus, SessionStatus } from "@prisma/client";
import { isUnmockedPrismaMethod, prisma } from "../../config/prisma.js";
import { isDatabaseUnavailableError } from "../../utils/response.js";

let testParamDbAvailable: boolean | null = null;
import { auditService } from "../audit/audit.service.js";
import type {
  AssignSupervisorInput,
  UpdateSupervisionParameterInput,
  UpdateThesisTitleInput,
} from "./supervision.validation.js";

export interface SupervisionParameterDto {
  id: string;
  key: string;
  minVerifiedSessions: number;
  requireLogbookNotes: boolean;
  updatedById: string | null;
  updatedAt: Date;
}

export interface SessionComplianceInput {
  id: string;
  status: SessionStatus;
  logbookNotes?: string | null;
  isVerified?: boolean;
  _count?: {
    revisionItems?: number;
    documents?: number;
  };
}

export interface SupervisionEligibilityDto {
  minVerifiedSessions: number;
  requireLogbookNotes: boolean;
  totalSessions: number;
  completedSessions: number;
  verifiedSessions: number;
  logbookFilledSessions: number;
  remainingSessions: number;
  isQuotaMet: boolean;
  isLogbookComplete: boolean;
  eligible: boolean;
  status: "MEMENUHI" | "BELUM_MEMENUHI";
  reasons: string[];
}

export interface SupervisionDto {
  id: string;
  supervisorId: string;
  studentId: string;
  thesisTitle: string | null;
  thesisTitleStatus: ThesisTitleStatus;
  startedAt: Date;
  student?: {
    id: string;
    fullName: string;
    email: string;
    identifierNumber: string | null;
    role: UserRole;
    isActive: boolean;
  };
  supervisor?: {
    id: string;
    fullName: string;
    email: string;
    identifierNumber: string | null;
    role: UserRole;
    isActive: boolean;
  };
  eligibility?: SupervisionEligibilityDto;
}

export interface SupervisionComplianceReportDto {
  parameters: SupervisionParameterDto;
  summary: {
    totalStudents: number;
    eligibleCount: number;
    notEligibleCount: number;
  };
  items: SupervisionDto[];
}

export const DEFAULT_SUPERVISION_PARAMETER: SupervisionParameterDto = {
  id: "default-parameter",
  key: "DEFAULT",
  minVerifiedSessions: 8,
  requireLogbookNotes: true,
  updatedById: null,
  updatedAt: new Date("2026-12-01T00:00:00.000Z"),
};

const USER_SUMMARY_SELECT = {
  id: true,
  fullName: true,
  email: true,
  identifierNumber: true,
  role: true,
  isActive: true,
} as const;

const SUPERVISION_DETAIL_INCLUDE = {
  student: { select: USER_SUMMARY_SELECT },
  supervisor: { select: USER_SUMMARY_SELECT },
  sessions: {
    select: {
      id: true,
      status: true,
      logbookNotes: true,
      isVerified: true,
      _count: {
        select: {
          revisionItems: true,
          documents: true,
        },
      },
    },
  },
} as const;

type SupervisionWithSessions = {
  id: string;
  supervisorId: string;
  studentId: string;
  thesisTitle: string | null;
  thesisTitleStatus: ThesisTitleStatus;
  startedAt: Date;
  student?: SupervisionDto["student"];
  supervisor?: SupervisionDto["supervisor"];
  sessions?: SessionComplianceInput[];
};

function hasLogbookEntry(session: SessionComplianceInput): boolean {
  if (typeof session.logbookNotes === "string" && session.logbookNotes.trim().length > 0) {
    return true;
  }
  const revCount = session._count?.revisionItems ?? 0;
  const docCount = session._count?.documents ?? 0;
  return revCount > 0 || docCount > 0;
}

export function evaluateSupervisionCompliance(
  sessions: SessionComplianceInput[],
  parameter: Pick<SupervisionParameterDto, "minVerifiedSessions" | "requireLogbookNotes">
): SupervisionEligibilityDto {
  const minVerifiedSessions = parameter.minVerifiedSessions;
  const requireLogbookNotes = parameter.requireLogbookNotes;

  const totalSessions = sessions.length;
  const completedList = sessions.filter((s) => s.status === SessionStatus.COMPLETED);
  const completedSessions = completedList.length;

  // Sesi terverifikasi: status COMPLETED dan terverifikasi (isVerified === true).
  const verifiedList = completedList.filter((s) => s.isVerified === true);
  const verifiedSessions = verifiedList.length;
  const logbookFilledSessions = verifiedList.filter(hasLogbookEntry).length;

  const remainingSessions = Math.max(0, minVerifiedSessions - verifiedSessions);
  const isQuotaMet = verifiedSessions >= minVerifiedSessions;
  const isLogbookComplete = requireLogbookNotes
    ? logbookFilledSessions >= minVerifiedSessions
    : isQuotaMet;

  const eligible = isQuotaMet && isLogbookComplete;
  const reasons: string[] = [];

  if (!isQuotaMet) {
    reasons.push(
      `Jumlah bimbingan terverifikasi baru ${verifiedSessions} dari minimal ${minVerifiedSessions} sesi wajib.`
    );
  }

  if (requireLogbookNotes && !isLogbookComplete) {
    reasons.push(
      `Kelengkapan logbook baru tercatat ${logbookFilledSessions} dari minimal ${minVerifiedSessions} sesi wajib.`
    );
  }

  return {
    minVerifiedSessions,
    requireLogbookNotes,
    totalSessions,
    completedSessions,
    verifiedSessions,
    logbookFilledSessions,
    remainingSessions,
    isQuotaMet,
    isLogbookComplete,
    eligible,
    status: eligible ? "MEMENUHI" : "BELUM_MEMENUHI",
    reasons,
  };
}

function toSupervisionDto(
  record: SupervisionWithSessions,
  parameter: SupervisionParameterDto
): SupervisionDto {
  const sessions = Array.isArray(record.sessions) ? record.sessions : [];
  return {
    id: record.id,
    supervisorId: record.supervisorId,
    studentId: record.studentId,
    thesisTitle: record.thesisTitle,
    thesisTitleStatus: record.thesisTitleStatus,
    startedAt: record.startedAt,
    student: record.student,
    supervisor: record.supervisor,
    eligibility: evaluateSupervisionCompliance(sessions, parameter),
  };
}

export class SupervisionService {
  /**
   * Mengambil konfigurasi parameter wajib bimbingan (US-06 / FR-16).
   */
  async getSupervisionParameter(): Promise<SupervisionParameterDto> {
    const isMocked = !isUnmockedPrismaMethod(prisma.supervisionParameter, "findUnique");
    if (process.env.NODE_ENV === "test" && !isMocked && testParamDbAvailable === false) {
      return DEFAULT_SUPERVISION_PARAMETER;
    }

    try {
      const param = await prisma.supervisionParameter.findUnique({
        where: { key: "DEFAULT" },
      });
      if (!isMocked) {
        testParamDbAvailable = true;
      }
      if (!param) {
        return DEFAULT_SUPERVISION_PARAMETER;
      }
      return {
        id: param.id,
        key: param.key,
        minVerifiedSessions: param.minVerifiedSessions,
        requireLogbookNotes: param.requireLogbookNotes,
        updatedById: param.updatedById,
        updatedAt: param.updatedAt,
      };
    } catch (error: unknown) {
      if (process.env.NODE_ENV === "test" && isDatabaseUnavailableError(error)) {
        if (!isMocked) {
          testParamDbAvailable = false;
        }
        return DEFAULT_SUPERVISION_PARAMETER;
      }
      throw error;
    }
  }

  /**
   * Memperbarui konfigurasi parameter wajib bimbingan (Admin only - US-06 / FR-16).
   */
  async updateSupervisionParameter(
    input: UpdateSupervisionParameterInput,
    actorId: string
  ): Promise<SupervisionParameterDto> {
    const existing = await prisma.supervisionParameter.findUnique({
      where: { key: "DEFAULT" },
    });

    const previousMin = existing?.minVerifiedSessions ?? DEFAULT_SUPERVISION_PARAMETER.minVerifiedSessions;
    const previousRequireLogbook =
      existing?.requireLogbookNotes ?? DEFAULT_SUPERVISION_PARAMETER.requireLogbookNotes;

    const nextMin = input.minVerifiedSessions ?? previousMin;
    const nextRequireLogbook = input.requireLogbookNotes ?? previousRequireLogbook;

    const saved = await prisma.supervisionParameter.upsert({
      where: { key: "DEFAULT" },
      update: {
        minVerifiedSessions: nextMin,
        requireLogbookNotes: nextRequireLogbook,
        updatedById: actorId,
      },
      create: {
        key: "DEFAULT",
        minVerifiedSessions: nextMin,
        requireLogbookNotes: nextRequireLogbook,
        updatedById: actorId,
      },
    });

    const changedFields: string[] = [];
    const oldValue: Record<string, unknown> = {};
    const newValue: Record<string, unknown> = {};

    if (input.minVerifiedSessions !== undefined) {
      changedFields.push("minVerifiedSessions");
      oldValue.minVerifiedSessions = previousMin;
      newValue.minVerifiedSessions = saved.minVerifiedSessions;
    }
    if (input.requireLogbookNotes !== undefined) {
      changedFields.push("requireLogbookNotes");
      oldValue.requireLogbookNotes = previousRequireLogbook;
      newValue.requireLogbookNotes = saved.requireLogbookNotes;
    }

    await auditService.record({
      actorId,
      entityType: "supervision_parameter",
      entityId: saved.id,
      action: "SUPERVISION_PARAMETER_UPDATED",
      changes: {
        field: changedFields.join(", "),
        oldValue,
        newValue,
      },
    });

    return {
      id: saved.id,
      key: saved.key,
      minVerifiedSessions: saved.minVerifiedSessions,
      requireLogbookNotes: saved.requireLogbookNotes,
      updatedById: saved.updatedById,
      updatedAt: saved.updatedAt,
    };
  }

  /**
   * Menetapkan dosen pembimbing dan judul tugas akhir sementara (US-05).
   */
  async assignSupervisor(input: AssignSupervisorInput, actorId: string): Promise<SupervisionDto> {
    // 1. Validasi Mahasiswa
    const student = await prisma.user.findUnique({
      where: { id: input.studentId },
    });
    if (!student) {
      throw new Error("Mahasiswa tidak ditemukan.");
    }
    if (student.role !== UserRole.STUDENT) {
      throw new Error("Pengguna yang dipilih sebagai mahasiswa tidak memiliki role STUDENT.");
    }
    if (!student.isActive) {
      throw new Error("Mahasiswa tidak berstatus aktif.");
    }

    // 2. Validasi Dosen Pembimbing
    const supervisor = await prisma.user.findUnique({
      where: { id: input.supervisorId },
    });
    if (!supervisor) {
      throw new Error("Dosen pembimbing tidak ditemukan.");
    }
    if (supervisor.role !== UserRole.SUPERVISOR) {
      throw new Error("Pengguna yang dipilih sebagai pembimbing tidak memiliki role SUPERVISOR.");
    }
    if (!supervisor.isActive) {
      throw new Error("Dosen pembimbing tidak berstatus aktif.");
    }

    // 3. Cek apakah mahasiswa sudah memiliki pembimbing sebelumnya (mencegah duplikasi)
    const existingSupervision = await prisma.supervision.findUnique({
      where: { studentId: input.studentId },
    });
    if (existingSupervision) {
      throw new Error("Mahasiswa ini sudah memiliki dosen pembimbing yang ditetapkan.");
    }

    // 4. Buat record Supervision dalam transaksi database
    const supervision = await prisma.$transaction(async (tx) => {
      return tx.supervision.create({
        data: {
          studentId: input.studentId,
          supervisorId: input.supervisorId,
          thesisTitle: input.thesisTitle,
          thesisTitleStatus: ThesisTitleStatus.PROVISIONAL,
        },
        include: {
          student: { select: USER_SUMMARY_SELECT },
          supervisor: { select: USER_SUMMARY_SELECT },
        },
      });
    });

    // 5. Catat audit log (US-03) dengan format seragam { field, oldValue, newValue }
    await auditService.record({
      actorId,
      entityType: "supervision",
      entityId: supervision.id,
      action: "SUPERVISOR_ASSIGNED",
      changes: {
        field: "supervision",
        oldValue: null,
        newValue: {
          studentId: supervision.studentId,
          supervisorId: supervision.supervisorId,
          thesisTitle: supervision.thesisTitle,
          thesisTitleStatus: supervision.thesisTitleStatus,
        },
      },
    });

    const parameter = await this.getSupervisionParameter();
    return toSupervisionDto(supervision, parameter);
  }

  /**
   * Mengambil daftar seluruh penetapan bimbingan (Admin) beserta status kelayakan US-06.
   */
  async listSupervisions(): Promise<SupervisionDto[]> {
    const [list, parameter] = await Promise.all([
      prisma.supervision.findMany({
        orderBy: { startedAt: "desc" },
        include: SUPERVISION_DETAIL_INCLUDE,
      }),
      this.getSupervisionParameter(),
    ]);

    return list.map((item) => toSupervisionDto(item, parameter));
  }

  /**
   * Mengambil ringkasan laporan kepatuhan parameter bimbingan seluruh mahasiswa (Admin - US-06).
   */
  async getComplianceReport(): Promise<SupervisionComplianceReportDto> {
    const [list, parameters] = await Promise.all([
      prisma.supervision.findMany({
        orderBy: { startedAt: "desc" },
        include: SUPERVISION_DETAIL_INCLUDE,
      }),
      this.getSupervisionParameter(),
    ]);

    const items = list.map((item) => toSupervisionDto(item, parameters));
    const eligibleCount = items.filter((item) => item.eligibility?.eligible).length;

    return {
      parameters,
      summary: {
        totalStudents: items.length,
        eligibleCount,
        notEligibleCount: items.length - eligibleCount,
      },
      items,
    };
  }

  /**
   * Mengambil data penetapan bimbingan berdasarkan ID.
   */
  async getSupervisionById(id: string): Promise<SupervisionDto | null> {
    const [supervision, parameter] = await Promise.all([
      prisma.supervision.findUnique({
        where: { id },
        include: SUPERVISION_DETAIL_INCLUDE,
      }),
      this.getSupervisionParameter(),
    ]);

    if (!supervision) return null;
    return toSupervisionDto(supervision, parameter);
  }

  /**
   * Mengambil data penetapan bimbingan aktif milik mahasiswa tertentu.
   */
  async getSupervisionByStudentId(studentId: string): Promise<SupervisionDto | null> {
    const [supervision, parameter] = await Promise.all([
      prisma.supervision.findUnique({
        where: { studentId },
        include: SUPERVISION_DETAIL_INCLUDE,
      }),
      this.getSupervisionParameter(),
    ]);

    if (!supervision) return null;
    return toSupervisionDto(supervision, parameter);
  }

  /**
   * Mengambil daftar mahasiswa bimbingan milik dosen pembimbing tertentu.
   */
  async getSupervisionsBySupervisorId(supervisorId: string): Promise<SupervisionDto[]> {
    const [supervisions, parameter] = await Promise.all([
      prisma.supervision.findMany({
        where: { supervisorId },
        orderBy: { startedAt: "desc" },
        include: SUPERVISION_DETAIL_INCLUDE,
      }),
      this.getSupervisionParameter(),
    ]);

    return supervisions.map((item) => toSupervisionDto(item, parameter));
  }

  /**
   * Memperbarui judul sementara tugas akhir (Admin only).
   * - Mencatat riwayat perubahan judul ke audit log (oldValue & newValue).
   */
  async updateThesisTitle(
    id: string,
    input: UpdateThesisTitleInput,
    actorId: string
  ): Promise<SupervisionDto> {
    const existing = await prisma.supervision.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new Error("Data bimbingan tidak ditemukan.");
    }

    const updated = await prisma.supervision.update({
      where: { id },
      data: {
        thesisTitle: input.thesisTitle,
      },
      include: {
        student: { select: USER_SUMMARY_SELECT },
        supervisor: { select: USER_SUMMARY_SELECT },
      },
    });

    // Catat ke audit log
    await auditService.record({
      actorId,
      entityType: "supervision",
      entityId: id,
      action: "THESIS_TITLE_UPDATED",
      changes: {
        field: "thesisTitle",
        oldValue: existing.thesisTitle,
        newValue: updated.thesisTitle,
      },
    });

    const parameter = await this.getSupervisionParameter();
    return toSupervisionDto(updated, parameter);
  }
}

export const supervisionService = new SupervisionService();
