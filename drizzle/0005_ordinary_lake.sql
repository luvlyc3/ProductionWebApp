ALTER TABLE `actionItems` MODIFY COLUMN `dueDate` varchar(10);--> statement-breakpoint
ALTER TABLE `capacityOverrides` MODIFY COLUMN `date` varchar(10) NOT NULL;--> statement-breakpoint
ALTER TABLE `dailyReviews` MODIFY COLUMN `date` varchar(10) NOT NULL;--> statement-breakpoint
ALTER TABLE `externalItems` MODIFY COLUMN `date` varchar(10) NOT NULL;--> statement-breakpoint
ALTER TABLE `externalItems` MODIFY COLUMN `recurrenceEndDate` varchar(10);--> statement-breakpoint
ALTER TABLE `goals` MODIFY COLUMN `dueDate` varchar(10);--> statement-breakpoint
ALTER TABLE `milestones` MODIFY COLUMN `dueDate` varchar(10);--> statement-breakpoint
ALTER TABLE `scheduledTasks` MODIFY COLUMN `date` varchar(10) NOT NULL;--> statement-breakpoint
ALTER TABLE `schedulingLogs` MODIFY COLUMN `date` varchar(10) NOT NULL;