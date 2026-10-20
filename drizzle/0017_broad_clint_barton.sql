CREATE TABLE `twitchUserConnections` (
	`id` int AUTO_INCREMENT NOT NULL,
	`twitchUserId` varchar(64) NOT NULL,
	`twitchLogin` varchar(120) NOT NULL,
	`accessToken` text NOT NULL,
	`refreshToken` text NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `twitchUserConnections_id` PRIMARY KEY(`id`),
	CONSTRAINT `twitchUserConnections_twitchUserId_unique` UNIQUE(`twitchUserId`)
);
