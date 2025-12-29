import { getDb } from "./db";
import { toDateString } from "./dateUtils";
import { users, capacityOverrides, externalItems, scheduledTasks } from "../drizzle/schema";
import { eq, and, gte, lte } from "drizzle-orm";

export interface DayCapacity {
  date: string;
  dayOfWeek: string;
  availableMinutes: number;
  scheduledMinutes: number;
  externalMinutes: number;
  utilizationPercent: number;
  status: "under" | "near" | "over"; // <80%, 80-100%, >100%
}

/**
 * Calculate capacity utilization for a week
 * @param userId User ID
 * @param startDate Start of week (YYYY-MM-DD)
 * @param endDate End of week (YYYY-MM-DD)
 */
export async function calculateWeeklyCapacity(
  userId: number,
  startDate: string,
  endDate: string
): Promise<DayCapacity[]> {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  // Get user's default daily capacity
  const userResult = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  const defaultCapacity = userResult[0]?.defaultCapacityMinutes || 480; // Default 8 hours

  // Get capacity overrides for the week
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

  const overrideMap = new Map<string, number>();
  overrides.forEach((override) => {
    const dateStr = toDateString(override.date);
    overrideMap.set(dateStr, override.capacityMinutes);
  });

  // Get external events for the week
  const external = await db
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
  external.forEach((item) => {
    const dateStr = toDateString(item.date);
    const current = externalMap.get(dateStr) || 0;
    externalMap.set(dateStr, current + item.durationMinutes);
  });

  // Get scheduled tasks for the week
  const scheduled = await db
    .select()
    .from(scheduledTasks)
    .where(
      and(
        eq(scheduledTasks.userId, userId),
        gte(scheduledTasks.date, startDate),
        lte(scheduledTasks.date, endDate)
      )
    );

  const scheduledMap = new Map<string, number>();
  scheduled.forEach((item) => {
    const dateStr = toDateString(item.date);
    const current = scheduledMap.get(dateStr) || 0;
    scheduledMap.set(dateStr, current + item.plannedMinutes);
  });

  // Generate day-by-day capacity data
  const result: DayCapacity[] = [];
  const start = new Date(startDate);
  const end = new Date(endDate);

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dateStr = d.toISOString().split("T")[0];
    const dayOfWeek = d.toLocaleDateString("en-US", { weekday: "short" });

    // Calculate available capacity
    const baseCapacity = overrideMap.get(dateStr) ?? defaultCapacity;
    const externalMinutes = externalMap.get(dateStr) || 0;
    const availableMinutes = Math.max(0, baseCapacity - externalMinutes);

    // Get scheduled time
    const scheduledMinutes = scheduledMap.get(dateStr) || 0;

    // Calculate utilization
    const utilizationPercent = availableMinutes > 0 
      ? Math.round((scheduledMinutes / availableMinutes) * 100)
      : 0;

    // Determine status
    let status: "under" | "near" | "over";
    if (utilizationPercent > 100) {
      status = "over";
    } else if (utilizationPercent >= 80) {
      status = "near";
    } else {
      status = "under";
    }

    result.push({
      date: dateStr,
      dayOfWeek,
      availableMinutes,
      scheduledMinutes,
      externalMinutes,
      utilizationPercent,
      status,
    });
  }

  return result;
}
