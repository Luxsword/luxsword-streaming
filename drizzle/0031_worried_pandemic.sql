CREATE TABLE `announcementHistory` (
	`id` int AUTO_INCREMENT NOT NULL,
	`adminOpenId` varchar(64) NOT NULL,
	`title` varchar(180) NOT NULL,
	`content` text NOT NULL,
	`imagesJson` text,
	`videosJson` text,
	`status` enum('draft','published') NOT NULL,
	`isPinned` int NOT NULL DEFAULT 0,
	`isFeatured` int NOT NULL DEFAULT 0,
	`isActive` int NOT NULL DEFAULT 1,
	`scheduledAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `announcementHistory_id` PRIMARY KEY(`id`)
);
