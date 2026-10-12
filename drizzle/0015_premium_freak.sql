CREATE TABLE `company_branding` (
	`company_id` text PRIMARY KEY NOT NULL,
	`image_key` text,
	`version` text,
	`updated_at` text,
	`lock_until` integer DEFAULT 0 NOT NULL,
	`lease_id` text,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
