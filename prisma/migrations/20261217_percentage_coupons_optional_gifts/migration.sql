-- Legacy gift-only coupons become combined percentage-discount and gift offers.
-- Use the existing coupon form's 5% default for records that had no discount.
UPDATE `coupon`
SET `discountPercent` = 5
WHERE `benefitType` = 'free_gift'
  AND `discountPercent` = 0;

ALTER TABLE `coupon`
    DROP COLUMN `benefitType`,
    ALTER COLUMN `discountPercent` SET DEFAULT 5;
