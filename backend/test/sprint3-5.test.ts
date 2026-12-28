process.env.NODE_ENV = "test";

import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { after, before, describe, it } from "node:test";
import {
  DocumentType,
  Prisma,
  RevisionCategory,
  RevisionStatus,
  SessionStatus,
  SessionVerificationStatus,
  UserRole,
} from "@prisma/client";
import { prisma } from "../src/config/prisma.js";
import { createApplicationServer } from "../src/index.js";
import { authService, type SafeUser, type TokenPayload } from "../src/modules/auth/auth.service.js";
import { config } from "../src/config/env.js";
import { documentStorage } from "../src/modules/document/document.storage.js";
import { documentService } from "../src/modules/document/document.service.js";
import { documentCommentService } from "../src/modules/document/comment.service.js";
import { validateCreateDocumentCommentInput } from "../src/modules/document/comment.validation.js";
import { DocumentError, validateUploadFile } from "../src/modules/document/document.validation.js";
import { revisionService, RevisionError } from "../src/modules/revision/revision.service.js";
import { progressService } from "../src/modules/progress/progress.service.js";
import { supervisionService } from "../src/modules/supervision/supervision.service.js";
import { authorizationService } from "../src/modules/authorization/authorization.service.js";
import { createLogbookPdf } from "../src/modules/session/logbook-pdf.js";

const student: SafeUser = {
  id: "50000000-0000-0000-0000-000000000001",
  fullName: "Mahasiswa Uji",
  email: "student@sita.test",
  role: UserRole.STUDENT,
  createdAt: new Date("2026-01-01T00:00:00Z"),
};
const otherStudent: SafeUser = {
  ...student,
  id: "50000000-0000-0000-0000-000000000002",
  email: "other@sita.test",
};
const supervisor: SafeUser = {
  ...student,
  id: "50000000-0000-0000-0000-000000000003",
  email: "supervisor@sita.test",
  role: UserRole.SUPERVISOR,
};
const supervisionId = "50000000-0000-0000-0000-000000000010";
const sessionId = "50000000-0000-0000-0000-000000000011";
const documentId = "50000000-0000-0000-0000-000000000012";
const revisionId = "50000000-0000-0000-0000-000000000013";

function tokenPayload(user: SafeUser): TokenPayload {
  return { sub: user.id, email: user.email, role: user.role };
}

function headersFor(user: SafeUser): Record<string, string> {
  return {
    Authorization: `Bearer ${authService.generateToken(user).token}`,
  };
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

describe("US-13–US-18 backend acceptance", () => {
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

  it("rejects mismatched file extensions, MIME types, and content signatures", () => {
    assert.throws(
      () => validateUploadFile({
        fileName: "draft.pdf",
        mimeType: "application/pdf",
        bytes: Buffer.from("<html>"),
      }, config.uploadMaxSizeBytes),
      DocumentError
    );
    assert.throws(
      () => validateUploadFile({
        fileName: "draft.docx",
        mimeType: "application/pdf",
        bytes: Buffer.from("%PDF-1.7"),
      }, config.uploadMaxSizeBytes),
      DocumentError
    );
    assert.throws(
      () => validateUploadFile({
        fileName: "draft.pdf",
        mimeType: "application/pdf",
        bytes: Buffer.from("%PDF-1.7"),
      }, 4),
      (error: unknown) => error instanceof DocumentError && error.statusCode === 413
    );
    assert.doesNotThrow(() => validateUploadFile({
      fileName: "draft.pdf",
      mimeType: "application/pdf",
      bytes: Buffer.from("%PDF-1.7\nbody"),
    }, config.uploadMaxSizeBytes));
    assert.doesNotThrow(() => validateUploadFile({
      fileName: "draft.docx",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      bytes: Buffer.from([0x50, 0x4b, 0x03, 0x04]),
    }, config.uploadMaxSizeBytes));
  });

  it("uploads a valid multipart PDF, versions it, and denies cross-student document access", async () => {
    let recordedDocument: Record<string, unknown> | undefined;
    let auditAction: string | undefined;
    let storagePutCalled = false;
    const restoreStorage = replaceMethod(documentStorage, "put", async () => {
      storagePutCalled = true;
    });
    const restoreSupervision = replaceMethod(prisma.supervision, "findUnique", async () => ({
      id: supervisionId,
    }));
    const restoreTransaction = mockTransaction({
      document: {
        findFirst: async () => ({ versionNumber: 2 }),
        create: async (args: { data: Record<string, unknown> }) => {
          recordedDocument = args.data;
          return { id: documentId, ...args.data, uploadedBy: { id: student.id, fullName: student.fullName }, session: null };
        },
      },
      changeLog: {
        create: async (args: { data: { action: string } }) => {
          auditAction = args.data.action;
          return {};
        },
      },
    });
    try {
      const form = new FormData();
      form.append("documentType", DocumentType.DRAFT_TA);
      form.append("file", new Blob([Buffer.from("%PDF-1.7\nSITA")], { type: "application/pdf" }), "draft.pdf");
      const uploaded = await fetch(`${baseUrl}/api/student/documents`, {
        method: "POST",
        headers: headersFor(student),
        body: form,
      });
      const result = await uploaded.json() as { data: Record<string, unknown> };
      assert.equal(uploaded.status, 201);
      assert.equal(result.data.versionNumber, 3);
      assert.equal(recordedDocument?.uploadedById, student.id);
      assert.equal(recordedDocument?.documentType, DocumentType.DRAFT_TA);
      assert.equal(auditAction, "DOCUMENT_UPLOADED");
      assert.equal(storagePutCalled, true);

      const denied = await fetch(`${baseUrl}/api/supervisions/${supervisionId}/documents`, {
        headers: headersFor(otherStudent),
      });
      assert.equal(denied.status, 403);
    } finally {
      restoreTransaction();
      restoreSupervision();
      restoreStorage();
    }
  });

  it("cleans up a stored document when its database transaction fails", async () => {
    let removedKey: string | undefined;
    const restorePut = replaceMethod(documentStorage, "put", async () => {});
    const restoreRemove = replaceMethod(documentStorage, "remove", async (key: string) => {
      removedKey = key;
    });
    const restoreSupervision = replaceMethod(prisma.supervision, "findUnique", async () => ({
      id: supervisionId,
    }));
    const restoreTransaction = replaceMethod(prisma, "$transaction", async () => {
      throw new Error("database write failed");
    });
    try {
      await assert.rejects(
        () => documentService.upload(
          student.id,
          { documentType: DocumentType.DRAFT_TA },
          { fileName: "draft.pdf", mimeType: "application/pdf", bytes: Buffer.from("%PDF-1.7") }
        ),
        /database write failed/
      );
      assert.match(String(removedKey), new RegExp(`^${supervisionId}/`));
    } finally {
      restoreTransaction();
      restoreSupervision();
      restoreRemove();
      restorePut();
    }
  });

  it("creates document comment threads only within the shared supervision", async () => {
    const replyId = "50000000-0000-0000-0000-000000000015";
    let recordedParentId: string | undefined;
    let auditAction: string | undefined;
    let canAccess = true;
    const restoreDocument = replaceMethod(prisma.document, "findUnique", async () => ({
      supervisionId,
    }));
    const restoreAccess = replaceMethod(
      authorizationService,
      "canAccessSupervision",
      async () => canAccess
    );
    const restoreTransaction = mockTransaction({
      documentComment: {
        findUnique: async () => ({ documentId, parentId: null }),
        create: async (args: { data: { parentId?: string } }) => {
          recordedParentId = args.data.parentId;
          return {
            id: replyId,
            ...args.data,
            author: { id: student.id, fullName: student.fullName, role: student.role },
          };
        },
      },
      changeLog: {
        create: async (args: { data: { action: string } }) => {
          auditAction = args.data.action;
          return {};
        },
      },
    });
    try {
      assert.equal(validateCreateDocumentCommentInput({ body: " " }).valid, false);
      const result = await documentCommentService.create(documentId, tokenPayload(student), {
        body: "Tolong jelaskan bagian ini.",
        reference: "Bab 2 halaman 4",
        parentId: "50000000-0000-0000-0000-000000000016",
      });
      assert.equal(result.id, replyId);
      assert.equal(recordedParentId, "50000000-0000-0000-0000-000000000016");
      assert.equal(auditAction, "DOCUMENT_COMMENT_REPLIED");

      canAccess = false;
      await assert.rejects(
        () => documentCommentService.list(documentId, tokenPayload(otherStudent)),
        (error: unknown) => error instanceof DocumentError && error.statusCode === 403
      );
    } finally {
      restoreTransaction();
      restoreAccess();
      restoreDocument();
    }
  });

  it("enforces revision ownership, valid transitions, and explicit history", async () => {
    let status: RevisionStatus = RevisionStatus.OPEN;
    const historyStatuses: RevisionStatus[] = [];
    let auditAction: string | undefined;
    const tx = {
      revisionItem: {
        findUnique: async () => ({
          id: revisionId,
          status,
          documentId: null,
          session: {
            supervision: {
              id: supervisionId,
              studentId: student.id,
              supervisorId: supervisor.id,
            },
          },
        }),
        update: async (args: { data: { status: RevisionStatus } }) => {
          status = args.data.status;
          return { id: revisionId, ...args.data, history: [] };
        },
      },
      revisionHistory: {
        create: async (args: { data: { status: RevisionStatus } }) => {
          historyStatuses.push(args.data.status);
          return {};
        },
      },
      changeLog: {
        create: async (args: { data: { action: string } }) => {
          auditAction = args.data.action;
          return {};
        },
      },
    };
    const restoreTransaction = mockTransaction(tx);
    try {
      const updated = await revisionService.updateStatus(
        tokenPayload(student),
        revisionId,
        { status: RevisionStatus.IN_PROGRESS }
      );
      assert.equal(updated.status, RevisionStatus.IN_PROGRESS);
      assert.deepEqual(historyStatuses, [RevisionStatus.IN_PROGRESS]);
      assert.equal(auditAction, "REVISION_STATUS_CHANGED");

      await assert.rejects(
        () => revisionService.updateStatus(
          tokenPayload(student),
          revisionId,
          { status: RevisionStatus.AWAITING_REVIEW }
        ),
        (error: unknown) => error instanceof RevisionError && error.statusCode === 400
      );
      status = RevisionStatus.AWAITING_REVIEW;
      const completed = await revisionService.updateStatus(
        tokenPayload(supervisor),
        revisionId,
        { status: RevisionStatus.COMPLETED }
      );
      assert.equal(completed.status, RevisionStatus.COMPLETED);
      assert.equal(historyStatuses.at(-1), RevisionStatus.COMPLETED);

      await assert.rejects(
        () => revisionService.updateStatus(
          tokenPayload(otherStudent),
          revisionId,
          { status: RevisionStatus.IN_PROGRESS }
        ),
        (error: unknown) => error instanceof RevisionError && error.statusCode === 403
      );
      await assert.rejects(
        () => revisionService.updateStatus(
          tokenPayload(student),
          revisionId,
          { status: RevisionStatus.COMPLETED }
        ),
        (error: unknown) => error instanceof RevisionError && error.statusCode === 403
      );
    } finally {
      restoreTransaction();
    }
  });

  it("aggregates dashboard checkpoints from verified sessions, drafts, revisions, and targets", async () => {
    const restoreParameters = replaceMethod(supervisionService, "getSupervisionParameter", async () => ({
      id: "parameter",
      key: "DEFAULT",
      minVerifiedSessions: 1,
      requireLogbookNotes: true,
      updatedById: null,
      updatedAt: new Date(),
    }));
    const restoreSupervision = replaceMethod(prisma.supervision, "findUnique", async () => ({
      id: supervisionId,
      studentId: student.id,
      supervisorId: supervisor.id,
      thesisTitle: "Sistem Informasi",
      student: { id: student.id, fullName: student.fullName, identifierNumber: "NIM-1" },
      supervisor: { id: supervisor.id, fullName: supervisor.fullName, identifierNumber: "NIP-1" },
      sessions: [{
        id: sessionId,
        scheduledAt: new Date("2026-12-01T00:00:00Z"),
        createdAt: new Date("2026-12-01T00:00:00Z"),
        submittedAt: new Date("2026-12-01T00:00:00Z"),
        verifiedAt: new Date("2026-12-02T00:00:00Z"),
        topic: "Review",
        discussionSummary: "Hasil",
        supervisorGuidance: "Arahan",
        followUp: "Tindak lanjut",
        logbookNotes: "Lengkap",
        status: SessionStatus.COMPLETED,
        verificationStatus: SessionVerificationStatus.TERVERIFIKASI,
        isVerified: true,
        revisionItems: [{
          id: revisionId,
          description: "Perbaiki bab",
          category: RevisionCategory.MAYOR,
          status: RevisionStatus.COMPLETED,
          createdAt: new Date("2026-12-02T00:00:00Z"),
          document: null,
          history: [],
        }],
      }],
      documents: [{
        id: documentId,
        fileName: "draft.pdf",
        versionNumber: 1,
        documentType: DocumentType.DRAFT_TA,
        createdAt: new Date("2026-12-03T00:00:00Z"),
      }],
      targetDates: [{
        id: "50000000-0000-0000-0000-000000000014",
        title: "Review Bab 2",
        targetAt: new Date("2026-12-10T00:00:00Z"),
        status: "COMPLETED",
        completedAt: new Date("2026-12-09T00:00:00Z"),
      }],
    }));
    try {
      const timeline = await progressService.getStudentTimeline(student.id);
      assert.equal(timeline.scope, "CP-2..CP-5");
      assert.equal(timeline.progressPercent, 100);
      assert.equal(timeline.eligibility.eligible, true);
      assert.equal(timeline.targets.length, 1);
      assert.ok(timeline.timeline.length >= 4);
    } finally {
      restoreSupervision();
      restoreParameters();
    }
  });

  it("creates a valid multi-page-capable PDF logbook with only verified session data", () => {
    const pdf = createLogbookPdf({
      student: { fullName: "Mahasiswa Uji", identifierNumber: "NIM-1" },
      supervisor: { fullName: "Dosen Uji" },
      thesisTitle: "Sistem Informasi",
      sessions: [{
        scheduledAt: new Date("2026-12-01T10:00:00Z"),
        topic: "Review Bab 1",
        discussionSummary: "Rumusan masalah telah dibahas.",
        supervisorGuidance: "Perjelas batasan penelitian.",
        followUp: "Perbaiki Bab 1.",
        supervisorFeedback: "Catatan sesuai.",
        verifiedAt: new Date("2026-12-02T10:00:00Z"),
        verifiedBy: { fullName: "Dosen Uji" },
      }],
    });
    assert.equal(pdf.subarray(0, 8).toString("ascii"), "%PDF-1.4");
    assert.match(pdf.toString("ascii"), /Catatan sesuai/);
    assert.match(pdf.toString("ascii"), /xref/);
    assert.ok(config.uploadMaxSizeBytes > 0);
  });
});
