CREATE TABLE `cloud_usage` (
	`id` integer PRIMARY KEY NOT NULL,
	`bytes` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `cloud_usage` (`id`, `bytes`) VALUES (1, 0);
--> statement-breakpoint
CREATE TRIGGER `cloud_deck_usage_insert` AFTER INSERT ON `cloud_deck` BEGIN
  UPDATE `cloud_usage` SET `bytes` = `bytes` + new.size WHERE `id` = 1;
END;
--> statement-breakpoint
CREATE TRIGGER `cloud_deck_usage_update` AFTER UPDATE ON `cloud_deck` BEGIN
  UPDATE `cloud_usage` SET `bytes` = `bytes` + new.size - old.size WHERE `id` = 1;
END;
--> statement-breakpoint
CREATE TRIGGER `cloud_deck_usage_delete` AFTER DELETE ON `cloud_deck` BEGIN
  UPDATE `cloud_usage` SET `bytes` = `bytes` - old.size WHERE `id` = 1;
END;
--> statement-breakpoint
CREATE TRIGGER `cloud_asset_usage_insert` AFTER INSERT ON `cloud_asset` BEGIN
  UPDATE `cloud_usage` SET `bytes` = `bytes` + new.size WHERE `id` = 1;
END;
--> statement-breakpoint
CREATE TRIGGER `cloud_asset_usage_update` AFTER UPDATE ON `cloud_asset` BEGIN
  UPDATE `cloud_usage` SET `bytes` = `bytes` + new.size - old.size WHERE `id` = 1;
END;
--> statement-breakpoint
CREATE TRIGGER `cloud_asset_usage_delete` AFTER DELETE ON `cloud_asset` BEGIN
  UPDATE `cloud_usage` SET `bytes` = `bytes` - old.size WHERE `id` = 1;
END;
