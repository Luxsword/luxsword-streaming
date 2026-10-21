CREATE TABLE `twitchUserCollections` (
	`id` int AUTO_INCREMENT NOT NULL,
	`twitchUserId` varchar(64) NOT NULL,
	`twitchLogin` varchar(120) NOT NULL,
	`inventoryJson` text NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `twitchUserCollections_id` PRIMARY KEY(`id`),
	CONSTRAINT `twitchUserCollections_twitchUserId_unique` UNIQUE(`twitchUserId`)
);
