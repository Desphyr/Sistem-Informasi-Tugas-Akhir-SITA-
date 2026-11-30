-- CreateEnum
CREATE TYPE "ThesisTitleStatus" AS ENUM ('PROVISIONAL', 'REVISED', 'APPROVED');

-- AlterTable
ALTER TABLE "supervisions" ADD COLUMN "thesis_title" TEXT,
ADD COLUMN "thesis_title_status" "ThesisTitleStatus" NOT NULL DEFAULT 'PROVISIONAL';
