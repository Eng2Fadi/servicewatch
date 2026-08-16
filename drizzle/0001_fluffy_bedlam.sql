CREATE TABLE `alert_routes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`channel` enum('email','telegram','discord','whatsapp') NOT NULL,
	`destination` varchar(2048) NOT NULL,
	`isEnabled` boolean NOT NULL DEFAULT true,
	`createdById` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `alert_routes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `check_results` (
	`id` int AUTO_INCREMENT NOT NULL,
	`serviceId` int NOT NULL,
	`state` enum('up','down') NOT NULL,
	`responseTimeMs` int,
	`statusCode` int,
	`errorMessage` text,
	`checkedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `check_results_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `incidents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`serviceId` int NOT NULL,
	`state` enum('open','resolved') NOT NULL DEFAULT 'open',
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`resolvedAt` timestamp,
	`durationMs` int,
	`triggerMessage` text,
	`recoveryMessage` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `incidents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `monitoring_runtime` (
	`id` int AUTO_INCREMENT NOT NULL,
	`scheduleCronTaskUid` varchar(65),
	`cronExpression` varchar(128) NOT NULL DEFAULT '0 * * * * *',
	`isEnabled` boolean NOT NULL DEFAULT false,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `monitoring_runtime_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `notification_deliveries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`serviceId` int NOT NULL,
	`incidentId` int,
	`alertRouteId` int NOT NULL,
	`eventType` enum('down','recovered','manual_test') NOT NULL,
	`deliveryState` enum('queued','sent','failed') NOT NULL DEFAULT 'queued',
	`providerMessageId` varchar(255),
	`errorMessage` text,
	`attemptedAt` timestamp NOT NULL DEFAULT (now()),
	`deliveredAt` timestamp,
	CONSTRAINT `notification_deliveries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `service_alert_routes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`serviceId` int NOT NULL,
	`alertRouteId` int NOT NULL,
	`notifyOnDown` boolean NOT NULL DEFAULT true,
	`notifyOnRecovery` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `service_alert_routes_id` PRIMARY KEY(`id`),
	CONSTRAINT `service_alert_route_unique` UNIQUE(`serviceId`,`alertRouteId`)
);
--> statement-breakpoint
CREATE TABLE `services` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`description` text,
	`monitorType` enum('http','tcp') NOT NULL,
	`target` varchar(2048) NOT NULL,
	`port` int,
	`expectedStatusCode` int DEFAULT 200,
	`checkIntervalSeconds` int NOT NULL DEFAULT 300,
	`timeoutMs` int NOT NULL DEFAULT 10000,
	`state` enum('pending','up','down','paused') NOT NULL DEFAULT 'pending',
	`isActive` boolean NOT NULL DEFAULT true,
	`isPublic` boolean NOT NULL DEFAULT true,
	`lastCheckedAt` timestamp,
	`nextCheckAt` timestamp,
	`lastResponseTimeMs` int,
	`createdById` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `services_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `status_page_services` (
	`id` int AUTO_INCREMENT NOT NULL,
	`statusPageId` int NOT NULL,
	`serviceId` int NOT NULL,
	`displayOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `status_page_services_id` PRIMARY KEY(`id`),
	CONSTRAINT `status_page_service_unique` UNIQUE(`statusPageId`,`serviceId`)
);
--> statement-breakpoint
CREATE TABLE `status_pages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(64) NOT NULL,
	`title` varchar(120) NOT NULL,
	`description` text,
	`isEnabled` boolean NOT NULL DEFAULT true,
	`createdById` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `status_pages_id` PRIMARY KEY(`id`),
	CONSTRAINT `status_pages_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('user','admin','owner') NOT NULL DEFAULT 'user';--> statement-breakpoint
CREATE INDEX `alert_routes_created_by_idx` ON `alert_routes` (`createdById`);--> statement-breakpoint
CREATE INDEX `check_results_service_checked_idx` ON `check_results` (`serviceId`,`checkedAt`);--> statement-breakpoint
CREATE INDEX `check_results_state_idx` ON `check_results` (`state`);--> statement-breakpoint
CREATE INDEX `incidents_service_state_idx` ON `incidents` (`serviceId`,`state`);--> statement-breakpoint
CREATE INDEX `incidents_started_idx` ON `incidents` (`startedAt`);--> statement-breakpoint
CREATE INDEX `notification_deliveries_service_idx` ON `notification_deliveries` (`serviceId`,`attemptedAt`);--> statement-breakpoint
CREATE INDEX `notification_deliveries_incident_idx` ON `notification_deliveries` (`incidentId`);--> statement-breakpoint
CREATE INDEX `service_alert_routes_service_idx` ON `service_alert_routes` (`serviceId`);--> statement-breakpoint
CREATE INDEX `services_due_idx` ON `services` (`isActive`,`nextCheckAt`);--> statement-breakpoint
CREATE INDEX `services_state_idx` ON `services` (`state`);--> statement-breakpoint
CREATE INDEX `services_created_by_idx` ON `services` (`createdById`);--> statement-breakpoint
CREATE INDEX `status_page_services_page_idx` ON `status_page_services` (`statusPageId`,`displayOrder`);