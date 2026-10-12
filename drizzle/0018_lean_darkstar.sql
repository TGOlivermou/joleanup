CREATE TABLE `maintenance_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`started_at` text NOT NULL,
	`completed_at` text NOT NULL,
	`orders_deleted` integer NOT NULL,
	`events_deleted` integer NOT NULL,
	`policy_version` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_maintenance_completed` ON `maintenance_runs` (`completed_at`);