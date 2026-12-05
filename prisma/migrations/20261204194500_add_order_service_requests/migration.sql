CREATE TABLE "OrderServiceRequest" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "reason" TEXT NOT NULL,
    "message" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "OrderServiceRequest_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "OrderServiceRequest_kind_check" CHECK ("kind" IN ('cancellation', 'return')),
    CONSTRAINT "OrderServiceRequest_status_check" CHECK ("status" IN ('pending', 'approved', 'rejected')),
    CONSTRAINT "OrderServiceRequest_reason_check" CHECK (char_length("reason") BETWEEN 2 AND 120),
    CONSTRAINT "OrderServiceRequest_message_check" CHECK (char_length("message") <= 1000),
    CONSTRAINT "OrderServiceRequest_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "OrderServiceRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "OrderServiceRequest_orderId_kind_status_idx" ON "OrderServiceRequest"("orderId", "kind", "status");
CREATE INDEX "OrderServiceRequest_status_createdAt_idx" ON "OrderServiceRequest"("status", "createdAt");
CREATE INDEX "OrderServiceRequest_userId_createdAt_idx" ON "OrderServiceRequest"("userId", "createdAt");
