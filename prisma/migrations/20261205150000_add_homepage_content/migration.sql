CREATE TABLE "HomeCarouselSlide" (
    "id" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "altText" TEXT NOT NULL DEFAULT '',
    "position" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "HomeCarouselSlide_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "HomeCarouselSlide_isActive_position_idx"
ON "HomeCarouselSlide"("isActive", "position");
