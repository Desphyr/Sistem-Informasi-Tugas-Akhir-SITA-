import { UserRole, ThesisTitleStatus } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { auditService } from "../audit/audit.service.js";
import type { AssignSupervisorInput, UpdateThesisTitleInput } from "./supervision.validation.js";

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
}

export class SupervisionService {
  /**
   * Menetapkan dosen pembimbing dan judul tugas akhir sementara (US-05).
   * - Validasi keberadaan akun mahasiswa & dosen
   * - Validasi status aktif akun (isActive === true)
   * - Validasi kesesuaian role (student === STUDENT, supervisor === SUPERVISOR)
   * - Mencegah penetapan ganda (mahasiswa hanya boleh memiliki 1 pembimbing aktif)
   * - Menetapkan judul dengan status otomatis 'PROVISIONAL'
   * - Mencatat aksi SUPERVISOR_ASSIGNED ke tabel append-only change_logs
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
      const created = await tx.supervision.create({
        data: {
          studentId: input.studentId,
          supervisorId: input.supervisorId,
          thesisTitle: input.thesisTitle,
          thesisTitleStatus: ThesisTitleStatus.PROVISIONAL,
        },
        include: {
          student: {
            select: {
              id: true,
              fullName: true,
              email: true,
              identifierNumber: true,
              role: true,
              isActive: true,
            },
          },
          supervisor: {
            select: {
              id: true,
              fullName: true,
              email: true,
              identifierNumber: true,
              role: true,
              isActive: true,
            },
          },
        },
      });

      return created;
    });

    // 5. Catat audit log (US-03)
    await auditService.record({
      actorId,
      entityType: "supervision",
      entityId: supervision.id,
      action: "SUPERVISOR_ASSIGNED",
      changes: {
        studentId: supervision.studentId,
        supervisorId: supervision.supervisorId,
        thesisTitle: supervision.thesisTitle,
        thesisTitleStatus: supervision.thesisTitleStatus,
      },
    });

    return supervision;
  }

  /**
   * Mengambil daftar seluruh penetapan bimbingan (Admin).
   */
  async listSupervisions(): Promise<SupervisionDto[]> {
    const list = await prisma.supervision.findMany({
      orderBy: { startedAt: "desc" },
      include: {
        student: {
          select: {
            id: true,
            fullName: true,
            email: true,
            identifierNumber: true,
            role: true,
            isActive: true,
          },
        },
        supervisor: {
          select: {
            id: true,
            fullName: true,
            email: true,
            identifierNumber: true,
            role: true,
            isActive: true,
          },
        },
      },
    });

    return list;
  }

  /**
   * Mengambil data penetapan bimbingan berdasarkan ID.
   */
  async getSupervisionById(id: string): Promise<SupervisionDto | null> {
    const supervision = await prisma.supervision.findUnique({
      where: { id },
      include: {
        student: {
          select: {
            id: true,
            fullName: true,
            email: true,
            identifierNumber: true,
            role: true,
            isActive: true,
          },
        },
        supervisor: {
          select: {
            id: true,
            fullName: true,
            email: true,
            identifierNumber: true,
            role: true,
            isActive: true,
          },
        },
      },
    });

    return supervision;
  }

  /**
   * Mengambil data penetapan bimbingan aktif milik mahasiswa tertentu.
   */
  async getSupervisionByStudentId(studentId: string): Promise<SupervisionDto | null> {
    const supervision = await prisma.supervision.findUnique({
      where: { studentId },
      include: {
        student: {
          select: {
            id: true,
            fullName: true,
            email: true,
            identifierNumber: true,
            role: true,
            isActive: true,
          },
        },
        supervisor: {
          select: {
            id: true,
            fullName: true,
            email: true,
            identifierNumber: true,
            role: true,
            isActive: true,
          },
        },
      },
    });

    return supervision;
  }

  /**
   * Mengambil daftar mahasiswa bimbingan milik dosen pembimbing tertentu.
   */
  async getSupervisionsBySupervisorId(supervisorId: string): Promise<SupervisionDto[]> {
    const supervisions = await prisma.supervision.findMany({
      where: { supervisorId },
      orderBy: { startedAt: "desc" },
      include: {
        student: {
          select: {
            id: true,
            fullName: true,
            email: true,
            identifierNumber: true,
            role: true,
            isActive: true,
          },
        },
        supervisor: {
          select: {
            id: true,
            fullName: true,
            email: true,
            identifierNumber: true,
            role: true,
            isActive: true,
          },
        },
      },
    });

    return supervisions;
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
        student: {
          select: {
            id: true,
            fullName: true,
            email: true,
            identifierNumber: true,
            role: true,
            isActive: true,
          },
        },
        supervisor: {
          select: {
            id: true,
            fullName: true,
            email: true,
            identifierNumber: true,
            role: true,
            isActive: true,
          },
        },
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

    return updated;
  }
}

export const supervisionService = new SupervisionService();
