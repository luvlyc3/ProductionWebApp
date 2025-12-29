import { getDb } from "./db";
import { toDateString, getTodayString } from "./dateUtils";
import { goals, milestones, actionItems, externalItems, capacityOverrides, scheduledTasks, schedulingLogs, users } from "../drizzle/schema";
import { eq, and, gte, lte, isNull, or, inArray } from "drizzle-orm";

/**
 * Core scheduling engine for Goal Execution Engine
 * Implements two strategies: Flexible To-Do List and Time Blocking
 */

export type SchedulingMode = "flexible" | "timeblocking";

export interface SchedulingContext {
  userId: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  mode: SchedulingMode;
}

export interface PrioritizedTask {
  actionItemId: number;
  title: string;
  estimateMinutes: number;
  priority: "low" | "medium" | "high";
  goalId: number;
  goalTitle: string;
  goalDueDate: string;
  goalPriorityRank: number;
  milestoneOrderIndex: number;
  actionItemDueDate: string | null;
}

export interface DailyCapacity {
  date: string;
  totalCapacity: number;
  externalMinutes: number;
  availableMinutes: number;
}

export interface ScheduleResult {
  success: boolean;
  scheduledTasks: Array<{
    date: string;
    actionItemId: number;
    title: string;
    plannedMinutes: number;
    orderIndex: number;
    startTime?: string;
    endTime?: string;
  }>;
  warnings: string[];
  logs: Array<{
    date: string;
    explanation: string;
  }>;
}

/**
 * Get prioritized task queue
 * Sorting rules:
 * 1. Goal due date (earliest first)
 * 2. Goal priority rank (lower = higher priority)
 * 3. Milestone due date (earliest first, if set)
 * 4. Milestone order index
 * 5. Action item due date (if set)
 * 6. Action item priority (high > medium > low)
 */
export async function getPrioritizedTaskQueue(userId: number): Promise<PrioritizedTask[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Get all incomplete action items from active goals
  const result = await db
    .select({
      actionItemId: actionItems.id,
      title: actionItems.title,
      estimateMinutes: actionItems.estimateMinutes,
      priority: actionItems.priority,
      actionItemDueDate: actionItems.dueDate,
      goalId: goals.id,
      goalTitle: goals.title,
      goalDueDate: goals.dueDate,
      goalPriorityRank: goals.priorityRank,
      milestoneId: milestones.id,
      milestoneDueDate: milestones.dueDate,
      milestoneOrderIndex: milestones.orderIndex,
    })
    .from(actionItems)
    .innerJoin(milestones, eq(actionItems.milestoneId, milestones.id))
    .innerJoin(goals, eq(milestones.goalId, goals.id))
    .where(
      and(
        eq(goals.userId, userId),
        eq(goals.status, "active"),
        or(eq(actionItems.status, "todo"), eq(actionItems.status, "scheduled"))
      )
    );

  // Sort by priority rules
  const priorityWeight = { high: 3, medium: 2, low: 1 };
  
  return result
    .map(r => ({
      actionItemId: r.actionItemId,
      title: r.title,
      estimateMinutes: r.estimateMinutes,
      priority: r.priority,
      goalId: r.goalId,
      goalTitle: r.goalTitle,
      goalDueDate: r.goalDueDate || "9999-12-31",
      goalPriorityRank: r.goalPriorityRank,
      milestoneDueDate: r.milestoneDueDate || "9999-12-31",
      milestoneOrderIndex: r.milestoneOrderIndex,
      actionItemDueDate: r.actionItemDueDate || null,
    }))
    .sort((a, b) => {
      // 1. Goal due date
      if (a.goalDueDate !== b.goalDueDate) {
        return a.goalDueDate < b.goalDueDate ? -1 : 1;
      }
      // 2. Goal priority rank (lower = more important)
      if (a.goalPriorityRank !== b.goalPriorityRank) {
        return a.goalPriorityRank - b.goalPriorityRank;
      }
      // 3. Milestone due date (earliest first)
      if (a.milestoneDueDate !== b.milestoneDueDate) {
        return a.milestoneDueDate < b.milestoneDueDate ? -1 : 1;
      }
      // 4. Milestone order
      if (a.milestoneOrderIndex !== b.milestoneOrderIndex) {
        return a.milestoneOrderIndex - b.milestoneOrderIndex;
      }
      // 5. Action item due date (if set)
      const aDate = a.actionItemDueDate || "9999-12-31";
      const bDate = b.actionItemDueDate || "9999-12-31";
      if (aDate !== bDate) {
        return aDate < bDate ? -1 : 1;
      }
      // 6. Action item priority
      return priorityWeight[b.priority] - priorityWeight[a.priority];
    });
}

/**
 * Calculate daily capacity for a date range
 */
export async function getDailyCapacities(
  userId: number,
  startDate: string,
  endDate: string
): Promise<Map<string, DailyCapacity>> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Get user's default capacity
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) throw new Error("User not found");

  const defaultCapacity = user.defaultCapacityMinutes;

  // Get capacity overrides
  const overrides = await db
    .select()
    .from(capacityOverrides)
    .where(
      and(
        eq(capacityOverrides.userId, userId),
        gte(capacityOverrides.date, startDate),
        lte(capacityOverrides.date, endDate)
      )
    );

  const overrideMap = new Map(overrides.map(o => [toDateString(o.date), o.capacityMinutes]));

  // Get external items
  const externals = await db
    .select()
    .from(externalItems)
    .where(
      and(
        eq(externalItems.userId, userId),
        gte(externalItems.date, startDate),
        lte(externalItems.date, endDate)
      )
    );

  const externalMap = new Map<string, number>();
  for (const ext of externals) {
    const dateStr = toDateString(ext.date);
    const current = externalMap.get(dateStr) || 0;
    externalMap.set(dateStr, current + ext.durationMinutes);
  }

  // Build capacity map for each day
  const capacities = new Map<string, DailyCapacity>();
  const start = new Date(startDate);
  const end = new Date(endDate);

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dateStr = d.toISOString().split("T")[0];
    const totalCapacity = overrideMap.get(dateStr) || defaultCapacity;
    const externalMinutes = externalMap.get(dateStr) || 0;
    const availableMinutes = Math.max(0, totalCapacity - externalMinutes);

    capacities.set(dateStr, {
      date: dateStr,
      totalCapacity,
      externalMinutes,
      availableMinutes,
    });
  }

  return capacities;
}

/**
 * Flexible To-Do List Scheduler
 * Produces ordered list of tasks per day without specific times
 */
export async function scheduleFlexible(
  ctx: SchedulingContext,
  tasks: PrioritizedTask[],
  capacities: Map<string, DailyCapacity>
): Promise<ScheduleResult> {
  const scheduled: ScheduleResult["scheduledTasks"] = [];
  const warnings: string[] = [];
  const logs: ScheduleResult["logs"] = [];

  const taskQueue = [...tasks]; // Clone to avoid mutation
  const start = new Date(ctx.startDate);
  const end = new Date(ctx.endDate);

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dateStr = d.toISOString().split("T")[0];
    const capacity = capacities.get(dateStr);
    if (!capacity) continue;

    let remainingCapacity = capacity.availableMinutes;
    let orderIndex = 0;
    const dayTasks: typeof scheduled = [];

    while (taskQueue.length > 0 && remainingCapacity > 0) {
      const task = taskQueue[0];
      
      if (task.estimateMinutes <= remainingCapacity) {
        // Task fits completely
        dayTasks.push({
          date: dateStr,
          actionItemId: task.actionItemId,
          title: task.title,
          plannedMinutes: task.estimateMinutes,
          orderIndex: orderIndex++,
        });
        remainingCapacity -= task.estimateMinutes;
        taskQueue.shift(); // Remove from queue
      } else if (remainingCapacity > 0) {
        // Split task across days
        dayTasks.push({
          date: dateStr,
          actionItemId: task.actionItemId,
          title: `${task.title} (Part)`,
          plannedMinutes: remainingCapacity,
          orderIndex: orderIndex++,
        });
        task.estimateMinutes -= remainingCapacity;
        remainingCapacity = 0;
      } else {
        break;
      }
    }

    scheduled.push(...dayTasks);
    
    if (dayTasks.length > 0) {
      logs.push({
        date: dateStr,
        explanation: `Scheduled ${dayTasks.length} tasks (${capacity.availableMinutes - remainingCapacity}/${capacity.availableMinutes} minutes used). ${capacity.externalMinutes} minutes reserved for external items.`,
      });
    }
  }

  // Check for unscheduled tasks (feasibility warnings)
  if (taskQueue.length > 0) {
    const unscheduledMinutes = taskQueue.reduce((sum, t) => sum + t.estimateMinutes, 0);
    warnings.push(
      `Warning: ${taskQueue.length} tasks (${unscheduledMinutes} minutes) could not be scheduled within the time horizon. Consider extending deadlines or increasing capacity.`
    );
  }

  return { success: true, scheduledTasks: scheduled, warnings, logs };
}

/**
 * Time Blocking Scheduler
 * Produces scheduled blocks with start/end times within work hours
 */
export async function scheduleTimeBlocking(
  ctx: SchedulingContext,
  tasks: PrioritizedTask[],
  capacities: Map<string, DailyCapacity>,
  workdayStart: string,
  workdayEnd: string,
  bufferMinutes: number
): Promise<ScheduleResult> {
  const scheduled: ScheduleResult["scheduledTasks"] = [];
  const warnings: string[] = [];
  const logs: ScheduleResult["logs"] = [];

  const taskQueue = [...tasks];
  const start = new Date(ctx.startDate);
  const end = new Date(ctx.endDate);

  // Helper to parse time string "HH:MM" to minutes since midnight
  const parseTime = (time: string): number => {
    const [h, m] = time.split(":").map(Number);
    return h * 60 + m;
  };

  // Helper to format minutes to "HH:MM"
  const formatTime = (minutes: number): string => {
    const h = Math.floor(minutes / 60).toString().padStart(2, "0");
    const m = (minutes % 60).toString().padStart(2, "0");
    return `${h}:${m}`;
  };

  const workStartMinutes = parseTime(workdayStart);
  const workEndMinutes = parseTime(workdayEnd);

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dateStr = d.toISOString().split("T")[0];
    const capacity = capacities.get(dateStr);
    if (!capacity) continue;

    let currentTime = workStartMinutes;
    let orderIndex = 0;
    const dayTasks: typeof scheduled = [];

    // Get external items for this day to block time
    const db = await getDb();
    if (!db) continue;
    
    const externals = await db
      .select()
      .from(externalItems)
      .where(and(eq(externalItems.userId, ctx.userId), eq(externalItems.date, dateStr)));

    const blockedTimes = externals
      .filter(e => e.startTime && e.endTime)
      .map(e => ({
        start: parseTime(e.startTime!),
        end: parseTime(e.endTime!),
      }))
      .sort((a, b) => a.start - b.start);

    while (taskQueue.length > 0 && currentTime < workEndMinutes) {
      // Check if current time conflicts with external items
      const conflict = blockedTimes.find(b => currentTime >= b.start && currentTime < b.end);
      if (conflict) {
        currentTime = conflict.end + bufferMinutes;
        continue;
      }

      const task = taskQueue[0];
      const taskEndTime = currentTime + task.estimateMinutes;

      // Check if task fits before next blocked time or end of day
      const nextBlock = blockedTimes.find(b => b.start > currentTime);
      const availableUntil = nextBlock ? nextBlock.start : workEndMinutes;

      if (taskEndTime <= availableUntil) {
        // Task fits completely
        dayTasks.push({
          date: dateStr,
          actionItemId: task.actionItemId,
          title: task.title,
          plannedMinutes: task.estimateMinutes,
          orderIndex: orderIndex++,
          startTime: formatTime(currentTime),
          endTime: formatTime(taskEndTime),
        });
        currentTime = taskEndTime + bufferMinutes;
        taskQueue.shift();
      } else if (availableUntil - currentTime > 30) {
        // Split task if we have at least 30 minutes
        const partialMinutes = availableUntil - currentTime;
        dayTasks.push({
          date: dateStr,
          actionItemId: task.actionItemId,
          title: `${task.title} (Part)`,
          plannedMinutes: partialMinutes,
          orderIndex: orderIndex++,
          startTime: formatTime(currentTime),
          endTime: formatTime(availableUntil),
        });
        task.estimateMinutes -= partialMinutes;
        currentTime = availableUntil + bufferMinutes;
      } else {
        // Not enough space, move to next available slot
        currentTime = availableUntil + bufferMinutes;
      }
    }

    scheduled.push(...dayTasks);

    if (dayTasks.length > 0) {
      logs.push({
        date: dateStr,
        explanation: `Scheduled ${dayTasks.length} time blocks between ${workdayStart} and ${workdayEnd}. ${externals.length} external items blocked time.`,
      });
    }
  }

  // Check for unscheduled tasks
  if (taskQueue.length > 0) {
    const unscheduledMinutes = taskQueue.reduce((sum, t) => sum + t.estimateMinutes, 0);
    warnings.push(
      `Warning: ${taskQueue.length} tasks (${unscheduledMinutes} minutes) could not be scheduled within work hours. Consider extending deadlines or work hours.`
    );
  }

  return { success: true, scheduledTasks: scheduled, warnings, logs };
}

/**
 * Main scheduling function - delegates to appropriate strategy
 */
export async function generateSchedule(ctx: SchedulingContext): Promise<ScheduleResult> {
  const tasks = await getPrioritizedTaskQueue(ctx.userId);
  const capacities = await getDailyCapacities(ctx.userId, ctx.startDate, ctx.endDate);

  if (ctx.mode === "flexible") {
    return scheduleFlexible(ctx, tasks, capacities);
  } else {
    // Get user's time blocking settings
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    
    const [user] = await db.select().from(users).where(eq(users.id, ctx.userId)).limit(1);
    if (!user) throw new Error("User not found");

    return scheduleTimeBlocking(
      ctx,
      tasks,
      capacities,
      user.workdayStartTime || "09:00",
      user.workdayEndTime || "17:00",
      user.bufferMinutes || 15
    );
  }
}

/**
 * Save schedule to database
 */
export async function saveSchedule(userId: number, result: ScheduleResult): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Clear existing scheduled tasks for the date range
  const dateSet = new Set(result.scheduledTasks.map(t => t.date));
  const dates = Array.from(dateSet); // Already strings (YYYY-MM-DD)
  if (dates.length > 0) {
    await db
      .delete(scheduledTasks)
      .where(and(eq(scheduledTasks.userId, userId), inArray(scheduledTasks.date, dates as [string, ...string[]])));
  }

  // Insert new scheduled tasks
  if (result.scheduledTasks.length > 0) {
    await db.insert(scheduledTasks).values(
      result.scheduledTasks.map(t => ({
        userId,
        date: t.date, // Already a string (YYYY-MM-DD)
        actionItemId: t.actionItemId,
        titleSnapshot: t.title,
        plannedMinutes: t.plannedMinutes,
        source: "goal" as const,
        orderIndex: t.orderIndex,
        startTime: t.startTime || null,
        endTime: t.endTime || null,
      }))
    );
  }

  // Save logs
  if (result.logs.length > 0) {
    await db.insert(schedulingLogs).values(
      result.logs.map(log => ({
        userId,
        date: log.date, // Already a string (YYYY-MM-DD)
        explanation: log.explanation,
        warnings: result.warnings.length > 0 ? JSON.stringify(result.warnings) : null,
      }))
    );
  }
}
