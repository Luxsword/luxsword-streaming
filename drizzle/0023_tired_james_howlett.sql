CREATE TABLE `adminLoginEvents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`method` varchar(32) NOT NULL,
	`label` varchar(120),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `adminLoginEvents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `adminSecurityState` (
	`id` int NOT NULL,
	`sessionsRevokedAt` timestamp,
	CONSTRAINT `adminSecurityState_id` PRIMARY KEY(`id`)
);
