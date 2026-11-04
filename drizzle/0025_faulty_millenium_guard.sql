CREATE TABLE `replayViewEvents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`replayId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `replayViewEvents_id` PRIMARY KEY(`id`)
);
