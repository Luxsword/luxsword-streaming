ALTER TABLE `announcements` ADD `isFeatured` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `playlists` ADD `isPinned` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `replays` ADD `isPinned` int DEFAULT 0 NOT NULL;