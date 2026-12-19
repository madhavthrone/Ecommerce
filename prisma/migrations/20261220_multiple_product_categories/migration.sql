CREATE TABLE `productcategory` (
    `productId` VARCHAR(191) NOT NULL,
    `categoryId` VARCHAR(191) NOT NULL,

    PRIMARY KEY (`productId`, `categoryId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE INDEX `productcategory_categoryId_idx` ON `productcategory`(`categoryId`);

ALTER TABLE `productcategory`
    ADD CONSTRAINT `productcategory_productId_fkey`
    FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT `productcategory_categoryId_fkey`
    FOREIGN KEY (`categoryId`) REFERENCES `category`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO `productcategory` (`productId`, `categoryId`)
SELECT `id`, `categoryId`
FROM `product`
WHERE `categoryId` IS NOT NULL;
