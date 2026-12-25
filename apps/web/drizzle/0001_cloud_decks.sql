CREATE TABLE `cloud_asset` (
	`user_id` text NOT NULL,
	`asset_id` text NOT NULL,
	`mime` text NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`size` integer NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `asset_id`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `cloud_asset_created_idx` ON `cloud_asset` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `cloud_deck` (
	`user_id` text NOT NULL,
	`deck_id` text NOT NULL,
	`title` text NOT NULL,
	`revision` integer NOT NULL,
	`schema_version` integer NOT NULL,
	`object_key` text NOT NULL,
	`size` integer NOT NULL,
	`asset_ids` text NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `deck_id`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
