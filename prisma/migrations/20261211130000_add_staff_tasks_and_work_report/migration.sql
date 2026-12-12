-- AlterTable
ALTER TABLE "AttendanceRecord" ADD COLUMN     "workReport" TEXT;

-- CreateTable
CREATE TABLE "StaffTask" (
    "id" TEXT NOT NULL,
    "studioId" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "assignedByAdminId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "taskDate" DATE NOT NULL,
    "staffCompleted" BOOLEAN NOT NULL DEFAULT false,
    "staffCompletedAt" TIMESTAMP(3),
    "adminVerified" BOOLEAN NOT NULL DEFAULT false,
    "adminVerifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StaffTask_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StaffTask_studioId_taskDate_idx" ON "StaffTask"("studioId", "taskDate");

-- CreateIndex
CREATE INDEX "StaffTask_staffId_taskDate_idx" ON "StaffTask"("staffId", "taskDate");

-- AddForeignKey
ALTER TABLE "StaffTask" ADD CONSTRAINT "StaffTask_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffTask" ADD CONSTRAINT "StaffTask_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffTask" ADD CONSTRAINT "StaffTask_assignedByAdminId_fkey" FOREIGN KEY ("assignedByAdminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;
