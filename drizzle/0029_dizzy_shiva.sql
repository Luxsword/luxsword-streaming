CREATE TABLE `replayLibraryEntries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`twitchUserId` varchar(64) NOT NULL,
	`replayId` int NOT NULL,
	`favorite` int NOT NULL DEFAULT 0,
	`watchLater` int NOT NULL DEFAULT 0,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `replayLibraryEntries_id` PRIMARY KEY(`id`),
	CONSTRAINT `replayLibrary_user_replay_unique` UNIQUE(`twitchUserId`,`replayId`)
);
