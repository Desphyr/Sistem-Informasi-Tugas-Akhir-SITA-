-- CreateEnum
CREATE TYPE "ScheduleRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'RESCHEDULE_PROPOSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('SCHEDULE_REQUESTED', 'SCHEDULE_APPROVED', 'SCHEDULE_REJECTED', 'SCHEDULE_RESCHEDULE_PROPOSED', 'SCHEDULE_RESCHEDULE_DECLINED', 'TARGET_DEADLINE');

-- CreateTable
CREATE TABLE "schedule_requests" (
    "id" UUID NOT NULL,
    "supervisionId" UUID NOT NULL,
    "availabilitySlotId" UUID,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "topic" TEXT NOT NULL,
    "status" "ScheduleRequestStatus" NOT NULL DEFAULT 'PENDING',
    "responseNote" TEXT,
    "proposedStartsAt" TIMESTAMP(3),
    "proposedEndsAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "schedule_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "schedule_requests_time_check" CHECK ("startsAt" < "endsAt"),
    CONSTRAINT "schedule_requests_proposed_time_check" CHECK (
        ("proposedStartsAt" IS NULL AND "proposedEndsAt" IS NULL) OR
        ("proposedStartsAt" IS NOT NULL AND "proposedEndsAt" IS NOT NULL AND "proposedStartsAt" < "proposedEndsAt")
    )
);

-- CreateTable
CREATE TABLE "target_dates" (
    "id" UUID NOT NULL,
    "supervisionId" UUID NOT NULL,
    "createdById" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "targetAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "target_dates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "targetDateId" UUID,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "relatedId" UUID,
    "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "schedule_requests_supervisionId_status_startsAt_idx" ON "schedule_requests"("supervisionId", "status", "startsAt");
CREATE INDEX "schedule_requests_availabilitySlotId_idx" ON "schedule_requests"("availabilitySlotId");
CREATE UNIQUE INDEX "schedule_requests_active_slot_key" ON "schedule_requests"("availabilitySlotId")
    WHERE "availabilitySlotId" IS NOT NULL AND "status" IN ('PENDING', 'APPROVED', 'RESCHEDULE_PROPOSED');
CREATE INDEX "target_dates_supervisionId_targetAt_idx" ON "target_dates"("supervisionId", "targetAt");
CREATE INDEX "notifications_userId_availableAt_readAt_idx" ON "notifications"("userId", "availableAt", "readAt");
CREATE INDEX "notifications_relatedId_idx" ON "notifications"("relatedId");

-- Add time integrity constraints to existing availability slots.
ALTER TABLE "availability_slots"
    ADD CONSTRAINT "availability_slots_time_check" CHECK ("startsAt" < "endsAt");

-- AddForeignKey
ALTER TABLE "schedule_requests" ADD CONSTRAINT "schedule_requests_supervisionId_fkey" FOREIGN KEY ("supervisionId") REFERENCES "supervisions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "schedule_requests" ADD CONSTRAINT "schedule_requests_availabilitySlotId_fkey" FOREIGN KEY ("availabilitySlotId") REFERENCES "availability_slots"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "target_dates" ADD CONSTRAINT "target_dates_supervisionId_fkey" FOREIGN KEY ("supervisionId") REFERENCES "supervisions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "target_dates" ADD CONSTRAINT "target_dates_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_targetDateId_fkey" FOREIGN KEY ("targetDateId") REFERENCES "target_dates"("id") ON DELETE CASCADE ON UPDATE CASCADE;
