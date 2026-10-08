CREATE TABLE `shopee_push_events` (
	`id` text PRIMARY KEY NOT NULL,
	`connection_id` text NOT NULL,
	`order_sn` text NOT NULL,
	`status` text NOT NULL,
	`event_time` integer NOT NULL,
	`received_at` text NOT NULL,
	`result` text DEFAULT 'received' NOT NULL,
	FOREIGN KEY (`connection_id`) REFERENCES `shopee_connections`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_shopee_push_connection_time` ON `shopee_push_events` (`connection_id`,`event_time`);