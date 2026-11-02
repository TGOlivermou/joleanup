CREATE TABLE `shopee_order_workflows` (
	`connection_id` text NOT NULL,
	`order_sn` text NOT NULL,
	`stage` text DEFAULT 'received' NOT NULL,
	`fiscal_status` text DEFAULT 'pending' NOT NULL,
	`shipping_status` text DEFAULT 'pending' NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`connection_id`, `order_sn`),
	FOREIGN KEY (`connection_id`,`order_sn`) REFERENCES `shopee_orders`(`connection_id`,`order_sn`) ON UPDATE no action ON DELETE no action
);
