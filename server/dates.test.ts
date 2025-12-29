import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { getDb } from "./db";
import { externalItems, goals, milestones, actionItems, scheduledTasks, capacityOverrides } from "../drizzle/schema";
import { eq } from "drizzle-orm";

/**
 * Test suite for date handling across the application
 * Ensures dates are stored and retrieved without timezone shifts
 */

describe("Date Handling Tests", () => {
  let testUserId: number;
  let testGoalId: number;
  let testMilestoneId: number;
  let testActionItemId: number;
  let testExternalItemId: number;

  beforeAll(async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    // Create a test user with unique ID
    const { users } = await import("../drizzle/schema");
    const timestamp = Date.now();
    const [user] = await db.insert(users).values({
      openId: `test-date-user-${timestamp}`,
      name: "Date Test User",
      email: `datetest-${timestamp}@example.com`,
    }).$returningId();
    testUserId = user.id;
  });

  afterAll(async () => {
    const db = await getDb();
    if (!db) return;

    // Clean up test data in correct order (respecting foreign keys)
    const { users } = await import("../drizzle/schema");
    
    // Delete action items first (they reference milestones)
    if (testActionItemId) {
      await db.delete(actionItems).where(eq(actionItems.id, testActionItemId));
    }
    
    // Delete scheduled tasks
    await db.delete(scheduledTasks).where(eq(scheduledTasks.userId, testUserId));
    
    // Delete milestones (they reference goals)
    if (testMilestoneId) {
      await db.delete(milestones).where(eq(milestones.id, testMilestoneId));
    }
    
    // Delete goals
    if (testGoalId) {
      await db.delete(goals).where(eq(goals.id, testGoalId));
    }
    
    // Delete external items and capacity overrides
    await db.delete(externalItems).where(eq(externalItems.userId, testUserId));
    await db.delete(capacityOverrides).where(eq(capacityOverrides.userId, testUserId));
    
    // Finally delete user
    await db.delete(users).where(eq(users.id, testUserId));
  });

  it("should store and retrieve external event dates correctly", async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    const testDate = "2025-12-30"; // December 30, 2025

    // Insert external event with specific date
    const [inserted] = await db.insert(externalItems).values({
      userId: testUserId,
      title: "Test External Event",
      date: testDate,
      durationMinutes: 60,
    }).$returningId();

    testExternalItemId = inserted.id;

    // Retrieve the event
    const [retrieved] = await db
      .select()
      .from(externalItems)
      .where(eq(externalItems.id, testExternalItemId))
      .limit(1);

    // Verify date is exactly what we stored (no timezone shift)
    expect(retrieved.date).toBe(testDate);
  });

  it("should store and retrieve goal due dates correctly", async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    const testDate = "2025-12-31"; // December 31, 2025

    // Insert goal with specific due date
    const [inserted] = await db.insert(goals).values({
      userId: testUserId,
      title: "Test Goal",
      dueDate: testDate,
      status: "active",
      priorityRank: 1,
    }).$returningId();

    testGoalId = inserted.id;

    // Retrieve the goal
    const [retrieved] = await db
      .select()
      .from(goals)
      .where(eq(goals.id, testGoalId))
      .limit(1);

    // Verify date is exactly what we stored
    expect(retrieved.dueDate).toBe(testDate);
  });

  it("should store and retrieve milestone due dates correctly", async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    const testDate = "2025-12-25"; // December 25, 2025

    // Insert milestone with specific due date
    const [inserted] = await db.insert(milestones).values({
      userId: testUserId,
      goalId: testGoalId,
      title: "Test Milestone",
      dueDate: testDate,
      orderIndex: 1,
      status: "not_started",
    }).$returningId();

    testMilestoneId = inserted.id;

    // Retrieve the milestone
    const [retrieved] = await db
      .select()
      .from(milestones)
      .where(eq(milestones.id, testMilestoneId))
      .limit(1);

    // Verify date is exactly what we stored
    expect(retrieved.dueDate).toBe(testDate);
  });

  it("should store and retrieve action item due dates correctly", async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    const testDate = "2025-12-20"; // December 20, 2025

    // Insert action item with specific due date
    const [inserted] = await db.insert(actionItems).values({
      milestoneId: testMilestoneId,
      title: "Test Action Item",
      dueDate: testDate,
      estimateMinutes: 30,
      priority: "medium",
      status: "todo",
    }).$returningId();

    testActionItemId = inserted.id;

    // Retrieve the action item
    const [retrieved] = await db
      .select()
      .from(actionItems)
      .where(eq(actionItems.id, testActionItemId))
      .limit(1);

    // Verify date is exactly what we stored
    expect(retrieved.dueDate).toBe(testDate);
  });

  it("should store and retrieve scheduled task dates correctly", async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    const testDate = "2025-12-29"; // December 29, 2025

    // Insert scheduled task with specific date
    await db.insert(scheduledTasks).values({
      userId: testUserId,
      date: testDate,
      actionItemId: testActionItemId,
      titleSnapshot: "Test Scheduled Task",
      plannedMinutes: 30,
      source: "goal",
      orderIndex: 0,
    });

    // Retrieve the scheduled task
    const [retrieved] = await db
      .select()
      .from(scheduledTasks)
      .where(eq(scheduledTasks.date, testDate))
      .limit(1);

    // Verify date is exactly what we stored
    expect(retrieved.date).toBe(testDate);
  });

  it("should store and retrieve capacity override dates correctly", async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    const testDate = "2025-12-28"; // December 28, 2025

    // Insert capacity override with specific date
    await db.insert(capacityOverrides).values({
      userId: testUserId,
      date: testDate,
      capacityMinutes: 240,
    });

    // Retrieve the capacity override
    const [retrieved] = await db
      .select()
      .from(capacityOverrides)
      .where(eq(capacityOverrides.date, testDate))
      .limit(1);

    // Verify date is exactly what we stored
    expect(retrieved.date).toBe(testDate);
  });

  it("should handle date comparisons correctly", async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    // Query external items for a specific date
    const testDate = "2025-12-30";
    const results = await db
      .select()
      .from(externalItems)
      .where(eq(externalItems.date, testDate));

    // Should find the event we created earlier
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].date).toBe(testDate);
  });

  it("should handle date range queries correctly", async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    const { gte, lte, and } = await import("drizzle-orm");

    // Query external items in a date range
    const startDate = "2025-12-28";
    const endDate = "2025-12-31";
    
    const results = await db
      .select()
      .from(externalItems)
      .where(
        and(
          eq(externalItems.userId, testUserId),
          gte(externalItems.date, startDate),
          lte(externalItems.date, endDate)
        )
      );

    // Should find events in the range
    expect(results.length).toBeGreaterThan(0);
    
    // All results should be within the range
    results.forEach(item => {
      expect(item.date >= startDate).toBe(true);
      expect(item.date <= endDate).toBe(true);
    });
  });
});
