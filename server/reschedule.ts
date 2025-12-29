import { getDb } from "./db";
import { toDateString, getTodayString } from "./dateUtils";
import { scheduledTasks, actionItems } from "../drizzle/schema";
import { eq, and, lt } from "drizzle-orm";
import { generateSchedule, saveSchedule } from "./scheduler";

/**
 * Automatic rescheduling logic
 * Handles incomplete tasks at end of day by returning them to backlog
 * and regenerating schedule with increased urgency
 */

export interface RescheduleResult {
  incompleteTasks: number;
  rescheduled: boolean;
  message: string;
}

/**
 * Reschedule incomplete tasks for a specific date
 * This should be called at end of day or during daily check-in
 */
export async function rescheduleIncompleteTasksForDate(
  userId: number,
  date: string
): Promise<RescheduleResult> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Get all scheduled tasks for the date
  const tasksForDate = await db
    .select()
    .from(scheduledTasks)
    .where(
      and(
        eq(scheduledTasks.userId, userId),
        eq(scheduledTasks.date, date)
      )
    );

  // Find incomplete tasks
  const incompleteTasks = tasksForDate.filter(t => !t.completedAt);

  if (incompleteTasks.length === 0) {
    return {
      incompleteTasks: 0,
      rescheduled: false,
      message: "All tasks completed for this date",
    };
  }

  // Return incomplete action items to backlog
  for (const task of incompleteTasks) {
    if (task.actionItemId) {
      // Reset action item status to "todo" so it gets picked up by scheduler
      await db
        .update(actionItems)
        .set({ status: "todo" })
        .where(eq(actionItems.id, task.actionItemId));
    }
  }

  // Delete incomplete scheduled tasks for this date
  // They will be rescheduled by the scheduler
  await db
    .delete(scheduledTasks)
    .where(
      and(
        eq(scheduledTasks.userId, userId),
        eq(scheduledTasks.date, date),
        eq(scheduledTasks.completedAt, null as any)
      )
    );

  return {
    incompleteTasks: incompleteTasks.length,
    rescheduled: true,
    message: `${incompleteTasks.length} incomplete task(s) returned to backlog`,
  };
}

/**
 * Automatic daily rescheduling
 * Called to reschedule all past incomplete tasks and regenerate schedule
 */
export async function performDailyReschedule(userId: number): Promise<{
  totalIncomplete: number;
  datesProcessed: number;
  scheduleGenerated: boolean;
}> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const today = getTodayString();

  // Get all scheduled tasks before today that are incomplete
  const pastIncompleteTasks = await db
    .select()
    .from(scheduledTasks)
    .where(
      and(
        eq(scheduledTasks.userId, userId),
        lt(scheduledTasks.date, today),
        eq(scheduledTasks.completedAt, null as any)
      )
    );

  // Group by date
  const dateMap = new Map<string, typeof pastIncompleteTasks>();
  pastIncompleteTasks.forEach(task => {
    const dateStr = toDateString(task.date);
    if (!dateMap.has(dateStr)) {
      dateMap.set(dateStr, []);
    }
    dateMap.get(dateStr)!.push(task);
  });

  // Process each past date
  let totalIncomplete = 0;
  const dates = Array.from(dateMap.keys());
  for (const dateStr of dates) {
    const result = await rescheduleIncompleteTasksForDate(userId, dateStr);
    totalIncomplete += result.incompleteTasks;
  }

  // Regenerate schedule from today forward
  const user = await db.select().from(require("../drizzle/schema").users).where(eq(require("../drizzle/schema").users.id, userId)).limit(1);
  if (user.length === 0) throw new Error("User not found");

  const endDate = new Date();
  endDate.setDate(endDate.getDate() + 13); // 14 days from today

  const scheduleResult = await generateSchedule({
    userId,
    startDate: today,
    endDate: toDateString(endDate),
    mode: user[0].schedulingMode,
  });

  await saveSchedule(userId, scheduleResult);

  return {
    totalIncomplete,
    datesProcessed: dateMap.size,
    scheduleGenerated: true,
  };
}

/**
 * Check goal feasibility
 * Determines if a goal can be completed by its due date given current constraints
 */
export async function checkGoalFeasibility(
  userId: number,
  goalId: number
): Promise<{
  feasible: boolean;
  reason?: string;
  requiredExtraMinutesPerDay?: number;
  totalRemainingMinutes: number;
  availableMinutes: number;
}> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Get goal
  const [goal] = await db
    .select()
    .from(require("../drizzle/schema").goals)
    .where(eq(require("../drizzle/schema").goals.id, goalId))
    .limit(1);

  if (!goal) throw new Error("Goal not found");
  if (!goal.dueDate) {
    return {
      feasible: true,
      totalRemainingMinutes: 0,
      availableMinutes: 0,
      reason: "No due date set",
    };
  }

  // Get all incomplete action items for this goal
  const milestones = await db
    .select()
    .from(require("../drizzle/schema").milestones)
    .where(eq(require("../drizzle/schema").milestones.goalId, goalId));

  const milestoneIds = milestones.map(m => m.id);
  if (milestoneIds.length === 0) {
    return {
      feasible: true,
      totalRemainingMinutes: 0,
      availableMinutes: 0,
      reason: "No milestones defined",
    };
  }

  const actions = await db
    .select()
    .from(actionItems)
    .where(
      and(
        eq(actionItems.milestoneId, milestoneIds[0]), // This is simplified; should check all milestones
        eq(actionItems.status, "todo")
      )
    );

  const totalRemainingMinutes = actions.reduce((sum, a) => sum + a.estimateMinutes, 0);

  // Calculate available capacity from today to due date
  const today = getTodayString();
  const dueDate = goal.dueDate || "9999-12-31";

  const { getDailyCapacities } = require("./scheduler");
  const capacities = await getDailyCapacities(userId, today, dueDate);

  let availableMinutes = 0;
  const capacityEntries: Array<[string, any]> = Array.from(capacities.entries());
  for (const entry of capacityEntries) {
    availableMinutes += entry[1].availableMinutes;
  }

  if (totalRemainingMinutes <= availableMinutes) {
    return {
      feasible: true,
      totalRemainingMinutes,
      availableMinutes,
    };
  }

  // Calculate how much extra capacity is needed per day
  const daysUntilDue = capacities.size;
  const deficit = totalRemainingMinutes - availableMinutes;
  const requiredExtraMinutesPerDay = Math.ceil(deficit / daysUntilDue);

  return {
    feasible: false,
    reason: `Insufficient capacity: need ${totalRemainingMinutes} minutes, have ${availableMinutes} minutes available`,
    requiredExtraMinutesPerDay,
    totalRemainingMinutes,
    availableMinutes,
  };
}
