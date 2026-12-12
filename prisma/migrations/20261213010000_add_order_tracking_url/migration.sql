ALTER TABLE "Order"
ADD COLUMN "trackingUrl" TEXT,
ADD CONSTRAINT "Order_trackingUrl_length_check"
  CHECK ("trackingUrl" IS NULL OR char_length("trackingUrl") <= 2048);
