ALTER TABLE `order`
    ADD COLUMN `isDeleted` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `deletedAt` DATETIME(3) NULL;

CREATE INDEX `order_isDeleted_createdAt_idx`
    ON `order`(`isDeleted`, `createdAt`);
