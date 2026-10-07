CREATE TABLE `shopee_order_imports` (
	`connection_id` text PRIMARY KEY NOT NULL,
	`time_from` integer DEFAULT 0 NOT NULL,
	`time_to` integer DEFAULT 0 NOT NULL,
	`cursor` text DEFAULT '' NOT NULL,
	`has_next` integer DEFAULT false NOT NULL,
	`imported_in_run` integer DEFAULT 0 NOT NULL,
	`synced_at` text,
	`lock_until` integer DEFAULT 0 NOT NULL,
	`lease_id` text,
	FOREIGN KEY (`connection_id`) REFERENCES `shopee_connections`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `shopee_order_items` (
	`connection_id` text NOT NULL,
	`order_sn` text NOT NULL,
	`line` integer NOT NULL,
	`item_id` integer NOT NULL,
	`model_id` integer NOT NULL,
	`name` text NOT NULL,
	`sku` text,
	`model_name` text,
	`quantity` integer NOT NULL,
	`unit_price` real,
	PRIMARY KEY(`connection_id`, `order_sn`, `line`),
	FOREIGN KEY (`connection_id`,`order_sn`) REFERENCES `shopee_orders`(`connection_id`,`order_sn`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `shopee_orders` (
	`connection_id` text NOT NULL,
	`order_sn` text NOT NULL,
	`status` text NOT NULL,
	`currency` text,
	`total_amount` real,
	`create_time` integer NOT NULL,
	`update_time` integer NOT NULL,
	`synced_at` text NOT NULL,
	PRIMARY KEY(`connection_id`, `order_sn`),
	FOREIGN KEY (`connection_id`) REFERENCES `shopee_connections`(`id`) ON UPDATE no action ON DELETE no action
);
