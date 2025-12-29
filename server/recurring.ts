import { addDays, addMonths, isBefore, isAfter, startOfDay, format } from "date-fns";
import * as db from "./db";
import { InsertExternalItem } from "../drizzle/schema";

/**
 * Generate recurring event instances based on recurrence pattern
 * @param parentEvent - The original event with recurrence settings
 * @param maxDate - Maximum date to generate events until (defaults to 1 year from now)
 * @returns Array of generated event instances
 */
export async function generateRecurringEvents(
  parentEvent: InsertExternalItem & { id?: number },
  maxDate?: Date
): Promise<void> {
  if (!parentEvent.id) {
    throw new Error("Parent event must have an ID");
  }

  if (parentEvent.recurrenceType === "none") {
    return; // No recurrence, nothing to generate
  }

  const startDate = new Date(parentEvent.date);
  const endDate = parentEvent.recurrenceEndDate 
    ? new Date(parentEvent.recurrenceEndDate)
    : maxDate || addMonths(startDate, 12); // Default to 1 year

  const events: InsertExternalItem[] = [];
  let currentDate = startDate;

  // Generate recurring instances
  while (isBefore(currentDate, endDate) || currentDate.getTime() === endDate.getTime()) {
    // Skip the first date (it's the parent event itself)
    if (currentDate.getTime() !== startDate.getTime()) {
      events.push({
        userId: parentEvent.userId,
        title: parentEvent.title,
        date: format(currentDate, 'yyyy-MM-dd'), // Convert Date to string (YYYY-MM-DD)
        durationMinutes: parentEvent.durationMinutes || 60,
        startTime: parentEvent.startTime || null,
        endTime: parentEvent.endTime || null,
        notes: parentEvent.notes || null,
        recurrenceType: "none", // Child events don't have recurrence
        recurrenceEndDate: null,
        parentEventId: parentEvent.id,
      });
    }

    // Calculate next occurrence
    switch (parentEvent.recurrenceType) {
      case "daily":
        currentDate = addDays(currentDate, 1);
        break;
      case "weekly":
        currentDate = addDays(currentDate, 7);
        break;
      case "monthly":
        currentDate = addMonths(currentDate, 1);
        break;
      default:
        throw new Error(`Unknown recurrence type: ${parentEvent.recurrenceType}`);
    }
  }

  // Create all recurring instances in the database
  for (const event of events) {
    await db.createExternalItem(event);
  }
}

/**
 * Delete all recurring instances of a parent event
 * @param parentEventId - ID of the parent event
 */
export async function deleteRecurringInstances(parentEventId: number): Promise<void> {
  const db_instance = await db.getDb();
  if (!db_instance) throw new Error("Database not available");

  const { externalItems } = await import("../drizzle/schema");
  const { eq } = await import("drizzle-orm");

  await db_instance.delete(externalItems).where(eq(externalItems.parentEventId, parentEventId));
}

/**
 * Update all recurring instances when parent event is modified
 * @param parentEvent - The updated parent event
 */
export async function updateRecurringInstances(
  parentEvent: InsertExternalItem & { id: number }
): Promise<void> {
  // Delete existing instances
  await deleteRecurringInstances(parentEvent.id);

  // Regenerate instances with new settings
  if (parentEvent.recurrenceType !== "none") {
    await generateRecurringEvents(parentEvent);
  }
}
