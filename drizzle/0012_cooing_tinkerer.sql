CREATE TABLE `shopee_label_operations` (
	`connection_id` text NOT NULL,
	`order_sn` text NOT NULL,
	`lock_until` integer DEFAULT 0 NOT NULL,
	`lease_id` text,
	PRIMARY KEY(`connection_id`, `order_sn`),
	FOREIGN KEY (`connection_id`,`order_sn`) REFERENCES `shopee_orders`(`connection_id`,`order_sn`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `shopee_shipping_documents` (
	`connection_id` text NOT NULL,
	`order_sn` text NOT NULL,
	`package_number` text DEFAULT '' NOT NULL,
	`document_type` text,
	`status` text DEFAULT 'NEW' NOT NULL,
	`error_code` text,
	`updated_at` text NOT NULL,
	`downloaded_at` text,
	`printed_at` text,
	PRIMARY KEY(`connection_id`, `order_sn`, `package_number`),
	FOREIGN KEY (`connection_id`,`order_sn`) REFERENCES `shopee_orders`(`connection_id`,`order_sn`) ON UPDATE no action ON DELETE no action
);
