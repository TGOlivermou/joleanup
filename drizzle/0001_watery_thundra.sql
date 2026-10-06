CREATE TABLE `shopee_connections` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_id` text NOT NULL,
	`environment` text NOT NULL,
	`partner_id` integer NOT NULL,
	`shop_id` integer NOT NULL,
	`tokens_ciphertext` text NOT NULL,
	`access_expires_at` integer NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_shopee_actor_environment_shop` ON `shopee_connections` (`actor_id`,`environment`,`shop_id`);--> statement-breakpoint
CREATE TABLE `shopee_oauth_attempts` (
	`state_hash` text PRIMARY KEY NOT NULL,
	`actor_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	`consumed_at` integer
);
