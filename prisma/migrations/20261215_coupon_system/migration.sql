CREATE TABLE `coupon` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(40) NOT NULL,
    `discountPercent` INTEGER NOT NULL,
    `minimumSubtotalPaise` INTEGER NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `coupon_code_key`(`code`),
    INDEX `coupon_isActive_minimumSubtotalPaise_idx`(`isActive`, `minimumSubtotalPaise`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `order`
    ADD COLUMN `discountPaise` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `couponCode` VARCHAR(40) NULL,
    ADD COLUMN `couponPercent` INTEGER NULL;
