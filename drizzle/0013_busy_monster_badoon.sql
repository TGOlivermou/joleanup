CREATE TABLE `shopee_notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`connection_id` text NOT NULL,
	`code` integer NOT NULL,
	`entity_type` text NOT NULL,
	`reference` text,
	`package_number` text,
	`item_id` integer,
	`model_id` integer,
	`status` text,
	`event_time` integer NOT NULL,
	`received_at` text NOT NULL,
	`reviewed_at` text,
	FOREIGN KEY (`connection_id`) REFERENCES `shopee_connections`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_shopee_notifications_connection_time` ON `shopee_notifications` (`connection_id`,`event_time`);