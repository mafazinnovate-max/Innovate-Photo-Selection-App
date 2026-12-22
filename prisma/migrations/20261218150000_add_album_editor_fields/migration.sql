-- Additive and nullable/defaulted: safe on a table that already has rows
ALTER TABLE "Album"
ADD COLUMN IF NOT EXISTS "spreadOrder" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN IF NOT EXISTS "musicKey" TEXT,
ADD COLUMN IF NOT EXISTS "musicName" TEXT;
