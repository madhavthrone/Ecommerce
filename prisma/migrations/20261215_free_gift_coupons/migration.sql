ALTER TABLE `coupon`
    ADD COLUMN `benefitType` VARCHAR(20) NOT NULL DEFAULT 'discount',
    ADD COLUMN `giftProductId` VARCHAR(191) NULL,
    MODIFY COLUMN `discountPercent` INTEGER NOT NULL DEFAULT 0,
    ADD INDEX `coupon_giftProductId_idx`(`giftProductId`);

ALTER TABLE `coupon`
    ADD CONSTRAINT `coupon_giftProductId_fkey`
    FOREIGN KEY (`giftProductId`) REFERENCES `product`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE;
