-- Existing orders keep their original payment terms.
ALTER TABLE `order` ADD COLUMN `codAdvancePaise` INTEGER NOT NULL DEFAULT 0;
