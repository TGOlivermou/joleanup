CREATE TABLE `companies` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_id` text NOT NULL,
	`name` text NOT NULL,
	`cnpj` text,
	`activity` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_companies_actor` ON `companies` (`actor_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_companies_actor_cnpj` ON `companies` (`actor_id`,`cnpj`);--> statement-breakpoint
ALTER TABLE `shopee_connections` ADD `company_id` text REFERENCES companies(id);--> statement-breakpoint
ALTER TABLE `shopee_oauth_attempts` ADD `company_id` text;