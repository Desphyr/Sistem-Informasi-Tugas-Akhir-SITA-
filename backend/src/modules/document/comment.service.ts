import { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { authorizationService } from "../authorization/authorization.service.js";
import type { TokenPayload } from "../auth/auth.service.js";
import type { CreateDocumentCommentInput } from "./comment.validation.js";
import { DocumentError } from "./document.validation.js";

export class DocumentCommentService {
  private async assertDocumentAccess(documentId: string, actor: TokenPayload): Promise<void> {
    const document = await prisma.document.findUnique({
      where: { id: documentId },
      select: { supervisionId: true },
    });
    if (!document) {
      throw new DocumentError(404, "Dokumen tidak ditemukan.");
    }
    if (!(await authorizationService.canAccessSupervision(actor, document.supervisionId))) {
      throw new DocumentError(403, "Anda tidak memiliki akses ke komentar dokumen ini.");
    }
  }

  async list(documentId: string, actor: TokenPayload) {
    await this.assertDocumentAccess(documentId, actor);
    return prisma.documentComment.findMany({
      where: { documentId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      include: {
        author: { select: { id: true, fullName: true, role: true } },
      },
    });
  }

  async create(
    documentId: string,
    actor: TokenPayload,
    input: CreateDocumentCommentInput
  ) {
    await this.assertDocumentAccess(documentId, actor);
    return prisma.$transaction(async (tx) => {
      if (input.parentId) {
        const parent = await tx.documentComment.findUnique({
          where: { id: input.parentId },
          select: { documentId: true, parentId: true },
        });
        if (!parent || parent.documentId !== documentId) {
          throw new DocumentError(404, "Komentar induk tidak ditemukan pada dokumen ini.");
        }
        if (parent.parentId) {
          throw new DocumentError(409, "Balasan komentar hanya dapat ditambahkan pada komentar utama.");
        }
      }

      const comment = await tx.documentComment.create({
        data: {
          documentId,
          authorId: actor.sub,
          body: input.body,
          ...(input.reference ? { reference: input.reference } : {}),
          ...(input.parentId ? { parentId: input.parentId } : {}),
        },
        include: {
          author: { select: { id: true, fullName: true, role: true } },
        },
      });
      await tx.changeLog.create({
        data: {
          actorId: actor.sub,
          entityType: "document_comment",
          entityId: comment.id,
          action: input.parentId ? "DOCUMENT_COMMENT_REPLIED" : "DOCUMENT_COMMENT_CREATED",
          changes: {
            documentId,
            parentId: input.parentId ?? null,
            reference: input.reference ?? null,
          } satisfies Prisma.InputJsonObject,
        },
      });
      return comment;
    });
  }
}

export const documentCommentService = new DocumentCommentService();
