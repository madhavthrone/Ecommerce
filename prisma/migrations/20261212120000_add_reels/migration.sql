CREATE TABLE "Reel" (
    "id" TEXT NOT NULL,
    "shortcode" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "title" VARCHAR(80),
    "caption" VARCHAR(160),
    "coverImage" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Reel_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Reel_shortcode_key" ON "Reel"("shortcode");
CREATE INDEX "Reel_isActive_sortOrder_idx" ON "Reel"("isActive", "sortOrder");
