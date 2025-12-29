ALTER TABLE `externalItems` ADD `recurrenceType` enum('none','daily','weekly','monthly') DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE `externalItems` ADD `recurrenceEndDate` date;--> statement-breakpoint
ALTER TABLE `externalItems` ADD `parentEventId` int;