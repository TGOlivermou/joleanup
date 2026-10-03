CREATE TABLE `hub_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`source` text NOT NULL,
	`external_id` text NOT NULL,
	`status` text NOT NULL,
	`customer_json` text DEFAULT '{}' NOT NULL,
	`items_json` text DEFAULT '[]' NOT NULL,
	`shipping_json` text DEFAULT '{}' NOT NULL,
	`fiscal_status` text DEFAULT 'pending' NOT NULL,
	`label_status` text DEFAULT 'pending' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_hub_orders_source_external` ON `hub_orders` (`source`,`external_id`);--> statement-breakpoint
CREATE INDEX `idx_hub_orders_status` ON `hub_orders` (`status`);--> statement-breakpoint
CREATE TABLE `hub_products` (
	`id` text PRIMARY KEY NOT NULL,
	`source` text NOT NULL,
	`source_product_id` text NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`image` text,
	`price` real DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`source_updated_at` text,
	`synced_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_hub_products_source_id` ON `hub_products` (`source`,`source_product_id`);--> statement-breakpoint
CREATE INDEX `idx_hub_products_source_status` ON `hub_products` (`source`,`status`);--> statement-breakpoint
CREATE TABLE `hub_sync_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`source` text NOT NULL,
	`status` text NOT NULL,
	`products_received` integer DEFAULT 0 NOT NULL,
	`variants_received` integer DEFAULT 0 NOT NULL,
	`message` text,
	`started_at` text NOT NULL,
	`completed_at` text,
	`actor_id` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_hub_sync_runs_source_started` ON `hub_sync_runs` (`source`,`started_at`);--> statement-breakpoint
CREATE TABLE `hub_variants` (
	`id` text PRIMARY KEY NOT NULL,
	`product_id` text NOT NULL,
	`sku` text NOT NULL,
	`color` text NOT NULL,
	`size` text NOT NULL,
	`stock` integer DEFAULT 0 NOT NULL,
	`synced_at` text NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `hub_products`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_hub_variants_sku` ON `hub_variants` (`sku`);--> statement-breakpoint
CREATE INDEX `idx_hub_variants_product` ON `hub_variants` (`product_id`);