CREATE TYPE "TargetDateStatus" AS ENUM ('OPEN', 'COMPLETED');

ALTER TABLE "target_dates"
    ADD COLUMN "status" "TargetDateStatus" NOT NULL DEFAULT 'OPEN',
    ADD COLUMN "completedAt" TIMESTAMP(3);

ALTER TABLE "target_dates"
    ADD CONSTRAINT "target_dates_completion_state_check" CHECK (
        ("status" = 'OPEN' AND "completedAt" IS NULL) OR
        ("status" = 'COMPLETED' AND "completedAt" IS NOT NULL)
    );
