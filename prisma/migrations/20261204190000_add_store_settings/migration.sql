CREATE TABLE "StoreSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StoreSetting_pkey" PRIMARY KEY ("key")
);

INSERT INTO "StoreSetting" ("key", "value", "updatedAt")
VALUES ('codEnabled', 'false'::jsonb, CURRENT_TIMESTAMP);
