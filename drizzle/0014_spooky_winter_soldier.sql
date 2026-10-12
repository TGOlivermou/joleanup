CREATE TABLE `fiscal_company_profiles` (
	`company_id` text PRIMARY KEY NOT NULL,
	`legal_name` text DEFAULT '' NOT NULL,
	`state_registration` text DEFAULT '' NOT NULL,
	`tax_regime` text DEFAULT '' NOT NULL,
	`street` text DEFAULT '' NOT NULL,
	`number` text DEFAULT '' NOT NULL,
	`complement` text DEFAULT '' NOT NULL,
	`district` text DEFAULT '' NOT NULL,
	`city` text DEFAULT '' NOT NULL,
	`state` text DEFAULT '' NOT NULL,
	`municipality_code` text DEFAULT '' NOT NULL,
	`postal_code` text DEFAULT '' NOT NULL,
	`homologation_series` text DEFAULT '' NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `fiscal_product_profiles` (
	`company_id` text NOT NULL,
	`connection_id` text NOT NULL,
	`item_id` integer NOT NULL,
	`ncm` text DEFAULT '' NOT NULL,
	`cest` text DEFAULT '' NOT NULL,
	`origin` text DEFAULT '' NOT NULL,
	`unit` text DEFAULT '' NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`company_id`, `connection_id`, `item_id`),
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`connection_id`,`item_id`) REFERENCES `shopee_products`(`connection_id`,`item_id`) ON UPDATE no action ON DELETE no action
);
