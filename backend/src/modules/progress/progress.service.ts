import { Prisma, RevisionStatus, SessionVerificationStatus } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { supervisionService, evaluateSupervisionCompliance } from "../supervision/supervision.service.js";
import type { SessionComplianceInput } from "../supervision/supervision.service.js";

const timelineInclude = Prisma.validator<Prisma.SupervisionInclude>()({
  student: { select: { id: true, fullName: true, identifierNumber: true } },
  supervisor: { select: { id: true, fullName: true, identifierNumber: true } },
  sessions: {
    select: {
      id: true,
      scheduledAt: true,
      createdAt: true,
      submittedAt: true,
      verifiedAt: true,
      topic: true,
      discussionSummary: true,
      supervisorGuidance: true,
      followUp: true,
      logbookNotes: true,
      status: true,
      verificationStatus: true,
      isVerified: true,
      revisionItems: {
        select: {
          id: true,
          description: true,
          category: true,
          status: true,
          createdAt: true,
          document: { select: { id: true, fileName: true, versionNumber: true } },
          history: {
            orderBy: { createdAt: "asc" as const },
            select: { status: true, previousStatus: true, note: true, createdAt: true },
          },
        },
      },
    },
  },
  documents: {
    orderBy: [{ documentType: "asc" as const }, { versionNumber: "desc" as const }],
    select: {
      id: true,
      fileName: true,
      versionNumber: true,
      documentType: true,
      createdAt: true,
    },
  },
  targetDates: {
    orderBy: { targetAt: "asc" as const },
    select: { id: true, title: true, targetAt: true, status: true, completedAt: true },
  },
});

type SupervisionTimelineRecord = Prisma.SupervisionGetPayload<{ include: typeof timelineInclude }>;

export class ProgressError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "ProgressError";
  }
}

function createTimeline(
  record: SupervisionTimelineRecord,
  parameter: { minVerifiedSessions: number; requireLogbookNotes: boolean }
) {
  const sessions = record.sessions;
  const revisions = sessions.flatMap((session) =>
    session.revisionItems.map((revision) => ({ ...revision, sessionId: session.id, topic: session.topic }))
  );
  const eligibilitySessions: SessionComplianceInput[] = sessions.map((session) => ({
    id: session.id,
    status: session.status,
    logbookNotes: session.logbookNotes,
    isVerified: session.isVerified,
  }));
  const eligibility = evaluateSupervisionCompliance(eligibilitySessions, parameter);

  const revisionOpenCount = revisions.filter((revision) => revision.status !== RevisionStatus.COMPLETED).length;
  const hasDraft = record.documents.some((document) => document.documentType === "DRAFT_TA");
  const checkpoints = [
    {
      id: "CP-2",
      title: "Pembimbing dan judul ditetapkan",
      status: record.supervisorId && record.thesisTitle ? "TERCAPAI" : "BELUM",
      blocker: !record.thesisTitle ? "Judul tugas akhir belum diisi." : null,
    },
    {
      id: "CP-3",
      title: "Kuota sesi dan logbook bimbingan",
      status: eligibility.eligible ? "TERCAPAI" : "BELUM",
      verifiedSessions: eligibility.verifiedSessions,
      requiredSessions: eligibility.minVerifiedSessions,
      blocker: eligibility.reasons.join(" "),
    },
    {
      id: "CP-4",
      title: "Draf tugas akhir terunggah",
      status: hasDraft ? "TERCAPAI" : "BELUM",
      blocker: hasDraft ? null : "Belum ada dokumen DRAFT_TA yang diunggah.",
    },
    {
      id: "CP-5",
      title: "Seluruh revisi diselesaikan",
      status: revisionOpenCount === 0 ? "TERCAPAI" : "BELUM",
      openRevisionCount: revisionOpenCount,
      blocker: revisionOpenCount === 0
        ? null
        : `${revisionOpenCount} butir revisi belum selesai.`,
    },
  ];
  const completedCheckpoints = checkpoints.filter((checkpoint) => checkpoint.status === "TERCAPAI").length;
  const activeCheckpoint = checkpoints.find((checkpoint) => checkpoint.status !== "TERCAPAI")?.id ?? null;

  const activities: Array<Record<string, string | Date | null>> = [];
  for (const session of sessions) {
    activities.push({
      type: "SESSION_RECORDED",
      id: session.id,
      occurredAt: session.submittedAt,
      title: `Catatan bimbingan: ${session.topic}`,
      status: session.verificationStatus,
    });
    if (session.verificationStatus !== SessionVerificationStatus.MENUNGGU_VERIFIKASI) {
      activities.push({
        type: "SESSION_REVIEWED",
        id: session.id,
        occurredAt: session.verifiedAt,
        title: `Catatan bimbingan ditinjau: ${session.topic}`,
        status: session.verificationStatus,
      });
    }
  }
  for (const document of record.documents) {
    activities.push({
      type: "DOCUMENT_UPLOADED",
      id: document.id,
      occurredAt: document.createdAt,
      title: `${document.documentType} v${document.versionNumber}: ${document.fileName}`,
      status: "UPLOADED",
    });
  }
  for (const revision of revisions) {
    activities.push({
      type: "REVISION_CREATED",
      id: revision.id,
      occurredAt: revision.createdAt,
      title: `Revisi ${revision.category}: ${revision.description}`,
      status: revision.status,
    });
    for (const history of revision.history) {
      activities.push({
        type: "REVISION_STATUS_CHANGED",
        id: revision.id,
        occurredAt: history.createdAt,
        title: history.note ?? `Status revisi berubah ke ${history.status}`,
        status: history.status,
      });
    }
  }
  for (const target of record.targetDates) {
    activities.push({
      type: "TARGET_DATE",
      id: target.id,
      occurredAt: target.completedAt ?? target.targetAt,
      title: target.title,
      status: target.status,
    });
  }

  return {
    supervisionId: record.id,
    student: record.student,
    supervisor: record.supervisor,
    thesisTitle: record.thesisTitle,
    scope: "CP-2..CP-5",
    progressPercent: Math.floor((completedCheckpoints / checkpoints.length) * 100),
    completedCheckpoints,
    totalCheckpoints: checkpoints.length,
    activeCheckpoint,
    checkpoints,
    eligibility,
    revisions,
    latestDocuments: record.documents.filter((document, index, all) =>
      !all.slice(0, index).some((previous) => previous.documentType === document.documentType)
    ),
    targets: record.targetDates,
    timeline: activities.sort((left, right) =>
      new Date(right.occurredAt ?? 0).getTime() - new Date(left.occurredAt ?? 0).getTime()
    ),
  };
}

export class ProgressService {
  async getStudentTimeline(studentId: string) {
    const [record, parameter] = await Promise.all([
      prisma.supervision.findUnique({
        where: { studentId },
        include: timelineInclude,
      }),
      supervisionService.getSupervisionParameter(),
    ]);
    if (!record) {
      throw new ProgressError(404, "Data bimbingan mahasiswa tidak ditemukan.");
    }
    return createTimeline(record, parameter);
  }

  async getSupervisorStudentTimeline(supervisorId: string, studentId: string) {
    const [record, parameter] = await Promise.all([
      prisma.supervision.findUnique({
        where: { studentId },
        include: timelineInclude,
      }),
      supervisionService.getSupervisionParameter(),
    ]);
    if (!record) {
      throw new ProgressError(404, "Data bimbingan mahasiswa tidak ditemukan.");
    }
    if (record.supervisorId !== supervisorId) {
      throw new ProgressError(403, "Mahasiswa tersebut bukan mahasiswa bimbingan Anda.");
    }
    return createTimeline(record, parameter);
  }

  async getAdminTimelines() {
    const [records, parameter] = await Promise.all([
      prisma.supervision.findMany({
        orderBy: { startedAt: "desc" },
        include: timelineInclude,
      }),
      supervisionService.getSupervisionParameter(),
    ]);
    return records.map((record) => createTimeline(record, parameter));
  }
}

export const progressService = new ProgressService();
