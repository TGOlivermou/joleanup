CREATE TABLE `shopee_token_refreshes` (
	`connection_id` text PRIMARY KEY NOT NULL,
	`lock_until` integer DEFAULT 0 NOT NULL,
	`lease_id` text,
	`last_refreshed_at` text,
	FOREIGN KEY (`connection_id`) REFERENCES `shopee_connections`(`id`) ON UPDATE no action ON DELETE no action
);
