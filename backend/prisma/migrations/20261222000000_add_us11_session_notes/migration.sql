CREATE TYPE "SessionModality" AS ENUM ('ONLINE', 'OFFLINE');
CREATE TYPE "SessionVerificationStatus" AS ENUM ('MENUNGGU_VERIFIKASI', 'TERVERIFIKASI', 'PERLU_PERBAIKAN');

ALTER TABLE "sessions"
    ADD COLUMN "schedule_request_id" UUID,
    ADD COLUMN "modality" "SessionModality" NOT NULL DEFAULT 'OFFLINE',
    ADD COLUMN "topic" TEXT NOT NULL DEFAULT '',
    ADD COLUMN "discussion_summary" TEXT NOT NULL DEFAULT '',
    ADD COLUMN "supervisor_guidance" TEXT NOT NULL DEFAULT '',
    ADD COLUMN "follow_up" TEXT NOT NULL DEFAULT '',
    ADD COLUMN "verification_status" "SessionVerificationStatus" NOT NULL DEFAULT 'MENUNGGU_VERIFIKASI',
    ADD COLUMN "submitted_by_id" UUID,
    ADD COLUMN "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "sessions"
    ALTER COLUMN "modality" DROP DEFAULT,
    ALTER COLUMN "topic" DROP DEFAULT,
    ALTER COLUMN "discussion_summary" DROP DEFAULT,
    ALTER COLUMN "supervisor_guidance" DROP DEFAULT,
    ALTER COLUMN "follow_up" DROP DEFAULT,
    ALTER COLUMN "updatedAt" DROP DEFAULT;

CREATE UNIQUE INDEX "sessions_schedule_request_id_key" ON "sessions"("schedule_request_id");
CREATE INDEX "sessions_supervisionId_verification_status_scheduledAt_idx"
    ON "sessions"("supervisionId", "verification_status", "scheduledAt");

ALTER TABLE "sessions"
    ADD CONSTRAINT "sessions_schedule_request_id_fkey"
        FOREIGN KEY ("schedule_request_id") REFERENCES "schedule_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT "sessions_submitted_by_id_fkey"
        FOREIGN KEY ("submitted_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
