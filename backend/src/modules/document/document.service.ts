import { createHash, randomUUID } from "node:crypto";
import { Prisma, UserRole } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import type { TokenPayload } from "../auth/auth.service.js";
import { DocumentError, type DocumentUploadFields, type UploadedFile } from "./document.validation.js";
import { documentStorage } from "./document.storage.js";

function assertSupervisionAccess(
  actor: TokenPayload,
  supervision: { studentId: string; supervisorId: string }
): void {
  if (
    (actor.role === UserRole.STUDENT && actor.sub === supervision.studentId) ||
    (actor.role === UserRole.SUPERVISOR && actor.sub === supervision.supervisorId)
  ) {
    return;
  }
  throw new DocumentError(403, "Anda tidak memiliki akses ke dokumen bimbingan ini.");
}

function mapPrismaConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P2002" || error.code === "P2034")
  );
}

export class DocumentService {
  async upload(
    studentId: string,
    fields: DocumentUploadFields,
    file: UploadedFile
  ) {
    const supervision = await prisma.supervision.findUnique({
      where: { studentId },
      select: { id: true },
    });
    if (!supervision) {
      throw new DocumentError(404, "Data bimbingan mahasiswa tidak ditemukan.");
    }

    const extension = file.fileName.toLowerCase().endsWith(".pdf") ? "pdf" : "docx";
    const storageKey = `${supervision.id}/${randomUUID()}.${extension}`;
    await documentStorage.put(storageKey, file.bytes, file.mimeType);

    try {
      return await prisma.$transaction(
        async (tx) => {
          if (fields.sessionId) {
            const session = await tx.session.findUnique({
              where: { id: fields.sessionId },
              select: { supervisionId: true },
            });
            if (!session || session.supervisionId !== supervision.id) {
              throw new DocumentError(404, "Sesi bimbingan tidak ditemukan.");
            }
          }

          const latest = await tx.document.findFirst({
            where: { supervisionId: supervision.id, documentType: fields.documentType },
            orderBy: { versionNumber: "desc" },
            select: { versionNumber: true },
          });
          const document = await tx.document.create({
            data: {
              supervisionId: supervision.id,
              ...(fields.sessionId ? { sessionId: fields.sessionId } : {}),
              uploadedById: studentId,
              fileName: file.fileName,
              storageKey,
              mimeType: file.mimeType,
              versionNumber: (latest?.versionNumber ?? 0) + 1,
              documentType: fields.documentType,
              fileSize: file.bytes.length,
              checksum: createHash("sha256").update(file.bytes).digest("hex"),
            },
            include: {
              uploadedBy: { select: { id: true, fullName: true } },
              session: { select: { id: true, scheduledAt: true, topic: true } },
            },
          });
          await tx.changeLog.create({
            data: {
              actorId: studentId,
              entityType: "document",
              entityId: document.id,
              action: "DOCUMENT_UPLOADED",
              changes: {
                supervisionId: supervision.id,
                versionNumber: document.versionNumber,
                documentType: document.documentType,
                fileName: document.fileName,
                fileSize: document.fileSize,
                checksum: document.checksum,
              },
            },
          });
          return document;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      );
    } catch (error: unknown) {
      try {
        await documentStorage.remove(storageKey);
      } catch (cleanupError: unknown) {
        throw new AggregateError(
          [error, cleanupError],
          "Dokumen gagal disimpan ke database dan file sementara tidak dapat dibersihkan."
        );
      }
      if (mapPrismaConflict(error)) {
        throw new DocumentError(409, "Versi dokumen berubah bersamaan. Silakan unggah kembali.");
      }
      throw error;
    }
  }

  async listForSupervision(actor: TokenPayload, supervisionId: string) {
    const supervision = await prisma.supervision.findUnique({
      where: { id: supervisionId },
      select: { studentId: true, supervisorId: true },
    });
    if (!supervision) {
      throw new DocumentError(404, "Data bimbingan tidak ditemukan.");
    }
    assertSupervisionAccess(actor, supervision);
    return prisma.document.findMany({
      where: { supervisionId },
      orderBy: [{ documentType: "asc" }, { versionNumber: "desc" }],
      include: {
        uploadedBy: { select: { id: true, fullName: true } },
        session: { select: { id: true, scheduledAt: true, topic: true } },
      },
    });
  }

  async download(actor: TokenPayload, documentId: string) {
    const document = await prisma.document.findUnique({
      where: { id: documentId },
      include: {
        supervision: { select: { studentId: true, supervisorId: true } },
      },
    });
    if (!document) {
      throw new DocumentError(404, "Dokumen tidak ditemukan.");
    }
    assertSupervisionAccess(actor, document.supervision);
    const bytes = await documentStorage.get(document.storageKey);
    return { document, bytes };
  }

  async listStudentDocuments(actor: TokenPayload) {
    const supervision = await prisma.supervision.findUnique({
      where: { studentId: actor.sub },
      select: { id: true },
    });
    if (!supervision) {
      throw new DocumentError(404, "Data bimbingan mahasiswa tidak ditemukan.");
    }
    return this.listForSupervision(actor, supervision.id);
  }

  async listSupervisorStudentDocuments(actor: TokenPayload, studentId: string) {
    const supervision = await prisma.supervision.findUnique({
      where: { studentId },
      select: { id: true, supervisorId: true },
    });
    if (!supervision) {
      throw new DocumentError(404, "Data bimbingan mahasiswa tidak ditemukan.");
    }
    if (supervision.supervisorId !== actor.sub) {
      throw new DocumentError(403, "Mahasiswa tersebut bukan mahasiswa bimbingan Anda.");
    }
    return this.listForSupervision(actor, supervision.id);
  }
}

export const documentService = new DocumentService();
