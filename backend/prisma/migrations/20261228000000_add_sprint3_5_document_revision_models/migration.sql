CREATE TYPE "RevisionCategory" AS ENUM ('RINGAN', 'MAYOR', 'LAINNYA');
CREATE TYPE "DocumentType" AS ENUM ('DRAFT_TA', 'FINAL');
ALTER TYPE "RevisionStatus" ADD VALUE 'AWAITING_REVIEW';

ALTER TABLE "documents"
    RENAME COLUMN "storageKey" TO "storage_key";
ALTER TABLE "documents"
    RENAME COLUMN "mimeType" TO "mime_type";

ALTER TABLE "documents"
    ADD COLUMN "version_number" INTEGER,
    ADD COLUMN "document_type" "DocumentType",
    ADD COLUMN "file_size" INTEGER,
    ADD COLUMN "checksum" TEXT;

WITH numbered_documents AS (
    SELECT "id",
           ROW_NUMBER() OVER (
               PARTITION BY "supervisionId"
               ORDER BY "createdAt", "id"
           )::INTEGER AS version_number
    FROM "documents"
)
UPDATE "documents" AS document
SET "version_number" = numbered_documents.version_number,
    "document_type" = 'DRAFT_TA',
    "file_size" = 0,
    "checksum" = ''
FROM numbered_documents
WHERE document."id" = numbered_documents."id";

ALTER TABLE "documents"
    ALTER COLUMN "version_number" SET NOT NULL,
    ALTER COLUMN "document_type" SET DEFAULT 'DRAFT_TA',
    ALTER COLUMN "document_type" SET NOT NULL,
    ALTER COLUMN "file_size" SET NOT NULL,
    ALTER COLUMN "checksum" SET NOT NULL;

CREATE UNIQUE INDEX "documents_storage_key_key" ON "documents"("storage_key");
CREATE UNIQUE INDEX "documents_supervisionId_document_type_version_number_key"
    ON "documents"("supervisionId", "document_type", "version_number");

ALTER TABLE "revision_items"
    ADD COLUMN "category" "RevisionCategory" NOT NULL DEFAULT 'LAINNYA',
    ADD COLUMN "document_id" UUID;

CREATE INDEX "revision_items_sessionId_status_idx" ON "revision_items"("sessionId", "status");
CREATE INDEX "revision_items_document_id_idx" ON "revision_items"("document_id");
ALTER TABLE "revision_items"
    ADD CONSTRAINT "revision_items_document_id_fkey"
        FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "document_comments" (
    "id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "parent_id" UUID,
    "reference" TEXT,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "document_comments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "document_comments_document_id_fkey"
        FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "document_comments_author_id_fkey"
        FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "document_comments_parent_id_fkey"
        FOREIGN KEY ("parent_id") REFERENCES "document_comments"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "document_comments_document_id_created_at_idx" ON "document_comments"("document_id", "created_at");
CREATE INDEX "document_comments_parent_id_created_at_idx" ON "document_comments"("parent_id", "created_at");

CREATE TABLE "revision_history" (
    "id" UUID NOT NULL,
    "revision_item_id" UUID NOT NULL,
    "changed_by_id" UUID NOT NULL,
    "previous_status" "RevisionStatus",
    "status" "RevisionStatus" NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "revision_history_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "revision_history_revision_item_id_fkey"
        FOREIGN KEY ("revision_item_id") REFERENCES "revision_items"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "revision_history_changed_by_id_fkey"
        FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "revision_history_revision_item_id_created_at_idx"
    ON "revision_history"("revision_item_id", "created_at");
