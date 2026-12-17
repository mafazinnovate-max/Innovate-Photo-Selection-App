CREATE TABLE "Album" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "sheetWidthIn" INTEGER NOT NULL DEFAULT 36,
    "sheetHeightIn" INTEGER NOT NULL DEFAULT 12,
    "coverImageId" TEXT,
    "draftVersion" INTEGER NOT NULL DEFAULT 1,
    "publishedSnapshot" JSONB,
    "publishedAt" TIMESTAMP(3),
    "shareToken" TEXT,
    "linkExpiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Album_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AlbumPage" (
    "id" TEXT NOT NULL,
    "albumId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "layoutType" TEXT NOT NULL DEFAULT 'spread',
    "slots" JSONB NOT NULL,

    CONSTRAINT "AlbumPage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Album_shareToken_key"
ON "Album"("shareToken");

CREATE INDEX "Album_eventId_sortOrder_idx"
ON "Album"("eventId", "sortOrder");

CREATE UNIQUE INDEX "AlbumPage_albumId_position_key"
ON "AlbumPage"("albumId", "position");

ALTER TABLE "Album"
ADD CONSTRAINT "Album_eventId_fkey"
FOREIGN KEY ("eventId") REFERENCES "Event"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AlbumPage"
ADD CONSTRAINT "AlbumPage_albumId_fkey"
FOREIGN KEY ("albumId") REFERENCES "Album"("id")
ON DELETE CASCADE ON UPDATE CASCADE;