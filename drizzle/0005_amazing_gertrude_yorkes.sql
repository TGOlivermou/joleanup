CREATE TABLE `shopee_model_syncs` (
	`connection_id` text NOT NULL,
	`item_id` integer NOT NULL,
	`synced_at` text,
	`lock_until` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`connection_id`, `item_id`),
	FOREIGN KEY (`connection_id`,`item_id`) REFERENCES `shopee_products`(`connection_id`,`item_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `shopee_models` (
	`connection_id` text NOT NULL,
	`item_id` integer NOT NULL,
	`model_id` integer NOT NULL,
	`label` text NOT NULL,
	`sku` text,
	`status` text,
	`currency` text,
	`price_min` real,
	`price_max` real,
	`available_stock` integer,
	`synced_at` text NOT NULL,
	PRIMARY KEY(`connection_id`, `item_id`, `model_id`),
	FOREIGN KEY (`connection_id`,`item_id`) REFERENCES `shopee_products`(`connection_id`,`item_id`) ON UPDATE no action ON DELETE no action
);
