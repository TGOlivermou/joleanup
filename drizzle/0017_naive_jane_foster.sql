CREATE TABLE `fiscal_test_summaries` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`key_hash` text NOT NULL,
	`key_masked` text NOT NULL,
	`number` integer NOT NULL,
	`series` integer NOT NULL,
	`issued_at` text NOT NULL,
	`total_cents` integer NOT NULL,
	`protocol_masked` text NOT NULL,
	`source_hash` text NOT NULL,
	`imported_at` text NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_fiscal_test_company_key` ON `fiscal_test_summaries` (`company_id`,`key_hash`);--> statement-breakpoint
CREATE INDEX `idx_fiscal_test_company_time` ON `fiscal_test_summaries` (`company_id`,`imported_at`);