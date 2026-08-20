CREATE TABLE `quotation_attachments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`quotationId` int NOT NULL,
	`fileName` varchar(255) NOT NULL,
	`fileUrl` varchar(500) NOT NULL,
	`fileKey` varchar(500) NOT NULL,
	`mimeType` varchar(100),
	`fileSize` int,
	`uploadedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `quotation_attachments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `quotation_counter` (
	`id` int AUTO_INCREMENT NOT NULL,
	`year` int NOT NULL,
	`lastNumber` int NOT NULL DEFAULT 0,
	CONSTRAINT `quotation_counter_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `quotation_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`quotationId` int NOT NULL,
	`productId` int,
	`productName` varchar(200) NOT NULL,
	`unit` varchar(20) NOT NULL DEFAULT 'UN',
	`quantity` int NOT NULL,
	`unitCostPrice` decimal(12,2) NOT NULL,
	`unitSalePrice` decimal(12,2) NOT NULL,
	`totalCostPrice` decimal(14,2) NOT NULL,
	`totalSalePrice` decimal(14,2) NOT NULL,
	`notes` text,
	CONSTRAINT `quotation_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `quotations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`quotationNumber` varchar(30) NOT NULL,
	`status` enum('recebida','enviada','aprovada','rejeitada') NOT NULL DEFAULT 'recebida',
	`ocStatus` enum('em_aprovacao','em_aberto','pendente','pago'),
	`clientId` int,
	`supplierId` int,
	`buyerName` enum('Kagila','Virgílio','Andressa') NOT NULL,
	`paymentMethod` varchar(100),
	`deliveryDate` varchar(10),
	`totalCostValue` decimal(14,2) NOT NULL DEFAULT '0',
	`totalSaleValue` decimal(14,2) NOT NULL DEFAULT '0',
	`margin` decimal(5,2) NOT NULL DEFAULT '1.80',
	`notes` text,
	`purchaseOrderId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `quotations_id` PRIMARY KEY(`id`),
	CONSTRAINT `quotations_quotationNumber_unique` UNIQUE(`quotationNumber`)
);
--> statement-breakpoint
ALTER TABLE `batches` MODIFY COLUMN `manufactureDate` varchar(10);--> statement-breakpoint
ALTER TABLE `batches` MODIFY COLUMN `expiryDate` varchar(10) NOT NULL;--> statement-breakpoint
ALTER TABLE `purchase_orders` MODIFY COLUMN `deliveryDate` varchar(10);--> statement-breakpoint
ALTER TABLE `quotation_attachments` ADD CONSTRAINT `quotation_attachments_quotationId_quotations_id_fk` FOREIGN KEY (`quotationId`) REFERENCES `quotations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `quotation_items` ADD CONSTRAINT `quotation_items_quotationId_quotations_id_fk` FOREIGN KEY (`quotationId`) REFERENCES `quotations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `quotation_items` ADD CONSTRAINT `quotation_items_productId_products_id_fk` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `quotations` ADD CONSTRAINT `quotations_clientId_clients_id_fk` FOREIGN KEY (`clientId`) REFERENCES `clients`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `quotations` ADD CONSTRAINT `quotations_supplierId_suppliers_id_fk` FOREIGN KEY (`supplierId`) REFERENCES `suppliers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `quotations` ADD CONSTRAINT `quotations_purchaseOrderId_purchase_orders_id_fk` FOREIGN KEY (`purchaseOrderId`) REFERENCES `purchase_orders`(`id`) ON DELETE no action ON UPDATE no action;