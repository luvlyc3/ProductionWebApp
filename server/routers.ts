import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { generateSchedule, saveSchedule } from "./scheduler";
import { rescheduleIncompleteTasksForDate, performDailyReschedule, checkGoalFeasibility } from "./reschedule";
import { calculateWeeklyCapacity } from "./weeklyCapacity";


export const appRouter = router({
  system: systemRouter,
  
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ============================================================================
  // USER SETTINGS
  // ============================================================================
  
  user: router({
    getSettings: protectedProcedure.query(async ({ ctx }) => {
      return ctx.user;
    }),
    
    updateSettings: protectedProcedure
      .input(z.object({
        defaultCapacityMinutes: z.number().min(0).optional(),
        schedulingMode: z.enum(["flexible", "timeblocking"]).optional(),
        workdayStartTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        workdayEndTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        bufferMinutes: z.number().min(0).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        await db.updateUserSettings(ctx.user.id, input);
        return { success: true };
      }),
  }),

  // ============================================================================
  // GOALS
  // ============================================================================
  
  goals: router({
    list: protectedProcedure
      .input(z.object({
        status: z.enum(["inbox", "active", "inactive", "archived"]).optional(),
      }).optional())
      .query(async ({ ctx, input }) => {
        return db.getGoalsByUser(ctx.user.id, input?.status);
      }),
    
    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        const goal = await db.getGoalById(input.id);
        if (!goal || goal.userId !== ctx.user.id) {
          throw new Error("Goal not found");
        }
        return goal;
      }),
    
    create: protectedProcedure
      .input(z.object({
        title: z.string().min(1).max(255),
        description: z.string().optional(),
        status: z.enum(["inbox", "active", "inactive", "archived"]).default("inbox"),
        priorityRank: z.number().default(0),
        dueDate: z.string().optional(), // YYYY-MM-DD
      }))
      .mutation(async ({ ctx, input }) => {
        // Check active goal limit if setting to active
        if (input.status === "active") {
          const activeCount = await db.countActiveGoals(ctx.user.id);
          if (activeCount >= 4) {
            throw new Error("Maximum 4 active goals allowed. Please deactivate a goal first.");
          }
          if (!input.dueDate) {
            throw new Error("Active goals require a due date");
          }
        }
        
        return db.createGoal({
          userId: ctx.user.id,
          title: input.title,
          description: input.description || null,
          status: input.status,
          priorityRank: input.priorityRank,
          dueDate: input.dueDate ? input.dueDate : null,
        });
      }),
    
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        title: z.string().min(1).max(255).optional(),
        description: z.string().optional(),
        status: z.enum(["inbox", "active", "inactive", "archived"]).optional(),
        priorityRank: z.number().optional(),
        dueDate: z.string().optional(), // YYYY-MM-DD
      }))
      .mutation(async ({ ctx, input }) => {
        const goal = await db.getGoalById(input.id);
        if (!goal || goal.userId !== ctx.user.id) {
          throw new Error("Goal not found");
        }
        
        // Check active goal limit if changing to active
        if (input.status === "active" && goal.status !== "active") {
          const activeCount = await db.countActiveGoals(ctx.user.id);
          if (activeCount >= 4) {
            throw new Error("Maximum 4 active goals allowed. Please deactivate a goal first.");
          }
        }
        
        // Validate due date for active goals
        if (input.status === "active" || (goal.status === "active" && input.status === undefined)) {
          const finalDueDate = input.dueDate !== undefined ? input.dueDate : goal.dueDate;
          if (!finalDueDate) {
            throw new Error("Active goals require a due date");
          }
        }
        
        const updates: any = {};
        if (input.title !== undefined) updates.title = input.title;
        if (input.description !== undefined) updates.description = input.description;
        if (input.status !== undefined) updates.status = input.status;
        if (input.priorityRank !== undefined) updates.priorityRank = input.priorityRank;
        if (input.dueDate !== undefined) updates.dueDate = input.dueDate;
        
        await db.updateGoal(input.id, updates);
        return { success: true };
      }),
    
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const goal = await db.getGoalById(input.id);
        if (!goal || goal.userId !== ctx.user.id) {
          throw new Error("Goal not found");
        }
        
        await db.deleteGoal(input.id);
        return { success: true };
      }),
  }),

  // ============================================================================
  // MILESTONES
  // ============================================================================
  
  milestones: router({
    listByGoal: protectedProcedure
      .input(z.object({ goalId: z.number() }))
      .query(async ({ ctx, input }) => {
        const goal = await db.getGoalById(input.goalId);
        if (!goal || goal.userId !== ctx.user.id) {
          throw new Error("Goal not found");
        }
        return db.getMilestonesByGoal(input.goalId);
      }),
    
    create: protectedProcedure
      .input(z.object({
        goalId: z.number(),
        title: z.string().min(1).max(255),
        description: z.string().optional(),
        orderIndex: z.number().default(0),
        dueDate: z.string().optional(), // YYYY-MM-DD
      }))
      .mutation(async ({ ctx, input }) => {
        const goal = await db.getGoalById(input.goalId);
        if (!goal || goal.userId !== ctx.user.id) {
          throw new Error("Goal not found");
        }
        
        return db.createMilestone({
          goalId: input.goalId,
          title: input.title,
          description: input.description || null,
          orderIndex: input.orderIndex,
          dueDate: input.dueDate ? input.dueDate : null,
          status: "not_started",
        });
      }),
    
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        title: z.string().min(1).max(255).optional(),
        description: z.string().optional(),
        orderIndex: z.number().optional(),
        dueDate: z.string().optional(),
        status: z.enum(["not_started", "in_progress", "complete"]).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const milestone = await db.getMilestoneById(input.id);
        if (!milestone) throw new Error("Milestone not found");
        
        const goal = await db.getGoalById(milestone.goalId);
        if (!goal || goal.userId !== ctx.user.id) {
          throw new Error("Unauthorized");
        }
        
        const updates: any = {};
        if (input.title !== undefined) updates.title = input.title;
        if (input.description !== undefined) updates.description = input.description;
        if (input.orderIndex !== undefined) updates.orderIndex = input.orderIndex;
        if (input.dueDate !== undefined) updates.dueDate = input.dueDate;
        if (input.status !== undefined) updates.status = input.status;
        
        await db.updateMilestone(input.id, updates);
        return { success: true };
      }),
    
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const milestone = await db.getMilestoneById(input.id);
        if (!milestone) throw new Error("Milestone not found");
        
        const goal = await db.getGoalById(milestone.goalId);
        if (!goal || goal.userId !== ctx.user.id) {
          throw new Error("Unauthorized");
        }
        
        await db.deleteMilestone(input.id);
        return { success: true };
      }),
  }),

  // ============================================================================
  // ACTION ITEMS
  // ============================================================================
  
  actionItems: router({
    listByMilestone: protectedProcedure
      .input(z.object({ milestoneId: z.number() }))
      .query(async ({ ctx, input }) => {
        const milestone = await db.getMilestoneById(input.milestoneId);
        if (!milestone) throw new Error("Milestone not found");
        
        const goal = await db.getGoalById(milestone.goalId);
        if (!goal || goal.userId !== ctx.user.id) {
          throw new Error("Unauthorized");
        }
        
        return db.getActionItemsByMilestone(input.milestoneId);
      }),
    
    create: protectedProcedure
      .input(z.object({
        milestoneId: z.number(),
        title: z.string().min(1).max(255),
        notes: z.string().optional(),
        estimateMinutes: z.number().min(1),
        priority: z.enum(["low", "medium", "high"]).default("medium"),
        dueDate: z.string().optional(), // YYYY-MM-DD
      }))
      .mutation(async ({ ctx, input }) => {
        const milestone = await db.getMilestoneById(input.milestoneId);
        if (!milestone) throw new Error("Milestone not found");
        
        const goal = await db.getGoalById(milestone.goalId);
        if (!goal || goal.userId !== ctx.user.id) {
          throw new Error("Unauthorized");
        }
        
        return db.createActionItem({
          milestoneId: input.milestoneId,
          title: input.title,
          notes: input.notes || null,
          estimateMinutes: input.estimateMinutes,
          priority: input.priority,
          dueDate: input.dueDate ? input.dueDate : null,
          status: "todo",
        });
      }),
    
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        title: z.string().min(1).max(255).optional(),
        notes: z.string().optional(),
        estimateMinutes: z.number().min(1).optional(),
        priority: z.enum(["low", "medium", "high"]).optional(),
        dueDate: z.string().optional(),
        status: z.enum(["todo", "scheduled", "done"]).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const actionItem = await db.getActionItemById(input.id);
        if (!actionItem) throw new Error("Action item not found");
        
        const milestone = await db.getMilestoneById(actionItem.milestoneId);
        if (!milestone) throw new Error("Milestone not found");
        
        const goal = await db.getGoalById(milestone.goalId);
        if (!goal || goal.userId !== ctx.user.id) {
          throw new Error("Unauthorized");
        }
        
        const updates: any = {};
        if (input.title !== undefined) updates.title = input.title;
        if (input.notes !== undefined) updates.notes = input.notes;
        if (input.estimateMinutes !== undefined) updates.estimateMinutes = input.estimateMinutes;
        if (input.priority !== undefined) updates.priority = input.priority;
        if (input.dueDate !== undefined) updates.dueDate = input.dueDate;
        if (input.status !== undefined) updates.status = input.status;
        
        await db.updateActionItem(input.id, updates);
        return { success: true };
      }),
    
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const actionItem = await db.getActionItemById(input.id);
        if (!actionItem) throw new Error("Action item not found");
        
        const milestone = await db.getMilestoneById(actionItem.milestoneId);
        if (!milestone) throw new Error("Milestone not found");
        
        const goal = await db.getGoalById(milestone.goalId);
        if (!goal || goal.userId !== ctx.user.id) {
          throw new Error("Unauthorized");
        }
        
        await db.deleteActionItem(input.id);
        return { success: true };
      }),
  }),

  // ============================================================================
  // EXTERNAL ITEMS
  // ============================================================================
  
  externalItems: router({
    list: protectedProcedure
      .input(z.object({
        startDate: z.string().optional(),
        endDate: z.string().optional(),
      }).optional())
      .output(z.array(z.object({
        id: z.number(),
        userId: z.number(),
        title: z.string(),
        date: z.string(), // Force string type to prevent Superjson Date conversion
        durationMinutes: z.number(),
        startTime: z.string().nullable(),
        endTime: z.string().nullable(),
        notes: z.string().nullable(),
        recurrenceType: z.enum(["none", "daily", "weekly", "monthly"]),
        recurrenceEndDate: z.string().nullable(),
        parentEventId: z.number().nullable(),
        completed: z.number(),
        createdAt: z.date(),
      })))
      .query(async ({ ctx, input }) => {
        const items = await db.getExternalItemsByUser(ctx.user.id, input?.startDate, input?.endDate);
        // Ensure date is always a string
        return items.map(item => ({
          ...item,
          date: typeof item.date === 'string' ? item.date : String(item.date),
        }));
      }),
    
    create: protectedProcedure
      .input(z.object({
        title: z.string().min(1).max(255),
        date: z.string(), // YYYY-MM-DD
        durationMinutes: z.number().min(1).default(60),
        startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        notes: z.string().optional(),
        recurrenceType: z.enum(["none", "daily", "weekly", "monthly"]).default("none"),
        recurrenceEndDate: z.string().optional(), // YYYY-MM-DD
      }))
      .mutation(async ({ ctx, input }) => {
        const { generateRecurringEvents } = await import("./recurring");
        
        const parentEvent = await db.createExternalItem({
          userId: ctx.user.id,
          title: input.title,
          date: input.date,
          durationMinutes: input.durationMinutes,
          startTime: input.startTime || null,
          endTime: input.endTime || null,
          notes: input.notes || null,
          recurrenceType: input.recurrenceType,
          recurrenceEndDate: input.recurrenceEndDate || null,
          parentEventId: null,
        });
        
        // Generate recurring instances if needed
        if (input.recurrenceType !== "none") {
          await generateRecurringEvents(parentEvent);
        }
        
        return parentEvent;
      }),
    
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        title: z.string().min(1).max(255).optional(),
        date: z.string().optional(),
        durationMinutes: z.number().min(1).optional(),
        startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        notes: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const item = await db.getExternalItemsByUser(ctx.user.id);
        const existing = item.find(i => i.id === input.id);
        if (!existing) throw new Error("External item not found");
        
        const updates: any = {};
        if (input.title !== undefined) updates.title = input.title;
        if (input.date !== undefined) updates.date = input.date;
        if (input.durationMinutes !== undefined) updates.durationMinutes = input.durationMinutes;
        if (input.startTime !== undefined) updates.startTime = input.startTime;
        if (input.endTime !== undefined) updates.endTime = input.endTime;
        if (input.notes !== undefined) updates.notes = input.notes;
        
        await db.updateExternalItem(input.id, updates);
        return { success: true };
      }),
    
    toggleComplete: protectedProcedure
      .input(z.object({ 
        id: z.number(),
        completed: z.number().min(0).max(1), // 0 = not completed, 1 = completed
      }))
      .mutation(async ({ ctx, input }) => {
        const item = await db.getExternalItemsByUser(ctx.user.id);
        const existing = item.find(i => i.id === input.id);
        if (!existing) throw new Error("External item not found");
        
        await db.updateExternalItem(input.id, { completed: input.completed });
        return { success: true };
      }),
    
    delete: protectedProcedure
      .input(z.object({ 
        id: z.number(),
        deleteRecurring: z.boolean().default(false), // If true, delete all recurring instances
      }))
      .mutation(async ({ ctx, input }) => {
        const item = await db.getExternalItemsByUser(ctx.user.id);
        const existing = item.find(i => i.id === input.id);
        if (!existing) throw new Error("External item not found");
        
        // If this is a parent event with recurrence, delete all instances
        if (input.deleteRecurring && existing.recurrenceType !== "none") {
          const { deleteRecurringInstances } = await import("./recurring");
          await deleteRecurringInstances(input.id);
        }
        
        await db.deleteExternalItem(input.id);
        return { success: true };
      }),
  }),

  // ============================================================================
  // CAPACITY OVERRIDES
  // ============================================================================
  
  capacity: router({
    listOverrides: protectedProcedure
      .input(z.object({
        startDate: z.string().optional(),
        endDate: z.string().optional(),
      }).optional())
      .query(async ({ ctx, input }) => {
        return db.getCapacityOverrides(ctx.user.id, input?.startDate, input?.endDate);
      }),
    
    setOverride: protectedProcedure
      .input(z.object({
        date: z.string(), // YYYY-MM-DD
        capacityMinutes: z.number().min(0),
      }))
      .mutation(async ({ ctx, input }) => {
        await db.setCapacityOverride({
          userId: ctx.user.id,
          date: input.date,
          capacityMinutes: input.capacityMinutes,
        });
        return { success: true };
      }),
    
    deleteOverride: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const overrides = await db.getCapacityOverrides(ctx.user.id);
        const existing = overrides.find(o => o.id === input.id);
        if (!existing) throw new Error("Capacity override not found");
        
        await db.deleteCapacityOverride(input.id);
        return { success: true };
      }),
  }),

  // ============================================================================
  // SCHEDULING
  // ============================================================================
  
  schedule: router({
    generate: protectedProcedure
      .input(z.object({
        startDate: z.string().optional(), // YYYY-MM-DD, defaults to today
        days: z.number().min(1).max(30).default(7), // Number of days to schedule
      }).optional())
      .mutation(async ({ ctx, input }) => {
        const user = await db.getUserById(ctx.user.id);
        if (!user) throw new Error("User not found");
        
        const today = new Date().toISOString().split("T")[0];
        const startDate = input?.startDate || today;
        
        const start = new Date(startDate);
        const end = new Date(start);
        end.setDate(end.getDate() + (input?.days || 7) - 1);
        const endDate = end.toISOString().split("T")[0];
        
        const result = await generateSchedule({
          userId: ctx.user.id,
          startDate,
          endDate,
          mode: user.schedulingMode,
        });
        
        await saveSchedule(ctx.user.id, result);
        
        return result;
      }),
    
    getTasks: protectedProcedure
      .input(z.object({
        startDate: z.string().optional(),
        endDate: z.string().optional(),
      }).optional())
      .query(async ({ ctx, input }) => {
        return db.getScheduledTasks(ctx.user.id, input?.startDate, input?.endDate);
      }),
    
    markComplete: protectedProcedure
      .input(z.object({ taskId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const tasks = await db.getScheduledTasks(ctx.user.id);
        const task = tasks.find(t => t.id === input.taskId);
        if (!task) throw new Error("Task not found");
        
        await db.markTaskComplete(input.taskId);
        return { success: true };
      }),
    
    getLogs: protectedProcedure
      .input(z.object({
        startDate: z.string().optional(),
        endDate: z.string().optional(),
      }).optional())
      .query(async ({ ctx, input }) => {
        return db.getSchedulingLogs(ctx.user.id, input?.startDate, input?.endDate);
      }),
    
    rescheduleDate: protectedProcedure
      .input(z.object({ date: z.string() }))
      .mutation(async ({ ctx, input }) => {
        return rescheduleIncompleteTasksForDate(ctx.user.id, input.date);
      }),
    
    performDailyReschedule: protectedProcedure
      .mutation(async ({ ctx }) => {
        return performDailyReschedule(ctx.user.id);
      }),
    
    checkFeasibility: protectedProcedure
      .input(z.object({ goalId: z.number() }))
      .query(async ({ ctx, input }) => {
        return checkGoalFeasibility(ctx.user.id, input.goalId);
      }),
    
    weeklyCapacity: protectedProcedure
      .input(z.object({
        startDate: z.string(), // YYYY-MM-DD
        endDate: z.string(), // YYYY-MM-DD
      }))
      .query(async ({ ctx, input }) => {
        return calculateWeeklyCapacity(ctx.user.id, input.startDate, input.endDate);
      }),
  }),

  // ============================================================================
  // DAILY REVIEWS
  // ============================================================================
  
  reviews: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return db.getDailyReviews(ctx.user.id);
    }),
    
    create: protectedProcedure
      .input(z.object({
        date: z.string(), // YYYY-MM-DD
        notes: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        return db.createDailyReview({
          userId: ctx.user.id,
          date: input.date,
          notes: input.notes || null,
        });
      }),
  }),

  // ============================================================================
  // DASHBOARD & ANALYTICS
  // ============================================================================
  
  dashboard: router({
    goalStatistics: protectedProcedure
      .query(async ({ ctx }) => {
        return db.getGoalStatistics(ctx.user.id);
      }),
    
    milestoneStatistics: protectedProcedure
      .query(async ({ ctx }) => {
        return db.getMilestoneStatistics(ctx.user.id);
      }),
    
    completedTasksHistory: protectedProcedure
      .input(z.object({
        limit: z.number().min(1).max(100).default(50),
        offset: z.number().min(0).default(0),
        startDate: z.string().optional(),
        endDate: z.string().optional(),
      }).optional())
      .query(async ({ ctx, input }) => {
        return db.getCompletedTasksHistory(
          ctx.user.id,
          input?.limit || 50,
          input?.offset || 0,
          input?.startDate,
          input?.endDate
        );
      }),
    
    dailyProductivityMetrics: protectedProcedure
      .input(z.object({
        startDate: z.string(),
        endDate: z.string(),
      }))
      .query(async ({ ctx, input }) => {
        return db.getDailyProductivityMetrics(
          ctx.user.id,
          input.startDate,
          input.endDate
        );
      }),
    
    goalHealthIndicators: protectedProcedure
      .query(async ({ ctx }) => {
        return db.getGoalHealthIndicators(ctx.user.id);
      }),
    
    completedGoals: protectedProcedure
      .query(async ({ ctx }) => {
        return db.getCompletedGoals(ctx.user.id);
      }),
  }),
  
  onboarding: router({
    getStatus: protectedProcedure
      .query(async ({ ctx }) => {
        return db.getOnboardingStatus(ctx.user.id);
      }),
    
    updateStep: protectedProcedure
      .input(z.object({
        step: z.string(),
      }))
      .mutation(async ({ ctx, input }) => {
        await db.updateOnboardingStep(ctx.user.id, input.step);
        return { success: true };
      }),
    
    complete: protectedProcedure
      .mutation(async ({ ctx }) => {
        await db.completeOnboarding(ctx.user.id);
        return { success: true };
      }),
    
    skip: protectedProcedure
      .mutation(async ({ ctx }) => {
        await db.skipOnboarding(ctx.user.id);
        return { success: true };
      }),
    
    restart: protectedProcedure
      .mutation(async ({ ctx }) => {
        await db.restartOnboarding(ctx.user.id);
        return { success: true };
      }),
  }),
});

export type AppRouter = typeof appRouter;
