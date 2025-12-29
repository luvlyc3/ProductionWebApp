import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, boolean } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  
  // Capacity settings
  defaultCapacityMinutes: int("defaultCapacityMinutes").default(480).notNull(), // 8 hours default
  
  // Scheduling mode preference
  schedulingMode: mysqlEnum("schedulingMode", ["flexible", "timeblocking"]).default("flexible").notNull(),
  
  // Time blocking settings
  workdayStartTime: varchar("workdayStartTime", { length: 5 }).default("09:00"), // HH:MM format
  workdayEndTime: varchar("workdayEndTime", { length: 5 }).default("17:00"), // HH:MM format
  bufferMinutes: int("bufferMinutes").default(15).notNull(), // Buffer between time blocks
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Goals - can be in inbox, active (max 4), inactive, or archived
 */
export const goals = mysqlTable("goals", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  status: mysqlEnum("status", ["inbox", "active", "inactive", "archived"]).default("inbox").notNull(),
  priorityRank: int("priorityRank").default(0).notNull(), // Lower = more important
  dueDate: varchar("dueDate", { length: 10 }), // YYYY-MM-DD format, required when status = active
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Goal = typeof goals.$inferSelect;
export type InsertGoal = typeof goals.$inferInsert;

/**
 * Milestones - subdivisions of goals
 */
export const milestones = mysqlTable("milestones", {
  id: int("id").autoincrement().primaryKey(),
  goalId: int("goalId").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  orderIndex: int("orderIndex").default(0).notNull(),
  dueDate: varchar("dueDate", { length: 10 }), // YYYY-MM-DD format, milestone due date for scheduling priority
  status: mysqlEnum("status", ["not_started", "in_progress", "complete"]).default("not_started").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Milestone = typeof milestones.$inferSelect;
export type InsertMilestone = typeof milestones.$inferInsert;

/**
 * Action Items - the actual executable tasks
 */
export const actionItems = mysqlTable("actionItems", {
  id: int("id").autoincrement().primaryKey(),
  milestoneId: int("milestoneId").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  notes: text("notes"),
  estimateMinutes: int("estimateMinutes").notNull(), // Required, must be > 0
  priority: mysqlEnum("priority", ["low", "medium", "high"]).default("medium").notNull(),
  dueDate: varchar("dueDate", { length: 10 }), // YYYY-MM-DD format, optional; inherits from goal if null
  status: mysqlEnum("status", ["todo", "scheduled", "done"]).default("todo").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ActionItem = typeof actionItems.$inferSelect;
export type InsertActionItem = typeof actionItems.$inferInsert;

/**
 * External Items - calendar commitments that consume capacity
 */
export const externalItems = mysqlTable("externalItems", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  date: varchar("date", { length: 10 }).notNull(), // YYYY-MM-DD
  durationMinutes: int("durationMinutes").default(60).notNull(),
  startTime: varchar("startTime", { length: 5 }), // HH:MM format, optional
  endTime: varchar("endTime", { length: 5 }), // HH:MM format, optional
  notes: text("notes"),
  // Recurring event fields
  recurrenceType: mysqlEnum("recurrenceType", ["none", "daily", "weekly", "monthly"]).default("none").notNull(),
  recurrenceEndDate: varchar("recurrenceEndDate", { length: 10 }), // YYYY-MM-DD format, when to stop generating recurring events
  parentEventId: int("parentEventId"), // Reference to the original event if this is a generated recurrence
  completed: int("completed").default(0).notNull(), // 0 = not completed, 1 = completed
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ExternalItem = typeof externalItems.$inferSelect;
export type InsertExternalItem = typeof externalItems.$inferInsert;

/**
 * Capacity Overrides - per-date capacity adjustments
 */
export const capacityOverrides = mysqlTable("capacityOverrides", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  date: varchar("date", { length: 10 }).notNull(), // YYYY-MM-DD
  capacityMinutes: int("capacityMinutes").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type CapacityOverride = typeof capacityOverrides.$inferSelect;
export type InsertCapacityOverride = typeof capacityOverrides.$inferInsert;

/**
 * Scheduled Tasks - the daily plan output
 */
export const scheduledTasks = mysqlTable("scheduledTasks", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  date: varchar("date", { length: 10 }).notNull(), // YYYY-MM-DD
  actionItemId: int("actionItemId"), // Nullable if external placeholder
  titleSnapshot: varchar("titleSnapshot", { length: 255 }).notNull(),
  plannedMinutes: int("plannedMinutes").notNull(),
  source: mysqlEnum("source", ["goal", "external", "manual"]).default("goal").notNull(),
  orderIndex: int("orderIndex").default(0).notNull(),
  
  // Time blocking specific fields
  startTime: varchar("startTime", { length: 5 }), // HH:MM format
  endTime: varchar("endTime", { length: 5 }), // HH:MM format
  
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ScheduledTask = typeof scheduledTasks.$inferSelect;
export type InsertScheduledTask = typeof scheduledTasks.$inferInsert;

/**
 * Daily Reviews - end-of-day check-in records
 */
export const dailyReviews = mysqlTable("dailyReviews", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  date: varchar("date", { length: 10 }).notNull(), // YYYY-MM-DD
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type DailyReview = typeof dailyReviews.$inferSelect;
export type InsertDailyReview = typeof dailyReviews.$inferInsert;

/**
 * Scheduling Logs - explainability and debugging
 */
export const schedulingLogs = mysqlTable("schedulingLogs", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  date: varchar("date", { length: 10 }).notNull(), // YYYY-MM-DD
  explanation: text("explanation").notNull(),
  warnings: text("warnings"), // JSON array of warning messages
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type SchedulingLog = typeof schedulingLogs.$inferSelect;
export type InsertSchedulingLog = typeof schedulingLogs.$inferInsert;

/**
 * User Onboarding - tracks tutorial completion status
 */
export const userOnboarding = mysqlTable("userOnboarding", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  completed: boolean("completed").default(false).notNull(),
  currentStep: varchar("currentStep", { length: 50 }), // Current onboarding step
  skipped: boolean("skipped").default(false).notNull(),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type UserOnboarding = typeof userOnboarding.$inferSelect;
export type InsertUserOnboarding = typeof userOnboarding.$inferInsert;
