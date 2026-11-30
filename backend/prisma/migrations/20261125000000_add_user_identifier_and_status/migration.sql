-- AlterTable
ALTER TABLE "users" ADD COLUMN "identifier_number" TEXT,
ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true;

-- CreateIndex
CREATE UNIQUE INDEX "users_identifier_number_key" ON "users"("identifier_number");
