CREATE TABLE `replays` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(180) NOT NULL,
	`title` varchar(180) NOT NULL,
	`description` text,
	`thumbnailUrl` varchar(2048),
	`thumbnailKey` varchar(512),
	`videoUrl` varchar(2048) NOT NULL,
	`videoKey` varchar(512),
	`status` enum('draft','published') NOT NULL DEFAULT 'draft',
	`publishedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `replays_id` PRIMARY KEY(`id`),
	CONSTRAINT `replays_slug_unique` UNIQUE(`slug`)
);
