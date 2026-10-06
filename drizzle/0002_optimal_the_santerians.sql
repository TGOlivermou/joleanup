CREATE TABLE `shopee_credentials` (
	`actor_id` text NOT NULL,
	`environment` text NOT NULL,
	`partner_id` integer NOT NULL,
	`key_ciphertext` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_shopee_credentials_actor_environment` ON `shopee_credentials` (`actor_id`,`environment`);