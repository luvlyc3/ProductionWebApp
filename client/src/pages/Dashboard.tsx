import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Target, 
  TrendingUp, 
  CheckCircle2, 
  AlertCircle, 
  Clock,
  Calendar,
  BarChart3
} from "lucide-react";
import { getTodayLocal, addDaysToDateString } from "@/lib/dateUtils";
import { formatDateMDY } from "@/lib/dateFormat";

export default function Dashboard() {
  const today = getTodayLocal();
  const sevenDaysAgo = addDaysToDateString(today, -7);
  const thirtyDaysAgo = addDaysToDateString(today, -30);

  const { data: goalStats } = trpc.dashboard.goalStatistics.useQuery();
  const { data: milestoneStats } = trpc.dashboard.milestoneStatistics.useQuery();
  const { data: healthIndicators } = trpc.dashboard.goalHealthIndicators.useQuery();
  const { data: weeklyMetrics } = trpc.dashboard.dailyProductivityMetrics.useQuery({
    startDate: sevenDaysAgo,
    endDate: today,
  });
  const { data: monthlyMetrics } = trpc.dashboard.dailyProductivityMetrics.useQuery({
    startDate: thirtyDaysAgo,
    endDate: today,
  });

  // Calculate weekly totals
  const weeklyTotals = weeklyMetrics?.reduce(
    (acc, day) => ({
      totalTasks: acc.totalTasks + day.totalTasks,
      completedTasks: acc.completedTasks + day.completedTasks,
      totalMinutes: acc.totalMinutes + day.totalMinutes,
      completedMinutes: acc.completedMinutes + day.completedMinutes,
    }),
    { totalTasks: 0, completedTasks: 0, totalMinutes: 0, completedMinutes: 0 }
  );

  const weeklyCompletionRate = weeklyTotals && weeklyTotals.totalTasks > 0
    ? (weeklyTotals.completedTasks / weeklyTotals.totalTasks) * 100
    : 0;

  // Calculate monthly totals
  const monthlyTotals = monthlyMetrics?.reduce(
    (acc, day) => ({
      totalTasks: acc.totalTasks + day.totalTasks,
      completedTasks: acc.completedTasks + day.completedTasks,
      totalMinutes: acc.totalMinutes + day.totalMinutes,
      completedMinutes: acc.completedMinutes + day.completedMinutes,
    }),
    { totalTasks: 0, completedTasks: 0, totalMinutes: 0, completedMinutes: 0 }
  );

  const monthlyCompletionRate = monthlyTotals && monthlyTotals.totalTasks > 0
    ? (monthlyTotals.completedTasks / monthlyTotals.totalTasks) * 100
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground mt-1">
          Your productivity overview and accomplishments
        </p>
      </div>

      {/* Goal Statistics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Goals</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{goalStats?.totalGoals || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {goalStats?.activeGoals || 0} active
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Goal Completion</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {goalStats?.completionRate.toFixed(0) || 0}%
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {goalStats?.completedGoals || 0} of {goalStats?.totalGoals || 0} goals
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Milestone Progress</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {milestoneStats?.completionRate.toFixed(0) || 0}%
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {milestoneStats?.completedMilestones || 0} of {milestoneStats?.totalMilestones || 0} milestones
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Weekly Tasks</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {weeklyTotals?.completedTasks || 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {weeklyCompletionRate.toFixed(0)}% completion rate
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Goal Health Indicators */}
      <Card>
        <CardHeader>
          <CardTitle>Goal Health</CardTitle>
          <CardDescription>Status of your active goals</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex items-center gap-3 p-4 rounded-lg border bg-green-50 dark:bg-green-950">
              <CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-400" />
              <div>
                <p className="text-2xl font-bold">{healthIndicators?.onTrack || 0}</p>
                <p className="text-sm text-muted-foreground">On Track</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-4 rounded-lg border bg-yellow-50 dark:bg-yellow-950">
              <AlertCircle className="h-8 w-8 text-yellow-600 dark:text-yellow-400" />
              <div>
                <p className="text-2xl font-bold">{healthIndicators?.atRisk || 0}</p>
                <p className="text-sm text-muted-foreground">At Risk (≤7 days)</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-4 rounded-lg border bg-red-50 dark:bg-red-950">
              <AlertCircle className="h-8 w-8 text-red-600 dark:text-red-400" />
              <div>
                <p className="text-2xl font-bold">{healthIndicators?.overdue || 0}</p>
                <p className="text-sm text-muted-foreground">Overdue</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Weekly Performance */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Last 7 Days</CardTitle>
            <CardDescription>Your productivity this week</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Task Completion</span>
                <span className="font-medium">{weeklyCompletionRate.toFixed(0)}%</span>
              </div>
              <Progress value={weeklyCompletionRate} className="h-2" />
            </div>
            <div className="grid grid-cols-2 gap-4 pt-4 border-t">
              <div>
                <p className="text-sm text-muted-foreground">Tasks Completed</p>
                <p className="text-2xl font-bold">{weeklyTotals?.completedTasks || 0}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Time Spent</p>
                <p className="text-2xl font-bold">
                  {Math.round((weeklyTotals?.completedMinutes || 0) / 60)}h
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Last 30 Days</CardTitle>
            <CardDescription>Your productivity this month</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Task Completion</span>
                <span className="font-medium">{monthlyCompletionRate.toFixed(0)}%</span>
              </div>
              <Progress value={monthlyCompletionRate} className="h-2" />
            </div>
            <div className="grid grid-cols-2 gap-4 pt-4 border-t">
              <div>
                <p className="text-sm text-muted-foreground">Tasks Completed</p>
                <p className="text-2xl font-bold">{monthlyTotals?.completedTasks || 0}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Time Spent</p>
                <p className="text-2xl font-bold">
                  {Math.round((monthlyTotals?.completedMinutes || 0) / 60)}h
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Daily Productivity Chart */}
      {weeklyMetrics && weeklyMetrics.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Daily Productivity (Last 7 Days)</CardTitle>
            <CardDescription>Task completion trend</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {weeklyMetrics.map((day) => (
                <div key={day.date} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium">{formatDateMDY(day.date)}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-muted-foreground">
                        {day.completedTasks}/{day.totalTasks} tasks
                      </span>
                      <span className="font-medium">{day.completionRate.toFixed(0)}%</span>
                    </div>
                  </div>
                  <Progress value={day.completionRate} className="h-2" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
