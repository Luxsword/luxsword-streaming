CREATE TABLE `twitchChannelAuth` (
	`id` int NOT NULL,
	`broadcasterUserId` varchar(64) NOT NULL,
	`broadcasterLogin` varchar(120) NOT NULL,
	`accessToken` text NOT NULL,
	`refreshToken` text NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `twitchChannelAuth_id` PRIMARY KEY(`id`)
);
