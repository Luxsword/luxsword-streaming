ALTER TABLE `twitchUserCollections` ADD `dailyPackDate` varchar(10) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `twitchUserCollections` ADD `dailyPackCount` int DEFAULT 0 NOT NULL;