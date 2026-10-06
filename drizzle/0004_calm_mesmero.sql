CREATE TABLE `shopee_product_imports` (
	`connection_id` text PRIMARY KEY NOT NULL,
	`next_offset` integer DEFAULT 0 NOT NULL,
	`has_next` integer DEFAULT false NOT NULL,
	`total_reported` integer,
	`imported_in_run` integer DEFAULT 0 NOT NULL,
	`synced_at` text,
	`lock_until` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`connection_id`) REFERENCES `shopee_connections`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `shopee_products` (
	`connection_id` text NOT NULL,
	`item_id` integer NOT NULL,
	`name` text NOT NULL,
	`sku` text,
	`status` text,
	`currency` text,
	`price_min` real,
	`price_max` real,
	`total_stock` integer,
	`has_models` integer NOT NULL,
	`synced_at` text NOT NULL,
	PRIMARY KEY(`connection_id`, `item_id`),
	FOREIGN KEY (`connection_id`) REFERENCES `shopee_connections`(`id`) ON UPDATE no action ON DELETE no action
);
