CREATE TABLE `collectionSettings` (
	`id` int NOT NULL,
	`cardsJson` text NOT NULL,
	`dropsJson` text NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `collectionSettings_id` PRIMARY KEY(`id`)
);
