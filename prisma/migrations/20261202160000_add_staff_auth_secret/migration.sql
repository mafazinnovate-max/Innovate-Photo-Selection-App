ALTER TABLE "AuthSecret"
ADD COLUMN "staffId" TEXT;

CREATE UNIQUE INDEX "AuthSecret_staffId_key"
ON "AuthSecret"("staffId");

ALTER TABLE "AuthSecret"
ADD CONSTRAINT "AuthSecret_staffId_fkey"
FOREIGN KEY ("staffId")
REFERENCES "Staff"("id")
ON DELETE CASCADE
ON UPDATE CASCADE;
