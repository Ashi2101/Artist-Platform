-- DropForeignKey
ALTER TABLE `achievement` DROP FOREIGN KEY `Achievement_profileId_fkey`;

-- DropForeignKey
ALTER TABLE `award` DROP FOREIGN KEY `Award_profileId_fkey`;

-- DropForeignKey
ALTER TABLE `expertiseprofile` DROP FOREIGN KEY `ExpertiseProfile_profileId_fkey`;

-- DropForeignKey
ALTER TABLE `media` DROP FOREIGN KEY `Media_profileId_fkey`;

-- DropForeignKey
ALTER TABLE `profileaccess` DROP FOREIGN KEY `ProfileAccess_targetProfileId_fkey`;

-- DropForeignKey
ALTER TABLE `profileconnection` DROP FOREIGN KEY `ProfileConnection_profileId_fkey`;

-- DropForeignKey
ALTER TABLE `project` DROP FOREIGN KEY `Project_profileId_fkey`;

-- DropForeignKey
ALTER TABLE `protectedcontact` DROP FOREIGN KEY `ProtectedContact_profileId_fkey`;

-- DropForeignKey
ALTER TABLE `serviceprofile` DROP FOREIGN KEY `ServiceProfile_profileId_fkey`;

-- DropIndex
DROP INDEX `ProfileAccess_targetProfileId_fkey` ON `profileaccess`;

-- AddForeignKey
ALTER TABLE `ServiceProfile` ADD CONSTRAINT `ServiceProfile_profileId_fkey` FOREIGN KEY (`profileId`) REFERENCES `Profile`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ExpertiseProfile` ADD CONSTRAINT `ExpertiseProfile_profileId_fkey` FOREIGN KEY (`profileId`) REFERENCES `Profile`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProfileConnection` ADD CONSTRAINT `ProfileConnection_profileId_fkey` FOREIGN KEY (`profileId`) REFERENCES `Profile`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Award` ADD CONSTRAINT `Award_profileId_fkey` FOREIGN KEY (`profileId`) REFERENCES `Profile`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Achievement` ADD CONSTRAINT `Achievement_profileId_fkey` FOREIGN KEY (`profileId`) REFERENCES `Profile`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Project` ADD CONSTRAINT `Project_profileId_fkey` FOREIGN KEY (`profileId`) REFERENCES `Profile`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Media` ADD CONSTRAINT `Media_profileId_fkey` FOREIGN KEY (`profileId`) REFERENCES `Profile`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProtectedContact` ADD CONSTRAINT `ProtectedContact_profileId_fkey` FOREIGN KEY (`profileId`) REFERENCES `Profile`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProfileAccess` ADD CONSTRAINT `ProfileAccess_targetProfileId_fkey` FOREIGN KEY (`targetProfileId`) REFERENCES `Profile`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
