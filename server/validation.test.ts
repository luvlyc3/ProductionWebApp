import { describe, expect, it } from "vitest";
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

describe("Authentication", () => {
  it("should return user info for authenticated user", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);

    const user = await caller.auth.me();
    expect(user).toBeDefined();
    expect(user?.id).toBe(1);
    expect(user?.email).toBe("test1@example.com");
  });

  it("should return null for unauthenticated user", async () => {
    const ctx: TrpcContext = {
      user: null,
      req: {
        protocol: "https",
        headers: {},
      } as TrpcContext["req"],
      res: {
        clearCookie: () => {},
      } as TrpcContext["res"],
    };

    const caller = appRouter.createCaller(ctx);
    const user = await caller.auth.me();
    expect(user).toBeNull();
  });
});

describe("Goal Validation", () => {
  it("should reject active goal without due date", async () => {
    const ctx = createTestContext(8001);
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.goals.create({
        title: "Active Goal Without Due Date",
        status: "active",
      })
    ).rejects.toThrow("Active goals require a due date");
  });

  it("should accept inbox goal without due date", async () => {
    const ctx = createTestContext(8002);
    const caller = appRouter.createCaller(ctx);

    const goal = await caller.goals.create({
      title: "Inbox Goal",
      status: "inbox",
    });

    expect(goal).toBeDefined();
    expect(goal.status).toBe("inbox");
  });

  it("should enforce max 4 active goals limit", async () => {
    const ctx = createTestContext(8003);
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
});

describe("Action Item Validation", () => {
  it("should require positive time estimate", async () => {
    const ctx = createTestContext(8004);
    const caller = appRouter.createCaller(ctx);

    const goal = await caller.goals.create({
      title: "Test Goal",
      status: "inbox",
    });

    const milestone = await caller.milestones.create({
      goalId: goal.id,
      title: "Test Milestone",
    });

    // Should reject zero or negative estimates
    await expect(
      caller.actionItems.create({
        milestoneId: milestone.id,
        title: "Invalid Task",
        estimateMinutes: 0,
      })
    ).rejects.toThrow();
  });

  it("should accept valid action item", async () => {
    const ctx = createTestContext(8005);
    const caller = appRouter.createCaller(ctx);

    const goal = await caller.goals.create({
      title: "Test Goal",
      status: "inbox",
    });

    const milestone = await caller.milestones.create({
      goalId: goal.id,
      title: "Test Milestone",
    });

    const actionItem = await caller.actionItems.create({
      milestoneId: milestone.id,
      title: "Valid Task",
      estimateMinutes: 60,
      priority: "high",
    });

    expect(actionItem).toBeDefined();
    expect(actionItem.estimateMinutes).toBe(60);
    expect(actionItem.priority).toBe("high");
  });
});

describe("User Settings", () => {
  it("should update scheduling mode", async () => {
    const ctx = createTestContext(8006);
    const caller = appRouter.createCaller(ctx);

    await caller.user.updateSettings({
      schedulingMode: "timeblocking",
    });

    const settings = await caller.user.getSettings();
    expect(settings.schedulingMode).toBe("timeblocking");
  });

  it("should update capacity settings", async () => {
    const ctx = createTestContext(8007);
    const caller = appRouter.createCaller(ctx);

    await caller.user.updateSettings({
      defaultCapacityMinutes: 480,
    });

    const settings = await caller.user.getSettings();
    expect(settings.defaultCapacityMinutes).toBe(480);
  });
});
