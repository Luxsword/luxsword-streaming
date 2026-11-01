CREATE TABLE `adminPasskeys` (
	`id` int AUTO_INCREMENT NOT NULL,
	`credentialId` varchar(512) NOT NULL,
	`publicKey` text NOT NULL,
	`counter` int NOT NULL DEFAULT 0,
	`transports` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `adminPasskeys_id` PRIMARY KEY(`id`),
	CONSTRAINT `adminPasskeys_credentialId_unique` UNIQUE(`credentialId`)
);
