ALTER TABLE "Order" ADD COLUMN "fulfilledAt" TIMESTAMP(3);

UPDATE "Order"
SET "fulfilledAt" = "updatedAt"
WHERE "status" = 'fulfilled';
