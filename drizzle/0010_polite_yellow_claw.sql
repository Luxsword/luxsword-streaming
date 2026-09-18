CREATE TABLE `communityBannedIps` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ipHash` varchar(64) NOT NULL,
	`reason` varchar(500),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `communityBannedIps_id` PRIMARY KEY(`id`),
	CONSTRAINT `communityBannedIps_ipHash_unique` UNIQUE(`ipHash`)
);
--> statement-breakpoint
CREATE TABLE `communityReactions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`postId` int NOT NULL,
	`emoji` varchar(16) NOT NULL,
	`ipHash` varchar(64) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `communityReactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `communityPosts` ADD `ipHash` varchar(64) DEFAULT '' NOT NULL;