CREATE TABLE `userOnboarding` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`completed` boolean NOT NULL DEFAULT false,
	`currentStep` varchar(50),
	`skipped` boolean NOT NULL DEFAULT false,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `userOnboarding_id` PRIMARY KEY(`id`),
	CONSTRAINT `userOnboarding_userId_unique` UNIQUE(`userId`)
);
