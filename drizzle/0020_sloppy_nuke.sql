ALTER TABLE `announcements` ADD `videoUrls` text;--> statement-breakpoint
ALTER TABLE `replays` ADD `views` int DEFAULT 0 NOT NULL;