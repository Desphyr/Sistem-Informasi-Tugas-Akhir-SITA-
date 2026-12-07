import { PrismaClient, ThesisTitleStatus, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEFAULT_DEV_PASSWORD = "Password123!";

const rawUsers = [
  { fullName: "Admin SITA", email: "admin@sita.example", identifierNumber: "ADM-001", role: UserRole.ADMIN },
  { fullName: "Dosen Satu", email: "dosen1@sita.example", identifierNumber: "198001012010121001", role: UserRole.SUPERVISOR },
  { fullName: "Dosen Dua", email: "dosen2@sita.example", identifierNumber: "198102022011121002", role: UserRole.SUPERVISOR },
  { fullName: "Dosen Tiga", email: "dosen3@sita.example", identifierNumber: "198203032012121003", role: UserRole.SUPERVISOR },
  { fullName: "Mahasiswa Satu", email: "mahasiswa1@sita.example", identifierNumber: "120220001", role: UserRole.STUDENT },
  { fullName: "Mahasiswa Dua", email: "mahasiswa2@sita.example", identifierNumber: "120220002", role: UserRole.STUDENT },
  { fullName: "Mahasiswa Tiga", email: "mahasiswa3@sita.example", identifierNumber: "120220003", role: UserRole.STUDENT },
  { fullName: "Mahasiswa Empat", email: "mahasiswa4@sita.example", identifierNumber: "120220004", role: UserRole.STUDENT },
  { fullName: "Mahasiswa Lima", email: "mahasiswa5@sita.example", identifierNumber: "120220005", role: UserRole.STUDENT },
];

const supervisionAssignments = [
  {
    studentEmail: "mahasiswa1@sita.example",
    supervisorEmail: "dosen1@sita.example",
    thesisTitle: "Rancang Bangun Sistem Monitoring Bimbingan Tugas Akhir Berbasis Web",
  },
  {
    studentEmail: "mahasiswa2@sita.example",
    supervisorEmail: "dosen1@sita.example",
    thesisTitle: "Optimasi Penjadwalan Bimbingan Akademik dengan Deteksi Konflik Otomatis",
  },
  {
    studentEmail: "mahasiswa3@sita.example",
    supervisorEmail: "dosen2@sita.example",
    thesisTitle: "Implementasi Audit Trail Append-Only pada Sistem Informasi Akademik",
  },
  {
    studentEmail: "mahasiswa4@sita.example",
    supervisorEmail: "dosen2@sita.example",
    thesisTitle: "Analisis Keamanan RBAC dan Isolasi Data Multi-Peran pada Aplikasi Kampus",
  },
  {
    studentEmail: "mahasiswa5@sita.example",
    supervisorEmail: "dosen3@sita.example",
    thesisTitle: "Sistem Validasi Kelayakan Administrasi Sidang Tugas Akhir Terintegrasi",
  },
];

async function main(): Promise<void> {
  const usersByEmail = new Map<string, string>();
  const defaultPasswordHash = await bcrypt.hash(DEFAULT_DEV_PASSWORD, 10);

  for (const user of rawUsers) {
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email: user.email }, { identifierNumber: user.identifierNumber }],
      },
    });

    const savedUser = existingUser
      ? await prisma.user.update({
          where: { id: existingUser.id },
          data: {
            fullName: user.fullName,
            email: user.email,
            identifierNumber: user.identifierNumber,
            role: user.role,
            passwordHash: defaultPasswordHash,
            isActive: true,
          },
        })
      : await prisma.user.create({
          data: {
            ...user,
            passwordHash: defaultPasswordHash,
            isActive: true,
          },
        });
    usersByEmail.set(user.email, savedUser.id);
  }

  for (const assignment of supervisionAssignments) {
    const studentId = usersByEmail.get(assignment.studentEmail);
    const supervisorId = usersByEmail.get(assignment.supervisorEmail);

    if (!studentId || !supervisorId) {
      throw new Error(`Missing seeded user for ${assignment.studentEmail}`);
    }

    await prisma.supervision.upsert({
      where: { studentId },
      update: {
        supervisorId,
        thesisTitle: assignment.thesisTitle,
        thesisTitleStatus: ThesisTitleStatus.PROVISIONAL,
      },
      create: {
        studentId,
        supervisorId,
        thesisTitle: assignment.thesisTitle,
        thesisTitleStatus: ThesisTitleStatus.PROVISIONAL,
      },
    });
  }

  await prisma.supervisionParameter.upsert({
    where: { key: "DEFAULT" },
    update: {},
    create: {
      key: "DEFAULT",
      minVerifiedSessions: 8,
      requireLogbookNotes: true,
    },
  });

  console.info("Seeded 1 admin, 3 supervisors, 5 students, 5 supervisions, and default US-06 supervision parameters.");
}

main()
  .catch((error: unknown) => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
