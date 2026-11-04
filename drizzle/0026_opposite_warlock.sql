ALTER TABLE `announcements` ADD `isActive` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `announcements` ADD `scheduledAt` timestamp;