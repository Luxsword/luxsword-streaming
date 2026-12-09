CREATE TABLE `twitchLiveAnnouncements` (
	`id` int AUTO_INCREMENT NOT NULL,
	`streamId` varchar(80) NOT NULL,
	`announcementId` int,
	`startedAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `twitchLiveAnnouncements_id` PRIMARY KEY(`id`),
	CONSTRAINT `twitchLiveAnnouncements_streamId_unique` UNIQUE(`streamId`)
);
