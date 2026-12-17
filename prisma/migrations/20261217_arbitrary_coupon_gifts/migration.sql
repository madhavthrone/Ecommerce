-- Store a descriptive gift name directly so coupons are not tied to catalogue inventory.
ALTER TABLE `coupon`
    ADD COLUMN `freeGiftName` VARCHAR(255) NULL;

UPDATE `coupon` AS c
LEFT JOIN `product` AS p ON p.`id` = c.`giftProductId`
SET c.`freeGiftName` = p.`name`
WHERE c.`giftProductId` IS NOT NULL;

ALTER TABLE `coupon`
    DROP FOREIGN KEY `coupon_giftProductId_fkey`,
    DROP INDEX `coupon_giftProductId_idx`,
    DROP COLUMN `giftProductId`;
