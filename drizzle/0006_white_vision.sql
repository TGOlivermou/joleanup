CREATE TABLE `shopee_product_drafts` (
	`connection_id` text NOT NULL,
	`item_id` integer NOT NULL,
	`model_id` integer DEFAULT 0 NOT NULL,
	`name` text,
	`sku` text,
	`price` real,
	`stock` integer,
	`source_synced_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`connection_id`, `item_id`, `model_id`),
	FOREIGN KEY (`connection_id`,`item_id`) REFERENCES `shopee_products`(`connection_id`,`item_id`) ON UPDATE no action ON DELETE no action
);
