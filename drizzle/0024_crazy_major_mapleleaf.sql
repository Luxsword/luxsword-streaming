CREATE TABLE `packOpeningEvents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`twitchUserId` varchar(64) NOT NULL,
	`twitchLogin` varchar(120) NOT NULL,
	`localDate` varchar(10) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `packOpeningEvents_id` PRIMARY KEY(`id`)
);
