ALTER TYPE "NotificationType" ADD VALUE 'SESSION_FEEDBACK';

ALTER TABLE "sessions"
    ADD COLUMN "supervisor_feedback" TEXT,
    ADD COLUMN "verified_by_id" UUID,
    ADD COLUMN "verified_at" TIMESTAMP(3);

ALTER TABLE "sessions"
    ADD CONSTRAINT "sessions_verified_by_id_fkey"
        FOREIGN KEY ("verified_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
