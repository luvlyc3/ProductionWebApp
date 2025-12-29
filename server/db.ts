import { eq, and, or, gte, lte, inArray, desc, sql, isNotNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { 
  InsertUser, users, 
  goals, Goal, InsertGoal,
  milestones, Milestone, InsertMilestone,
  actionItems, ActionItem, InsertActionItem,
  externalItems, ExternalItem, InsertExternalItem,
  capacityOverrides, CapacityOverride, InsertCapacityOverride,
  scheduledTasks, ScheduledTask, InsertScheduledTask,
  dailyReviews, DailyReview, InsertDailyReview,
  schedulingLogs, SchedulingLog, InsertSchedulingLog,
  userOnboarding, UserOnboarding, InsertUserOnboarding
} from "../drizzle/schema";
import { ENV } from './_core/env';
import { toDateString } from './dateUtils';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ============================================================================
// USER MANAGEMENT
// ============================================================================

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function updateUserSettings(userId: number, settings: {
  defaultCapacityMinutes?: number;
  schedulingMode?: "flexible" | "timeblocking";
  workdayStartTime?: string;
  workdayEndTime?: string;
  bufferMinutes?: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(users).set(settings).where(eq(users.id, userId));
}

// ============================================================================
// GOALS
// ============================================================================

export async function createGoal(goal: InsertGoal): Promise<Goal> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(goals).values(goal);
  const insertId = Number((result as any)[0]?.insertId ?? (result as any).insertId);
  if (isNaN(insertId)) {
    throw new Error("Failed to get valid insertId from database");
  }
  const [newGoal] = await db.select().from(goals).where(eq(goals.id, insertId));
  if (!newGoal) throw new Error("Failed to retrieve created goal");
  return newGoal;
}

export async function getGoalsByUser(userId: number, status?: Goal["status"]): Promise<Goal[]> {
  const db = await getDb();
  if (!db) return [];
  
  if (status) {
    return db.select().from(goals).where(and(eq(goals.userId, userId), eq(goals.status, status)));
  }
  return db.select().from(goals).where(eq(goals.userId, userId));
}

export async function getGoalById(id: number): Promise<Goal | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(goals).where(eq(goals.id, id)).limit(1);
  return result[0];
}

export async function updateGoal(id: number, updates: Partial<InsertGoal>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(goals).set(updates).where(eq(goals.id, id));
}

export async function deleteGoal(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  // Delete associated milestones and action items first
  const goalMilestones = await db.select().from(milestones).where(eq(milestones.goalId, id));
  const milestoneIds = goalMilestones.map(m => m.id);
  
  if (milestoneIds.length > 0) {
    await db.delete(actionItems).where(inArray(actionItems.milestoneId, milestoneIds));
    await db.delete(milestones).where(eq(milestones.goalId, id));
  }
  
  await db.delete(goals).where(eq(goals.id, id));
}

export async function countActiveGoals(userId: number): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  
  const result = await db.select().from(goals).where(and(eq(goals.userId, userId), eq(goals.status, "active")));
  return result.length;
}

// ============================================================================
// MILESTONES
// ============================================================================

export async function createMilestone(milestone: InsertMilestone): Promise<Milestone> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(milestones).values(milestone);
  const insertId = Number((result as any)[0]?.insertId ?? (result as any).insertId);
  if (isNaN(insertId)) {
    throw new Error("Failed to get valid insertId from database");
  }
  const [newMilestone] = await db.select().from(milestones).where(eq(milestones.id, insertId));
  if (!newMilestone) throw new Error("Failed to retrieve created milestone");
  return newMilestone;
}

export async function getMilestonesByGoal(goalId: number): Promise<Milestone[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db.select().from(milestones).where(eq(milestones.goalId, goalId));
}

export async function getMilestoneById(id: number): Promise<Milestone | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(milestones).where(eq(milestones.id, id)).limit(1);
  return result[0];
}

export async function updateMilestone(id: number, updates: Partial<InsertMilestone>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(milestones).set(updates).where(eq(milestones.id, id));
}

export async function deleteMilestone(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  // Delete associated action items first
  await db.delete(actionItems).where(eq(actionItems.milestoneId, id));
  await db.delete(milestones).where(eq(milestones.id, id));
}

// ============================================================================
// ACTION ITEMS
// ============================================================================

export async function createActionItem(item: InsertActionItem): Promise<ActionItem> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(actionItems).values(item);
  const insertId = Number((result as any)[0]?.insertId ?? (result as any).insertId);
  if (isNaN(insertId)) {
    throw new Error("Failed to get valid insertId from database");
  }
  const [newItem] = await db.select().from(actionItems).where(eq(actionItems.id, insertId));
  if (!newItem) throw new Error("Failed to retrieve created action item");
  return newItem;
}

export async function getActionItemsByMilestone(milestoneId: number): Promise<ActionItem[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db.select().from(actionItems).where(eq(actionItems.milestoneId, milestoneId));
}

export async function getActionItemById(id: number): Promise<ActionItem | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(actionItems).where(eq(actionItems.id, id)).limit(1);
  return result[0];
}

export async function updateActionItem(id: number, updates: Partial<InsertActionItem>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(actionItems).set(updates).where(eq(actionItems.id, id));
}

export async function deleteActionItem(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.delete(actionItems).where(eq(actionItems.id, id));
}

// ============================================================================
// EXTERNAL ITEMS
// ============================================================================

export async function createExternalItem(item: InsertExternalItem): Promise<ExternalItem> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(externalItems).values(item);
  const insertId = Number((result as any)[0]?.insertId ?? (result as any).insertId);
  if (isNaN(insertId)) {
    throw new Error("Failed to get valid insertId from database");
  }
  const [newItem] = await db.select().from(externalItems).where(eq(externalItems.id, insertId));
  if (!newItem) throw new Error("Failed to retrieve created external item");
  return newItem;
}

export async function getExternalItemsByUser(userId: number, startDate?: string, endDate?: string): Promise<ExternalItem[]> {
  const db = await getDb();
  if (!db) return [];
  
  if (startDate && endDate) {
    return db.select().from(externalItems).where(
      and(
        eq(externalItems.userId, userId),
        gte(externalItems.date, startDate),
        lte(externalItems.date, endDate)
      )
    );
  }
  
  return db.select().from(externalItems).where(eq(externalItems.userId, userId));
}

export async function updateExternalItem(id: number, updates: Partial<InsertExternalItem>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(externalItems).set(updates).where(eq(externalItems.id, id));
}

export async function deleteExternalItem(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.delete(externalItems).where(eq(externalItems.id, id));
}

// ============================================================================
// CAPACITY OVERRIDES
// ============================================================================

export async function setCapacityOverride(override: InsertCapacityOverride): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  // Upsert: if exists for this user+date, update; otherwise insert
  await db.insert(capacityOverrides).values(override).onDuplicateKeyUpdate({
    set: { capacityMinutes: override.capacityMinutes },
  });
}

export async function getCapacityOverrides(userId: number, startDate?: string, endDate?: string): Promise<CapacityOverride[]> {
  const db = await getDb();
  if (!db) return [];
  
  if (startDate && endDate) {
    return db.select().from(capacityOverrides).where(
      and(
        eq(capacityOverrides.userId, userId),
        gte(capacityOverrides.date, startDate),
        lte(capacityOverrides.date, endDate)
      )
    );
  }
  
  return db.select().from(capacityOverrides).where(eq(capacityOverrides.userId, userId));
}

export async function deleteCapacityOverride(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.delete(capacityOverrides).where(eq(capacityOverrides.id, id));
}

// ============================================================================
// SCHEDULED TASKS
// ============================================================================

export async function getScheduledTasks(userId: number, startDate?: string, endDate?: string): Promise<ScheduledTask[]> {
  const db = await getDb();
  if (!db) return [];
  
  if (startDate && endDate) {
    return db.select().from(scheduledTasks).where(
      and(
        eq(scheduledTasks.userId, userId),
        gte(scheduledTasks.date, startDate),
        lte(scheduledTasks.date, endDate)
      )
    );
  }
  
  return db.select().from(scheduledTasks).where(eq(scheduledTasks.userId, userId));
}

export async function markTaskComplete(taskId: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(scheduledTasks).set({ completedAt: new Date() }).where(eq(scheduledTasks.id, taskId));
  
  // Also update the action item status if applicable
  const [task] = await db.select().from(scheduledTasks).where(eq(scheduledTasks.id, taskId)).limit(1);
  if (task && task.actionItemId) {
    // Check if all scheduled instances of this action item are complete
    const allInstances = await db.select().from(scheduledTasks).where(eq(scheduledTasks.actionItemId, task.actionItemId));
    const allComplete = allInstances.every(t => t.completedAt !== null);
    
    if (allComplete) {
      await db.update(actionItems).set({ status: "done" }).where(eq(actionItems.id, task.actionItemId));
    }
  }
}

// ============================================================================
// DAILY REVIEWS
// ============================================================================

export async function createDailyReview(review: InsertDailyReview): Promise<DailyReview> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(dailyReviews).values(review) as any;
  const [newReview] = await db.select().from(dailyReviews).where(eq(dailyReviews.id, Number(result.insertId)));
  return newReview!;
}

export async function getDailyReviews(userId: number): Promise<DailyReview[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db.select().from(dailyReviews).where(eq(dailyReviews.userId, userId)).orderBy(desc(dailyReviews.date));
}

// ============================================================================
// SCHEDULING LOGS
// ============================================================================

export async function getSchedulingLogs(userId: number, startDate?: string, endDate?: string): Promise<SchedulingLog[]> {
  const db = await getDb();
  if (!db) return [];
  
  if (startDate && endDate) {
    return db.select().from(schedulingLogs).where(
      and(
        eq(schedulingLogs.userId, userId),
        gte(schedulingLogs.date, startDate),
        lte(schedulingLogs.date, endDate)
      )
    );
  }
  
  return db.select().from(schedulingLogs).where(eq(schedulingLogs.userId, userId));
}

// ============================================================================
// DASHBOARD & ANALYTICS
// ============================================================================

/**
 * Get goal completion statistics for a user
 */
export async function getGoalStatistics(userId: number): Promise<{
  totalGoals: number;
  activeGoals: number;
  completedGoals: number;
  archivedGoals: number;
  completionRate: number;
}> {
  const db = await getDb();
  if (!db) return { totalGoals: 0, activeGoals: 0, completedGoals: 0, archivedGoals: 0, completionRate: 0 };
  
  const allGoals = await db.select().from(goals).where(eq(goals.userId, userId));
  
  const totalGoals = allGoals.length;
  const activeGoals = allGoals.filter(g => g.status === "active").length;
  const completedGoals = allGoals.filter(g => g.status === "archived").length; // Archived goals are considered completed
  const archivedGoals = allGoals.filter(g => g.status === "archived").length;
  const completionRate = totalGoals > 0 ? (completedGoals / totalGoals) * 100 : 0;
  
  return { totalGoals, activeGoals, completedGoals, archivedGoals, completionRate };
}

/**
 * Get milestone progress statistics for a user
 */
export async function getMilestoneStatistics(userId: number): Promise<{
  totalMilestones: number;
  completedMilestones: number;
  inProgressMilestones: number;
  completionRate: number;
}> {
  const db = await getDb();
  if (!db) return { totalMilestones: 0, completedMilestones: 0, inProgressMilestones: 0, completionRate: 0 };
  
  // Get all milestones for user's goals
  const userGoals = await db.select().from(goals).where(eq(goals.userId, userId));
  const goalIds = userGoals.map(g => g.id);
  
  if (goalIds.length === 0) {
    return { totalMilestones: 0, completedMilestones: 0, inProgressMilestones: 0, completionRate: 0 };
  }
  
  const allMilestones = await db.select().from(milestones).where(
    inArray(milestones.goalId, goalIds)
  );
  
  const totalMilestones = allMilestones.length;
  const completedMilestones = allMilestones.filter(m => m.status === "complete").length;
  const inProgressMilestones = allMilestones.filter(m => m.status === "in_progress").length;
  const completionRate = totalMilestones > 0 ? (completedMilestones / totalMilestones) * 100 : 0;
  
  return { totalMilestones, completedMilestones, inProgressMilestones, completionRate };
}

/**
 * Get completed tasks history with pagination
 */
export async function getCompletedTasksHistory(
  userId: number, 
  limit: number = 50, 
  offset: number = 0,
  startDate?: string,
  endDate?: string
): Promise<ScheduledTask[]> {
  const db = await getDb();
  if (!db) return [];
  
  let conditions = [
    eq(scheduledTasks.userId, userId),
    isNotNull(scheduledTasks.completedAt)
  ];
  
  if (startDate) {
    conditions.push(gte(scheduledTasks.completedAt, new Date(startDate)));
  }
  
  if (endDate) {
    conditions.push(lte(scheduledTasks.completedAt, new Date(endDate)));
  }
  
  return db.select()
    .from(scheduledTasks)
    .where(and(...conditions))
    .orderBy(desc(scheduledTasks.completedAt))
    .limit(limit)
    .offset(offset);
}

/**
 * Get daily productivity metrics for a date range
 */
export async function getDailyProductivityMetrics(
  userId: number,
  startDate: string,
  endDate: string
): Promise<Array<{
  date: string;
  totalTasks: number;
  completedTasks: number;
  totalMinutes: number;
  completedMinutes: number;
  completionRate: number;
}>> {
  const db = await getDb();
  if (!db) return [];
  
  const tasks = await db.select().from(scheduledTasks).where(
    and(
      eq(scheduledTasks.userId, userId),
      gte(scheduledTasks.date, startDate),
      lte(scheduledTasks.date, endDate)
    )
  );
  
  // Group by date
  const dailyMetrics = new Map<string, {
    totalTasks: number;
    completedTasks: number;
    totalMinutes: number;
    completedMinutes: number;
  }>();
  
  tasks.forEach(task => {
    const dateStr = toDateString(task.date);
    const existing = dailyMetrics.get(dateStr) || {
      totalTasks: 0,
      completedTasks: 0,
      totalMinutes: 0,
      completedMinutes: 0
    };
    
    existing.totalTasks++;
    existing.totalMinutes += task.plannedMinutes;
    
    if (task.completedAt) {
      existing.completedTasks++;
      existing.completedMinutes += task.plannedMinutes;
    }
    
    dailyMetrics.set(dateStr, existing);
  });
  
  // Convert to array
  return Array.from(dailyMetrics.entries()).map(([date, metrics]) => ({
    date,
    ...metrics,
    completionRate: metrics.totalTasks > 0 ? (metrics.completedTasks / metrics.totalTasks) * 100 : 0
  })).sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Get goal health indicators (on-track, at-risk, overdue)
 */
export async function getGoalHealthIndicators(userId: number): Promise<{
  onTrack: number;
  atRisk: number;
  overdue: number;
}> {
  const db = await getDb();
  if (!db) return { onTrack: 0, atRisk: 0, overdue: 0 };
  
  const activeGoals = await db.select().from(goals).where(
    and(
      eq(goals.userId, userId),
      eq(goals.status, "active")
    )
  );
  
  const now = new Date();
  let onTrack = 0;
  let atRisk = 0;
  let overdue = 0;
  
  activeGoals.forEach(goal => {
    if (!goal.dueDate) {
      onTrack++;
      return;
    }
    
    const dueDate = new Date(goal.dueDate);
    const daysUntilDue = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysUntilDue < 0) {
      overdue++;
    } else if (daysUntilDue <= 7) {
      atRisk++;
    } else {
      onTrack++;
    }
  });
  
  return { onTrack, atRisk, overdue };
}

/**
 * Get completed goals archive
 */
export async function getCompletedGoals(userId: number): Promise<Goal[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db.select().from(goals).where(
    and(
      eq(goals.userId, userId),
      eq(goals.status, "archived")
    )
  ).orderBy(desc(goals.updatedAt));
}

// ===========================
// Onboarding Operations
// ===========================

export async function getOnboardingStatus(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const [status] = await db
    .select()
    .from(userOnboarding)
    .where(eq(userOnboarding.userId, userId))
    .limit(1);
  
  // If no onboarding record exists, create one
  if (!status) {
    const [newStatus] = await db
      .insert(userOnboarding)
      .values({
        userId,
        currentStep: "welcome",
      }).$returningId();
    
    const [created] = await db
      .select()
      .from(userOnboarding)
      .where(eq(userOnboarding.id, newStatus.id))
      .limit(1);
    
    return created;
  }
  
  return status;
}

export async function updateOnboardingStep(userId: number, step: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db
    .update(userOnboarding)
    .set({ currentStep: step })
    .where(eq(userOnboarding.userId, userId));
}

export async function completeOnboarding(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db
    .update(userOnboarding)
    .set({ 
      completed: true, 
      completedAt: new Date(),
      currentStep: "completed",
    })
    .where(eq(userOnboarding.userId, userId));
}

export async function skipOnboarding(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db
    .update(userOnboarding)
    .set({ 
      skipped: true,
      currentStep: "skipped",
    })
    .where(eq(userOnboarding.userId, userId));
}

export async function restartOnboarding(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db
    .update(userOnboarding)
    .set({ 
      completed: false,
      skipped: false,
      currentStep: "welcome",
      completedAt: null,
    })
    .where(eq(userOnboarding.userId, userId));
}
