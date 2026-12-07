-- AlterTable
ALTER TABLE "sessions" ADD COLUMN "logbook_notes" TEXT,
ADD COLUMN "is_verified" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "supervision_parameters" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL DEFAULT 'DEFAULT',
    "min_verified_sessions" INTEGER NOT NULL DEFAULT 8,
    "require_logbook_notes" BOOLEAN NOT NULL DEFAULT true,
    "updated_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supervision_parameters_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "supervision_parameters_key_key" ON "supervision_parameters"("key");
