-- CreateEnum
CREATE TYPE "StudioReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "StudioReview" (
    "id" TEXT NOT NULL,
    "studioId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "review" TEXT NOT NULL,
    "status" "StudioReviewStatus" NOT NULL DEFAULT 'PENDING',
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "approvedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "adminNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudioReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StudioReview_studioId_key" ON "StudioReview"("studioId");

-- CreateIndex
CREATE INDEX "StudioReview_status_createdAt_idx" ON "StudioReview"("status", "createdAt");

-- CreateIndex
CREATE INDEX "StudioReview_status_isFeatured_displayOrder_idx" ON "StudioReview"("status", "isFeatured", "displayOrder");

-- AddForeignKey
ALTER TABLE "StudioReview" ADD CONSTRAINT "StudioReview_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudioReview" ADD CONSTRAINT "StudioReview_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "SuperAdmin"("id") ON DELETE SET NULL ON UPDATE CASCADE;
