-- CreateEnum
CREATE TYPE "PayslipStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateTable
CREATE TABLE "Payslip" (
    "id" TEXT NOT NULL,
    "studioId" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "month" DATE NOT NULL,
    "versionNo" INTEGER NOT NULL DEFAULT 1,
    "status" "PayslipStatus" NOT NULL DEFAULT 'DRAFT',
    "content" JSONB NOT NULL,
    "netPayable" DECIMAL(12,2) NOT NULL,
    "snapshot" JSONB,
    "publishedAt" TIMESTAMP(3),
    "publishedByAdminId" TEXT,
    "createdByAdminId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payslip_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Payslip_studioId_month_idx" ON "Payslip"("studioId", "month");

-- CreateIndex
CREATE INDEX "Payslip_staffId_status_month_idx" ON "Payslip"("staffId", "status", "month");

-- CreateIndex
CREATE UNIQUE INDEX "Payslip_staffId_month_versionNo_key" ON "Payslip"("staffId", "month", "versionNo");

-- AddForeignKey
ALTER TABLE "Payslip" ADD CONSTRAINT "Payslip_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payslip" ADD CONSTRAINT "Payslip_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Allow only one draft payslip per employee per month
CREATE UNIQUE INDEX "Payslip_one_draft_per_staff_month"
ON "Payslip" ("staffId", "month")
WHERE "status" = 'DRAFT';
