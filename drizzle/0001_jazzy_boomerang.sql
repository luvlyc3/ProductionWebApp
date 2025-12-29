CREATE TABLE `actionItems` (
	`id` int AUTO_INCREMENT NOT NULL,
	`milestoneId` int NOT NULL,
	`title` varchar(255) NOT NULL,
	`notes` text,
	`estimateMinutes` int NOT NULL,
	`priority` enum('low','medium','high') NOT NULL DEFAULT 'medium',
	`dueDate` date,
	`status` enum('todo','scheduled','done') NOT NULL DEFAULT 'todo',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `actionItems_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `capacityOverrides` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`date` date NOT NULL,
	`capacityMinutes` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `capacityOverrides_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `dailyReviews` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`date` date NOT NULL,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `dailyReviews_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `externalItems` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`title` varchar(255) NOT NULL,
	`date` date NOT NULL,
	`durationMinutes` int NOT NULL DEFAULT 60,
	`startTime` varchar(5),
	`endTime` varchar(5),
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `externalItems_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `goals` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`status` enum('inbox','active','inactive','archived') NOT NULL DEFAULT 'inbox',
	`priorityRank` int NOT NULL DEFAULT 0,
	`dueDate` date,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `goals_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `milestones` (
	`id` int AUTO_INCREMENT NOT NULL,
	`goalId` int NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`orderIndex` int NOT NULL DEFAULT 0,
	`targetDate` date,
	`status` enum('not_started','in_progress','complete') NOT NULL DEFAULT 'not_started',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `milestones_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `scheduledTasks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`date` date NOT NULL,
	`actionItemId` int,
	`titleSnapshot` varchar(255) NOT NULL,
	`plannedMinutes` int NOT NULL,
	`source` enum('goal','external','manual') NOT NULL DEFAULT 'goal',
	`orderIndex` int NOT NULL DEFAULT 0,
	`startTime` varchar(5),
	`endTime` varchar(5),
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `scheduledTasks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `schedulingLogs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`date` date NOT NULL,
	`explanation` text NOT NULL,
	`warnings` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `schedulingLogs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `defaultCapacityMinutes` int DEFAULT 480 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `schedulingMode` enum('flexible','timeblocking') DEFAULT 'flexible' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `workdayStartTime` varchar(5) DEFAULT '09:00';--> statement-breakpoint
ALTER TABLE `users` ADD `workdayEndTime` varchar(5) DEFAULT '17:00';--> statement-breakpoint
ALTER TABLE `users` ADD `bufferMinutes` int DEFAULT 15 NOT NULL;