CREATE TABLE `shopee_shop_profiles` (
	`connection_id` text PRIMARY KEY NOT NULL,
	`shop_name` text NOT NULL,
	`region` text,
	`shop_status` text,
	`synced_at` text NOT NULL,
	FOREIGN KEY (`connection_id`) REFERENCES `shopee_connections`(`id`) ON UPDATE no action ON DELETE no action
);
