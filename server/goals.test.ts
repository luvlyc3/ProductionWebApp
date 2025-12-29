import { describe, expect, it, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createTestContext(userId: number = 1): TrpcContext {
  const user: AuthenticatedUser = {
    id: userId,
    openId: `test-user-${userId}`,
    email: `test${userId}@example.com`,
    name: `Test User ${userId}`,
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };
}

describe("Goal Management", () => {
  it("should create a goal in inbox", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);

    const goal = await caller.goals.create({
      title: "Test Goal",
      description: "This is a test goal",
      status: "inbox",
    });

    expect(goal).toBeDefined();
    expect(goal.id).toBeGreaterThan(0);
  });

  it("should enforce max 4 active goals", async () => {
    const ctx = createTestContext(999); // Use unique user ID
    const caller = appRouter.createCaller(ctx);

    // Create 4 active goals
    for (let i = 0; i < 4; i++) {
      await caller.goals.create({
        title: `Active Goal ${i + 1}`,
        status: "active",
        dueDate: "2025-12-31",
      });
    }

    // Try to create 5th active goal
    await expect(
      caller.goals.create({
        title: "Fifth Active Goal",
        status: "active",
        dueDate: "2025-12-31",
      })
    ).rejects.toThrow("Maximum 4 active goals allowed");
  });

  it("should require due date for active goals", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.goals.create({
        title: "Active Goal Without Due Date",
        status: "active",
      })
    ).rejects.toThrow("Active goals require a due date");
  });

  it("should list goals by status", async () => {
    const ctx = createTestContext(998);
    const caller = appRouter.createCaller(ctx);

    // Create goals with different statuses
    await caller.goals.create({
      title: "Inbox Goal",
      status: "inbox",
    });

    await caller.goals.create({
      title: "Active Goal",
      status: "active",
      dueDate: "2025-12-31",
    });

    const inboxGoals = await caller.goals.list({ status: "inbox" });
    const activeGoals = await caller.goals.list({ status: "active" });

    expect(inboxGoals.length).toBeGreaterThanOrEqual(1);
    expect(activeGoals.length).toBeGreaterThanOrEqual(1);
    expect(inboxGoals.every(g => g.status === "inbox")).toBe(true);
    expect(activeGoals.every(g => g.status === "active")).toBe(true);
  });
});

describe("Milestone Management", () => {
  it("should create milestone for a goal", async () => {
    const ctx = createTestContext(997);
    const caller = appRouter.createCaller(ctx);

    const goal = await caller.goals.create({
      title: "Goal with Milestones",
      status: "inbox",
    });

    const milestone = await caller.milestones.create({
      goalId: goal.id,
      title: "First Milestone",
      description: "Complete the first phase",
    });

    expect(milestone).toBeDefined();
    expect(milestone.id).toBeGreaterThan(0);
    expect(milestone.goalId).toBe(goal.id);
  });

  it("should list milestones for a goal", async () => {
    const ctx = createTestContext(996);
    const caller = appRouter.createCaller(ctx);

    const goal = await caller.goals.create({
      title: "Goal for Milestone List Test",
      status: "inbox",
    });

    await caller.milestones.create({
      goalId: goal.id,
      title: "Milestone 1",
    });

    await caller.milestones.create({
      goalId: goal.id,
      title: "Milestone 2",
    });

    const milestones = await caller.milestones.listByGoal({ goalId: goal.id });
    expect(milestones.length).toBe(2);
  });
});

describe("Action Item Management", () => {
  it("should create action item with time estimate", async () => {
    const ctx = createTestContext(995);
    const caller = appRouter.createCaller(ctx);

    const goal = await caller.goals.create({
      title: "Goal for Action Items",
      status: "inbox",
    });

    const milestone = await caller.milestones.create({
      goalId: goal.id,
      title: "Milestone for Actions",
    });

    const actionItem = await caller.actionItems.create({
      milestoneId: milestone.id,
      title: "Write unit tests",
      estimateMinutes: 120,
      priority: "high",
    });

    expect(actionItem).toBeDefined();
    expect(actionItem.estimateMinutes).toBe(120);
    expect(actionItem.priority).toBe("high");
  });

  it("should list action items by milestone", async () => {
    const ctx = createTestContext(994);
    const caller = appRouter.createCaller(ctx);

    const goal = await caller.goals.create({
      title: "Goal for Action List Test",
      status: "inbox",
    });

    const milestone = await caller.milestones.create({
      goalId: goal.id,
      title: "Milestone for Action List",
    });

    await caller.actionItems.create({
      milestoneId: milestone.id,
      title: "Task 1",
      estimateMinutes: 60,
    });

    await caller.actionItems.create({
      milestoneId: milestone.id,
      title: "Task 2",
      estimateMinutes: 90,
    });

    const actions = await caller.actionItems.listByMilestone({
      milestoneId: milestone.id,
    });

    expect(actions.length).toBe(2);
    expect(actions.reduce((sum, a) => sum + a.estimateMinutes, 0)).toBe(150);
  });
});

describe("User Settings", () => {
  it("should update user settings", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);

    await caller.user.updateSettings({
      defaultCapacityMinutes: 480,
      schedulingMode: "timeblocking",
      workdayStartTime: "08:00",
      workdayEndTime: "18:00",
    });

    const settings = await caller.user.getSettings();
    expect(settings.defaultCapacityMinutes).toBe(480);
    expect(settings.schedulingMode).toBe("timeblocking");
  });
});

describe("External Events", () => {
  it("should create external event", async () => {
    const ctx = createTestContext(993);
    const caller = appRouter.createCaller(ctx);

    const event = await caller.externalItems.create({
      title: "Team Meeting",
      date: "2025-12-30",
      durationMinutes: 60,
      startTime: "10:00",
      endTime: "11:00",
    });

    expect(event).toBeDefined();
    expect(event.durationMinutes).toBe(60);
  });

  it("should list external events in date range", async () => {
    const ctx = createTestContext(992);
    const caller = appRouter.createCaller(ctx);

    await caller.externalItems.create({
      title: "Meeting 1",
      date: "2025-12-30",
      durationMinutes: 60,
    });

    await caller.externalItems.create({
      title: "Meeting 2",
      date: "2025-12-31",
      durationMinutes: 90,
    });

    const events = await caller.externalItems.list({
      startDate: "2025-12-30",
      endDate: "2025-12-31",
    });

    expect(events.length).toBeGreaterThanOrEqual(2);
  });
});
