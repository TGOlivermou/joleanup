CREATE TABLE `background_tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`lease_id` text,
	`lock_until` integer DEFAULT 0 NOT NULL,
	`last_started_at` text,
	`last_completed_at` text,
	`last_status` text,
	`processed` integer DEFAULT 0 NOT NULL,
	`ack_pending` integer DEFAULT false NOT NULL
);
