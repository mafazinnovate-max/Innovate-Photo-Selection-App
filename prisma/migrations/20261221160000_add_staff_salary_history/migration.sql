CREATE TABLE "StaffSalaryHistory" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "effectiveFromMonth" DATE NOT NULL,
    "salary" DECIMAL(12,2),
    "salaryType" "SalaryType" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StaffSalaryHistory_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StaffSalaryHistory_staffId_effectiveFromMonth_key"
ON "StaffSalaryHistory"("staffId", "effectiveFromMonth");

CREATE INDEX "StaffSalaryHistory_staffId_effectiveFromMonth_idx"
ON "StaffSalaryHistory"("staffId", "effectiveFromMonth");

ALTER TABLE "StaffSalaryHistory"
ADD CONSTRAINT "StaffSalaryHistory_staffId_fkey"
FOREIGN KEY ("staffId") REFERENCES "Staff"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
