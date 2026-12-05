UPDATE "Product"
SET "sku" = 'LEGACY-' || "id"
WHERE "sku" IS NULL OR btrim("sku") = '';

ALTER TABLE "Product"
ALTER COLUMN "sku" SET NOT NULL;
