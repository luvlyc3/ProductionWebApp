import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  CheckCircle2, 
  Calendar, 
  Clock,
  Trophy,
  Target,
  ChevronRight
} from "lucide-react";
import { getTodayLocal, addDaysToDateString } from "@/lib/dateUtils";
import { formatDateMDY } from "@/lib/dateFormat";
import { formatTime12Hour } from "@/lib/timeFormat";
import { format } from "date-fns";
import { useLocation } from "wouter";

export default function History() {
  const [, setLocation] = useLocation();
  const today = getTodayLocal();
  const thirtyDaysAgo = addDaysToDateString(today, -30);

  const { data: completedTasks } = trpc.dashboard.completedTasksHistory.useQuery({
    limit: 100,
    offset: 0,
    startDate: thirtyDaysAgo,
    endDate: today,
  });

  const { data: completedGoals } = trpc.dashboard.completedGoals.useQuery();

  // Group tasks by date
  const tasksByDate = completedTasks?.reduce((acc, task) => {
    const dateStr = task.date; // Already a string (YYYY-MM-DD)
    if (!acc[dateStr]) {
      acc[dateStr] = [];
    }
    acc[dateStr].push(task);
    return acc;
  }, {} as Record<string, typeof completedTasks>);

  const sortedDates = tasksByDate ? Object.keys(tasksByDate).sort((a, b) => b.localeCompare(a)) : [];

  // Calculate total statistics
  const totalTasksCompleted = completedTasks?.length || 0;
  const totalMinutesSpent = completedTasks?.reduce((sum, task) => sum + task.plannedMinutes, 0) || 0;
  const totalHoursSpent = Math.round(totalMinutesSpent / 60);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Accomplishment History</h1>
        <p className="text-muted-foreground mt-1">
          View all your completed tasks and achieved goals
        </p>
      </div>

      {/* Summary Statistics */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tasks Completed</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalTasksCompleted}</div>
            <p className="text-xs text-muted-foreground mt-1">Last 30 days</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Time Invested</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalHoursSpent}h</div>
            <p className="text-xs text-muted-foreground mt-1">{totalMinutesSpent} minutes total</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Goals Achieved</CardTitle>
            <Trophy className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{completedGoals?.length || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">All time</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs for Tasks and Goals */}
      <Tabs defaultValue="tasks" className="space-y-4">
        <TabsList>
          <TabsTrigger value="tasks">Completed Tasks</TabsTrigger>
          <TabsTrigger value="goals">Completed Goals</TabsTrigger>
        </TabsList>

        {/* Completed Tasks Tab */}
        <TabsContent value="tasks" className="space-y-4">
          {sortedDates.length === 0 ? (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center py-12">
                  <CheckCircle2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">
                    No completed tasks in the last 30 days. Start completing tasks to see your accomplishments here!
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            sortedDates.map((dateStr) => {
              const tasks = tasksByDate![dateStr];
              const totalMinutes = tasks.reduce((sum, task) => sum + task.plannedMinutes, 0);
              const date = new Date(dateStr);

              return (
                <Card key={dateStr}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <Calendar className="h-5 w-5" />
                          {format(date, "EEEE")} - {formatDateMDY(date)}
                        </CardTitle>
                        <CardDescription className="mt-1">
                          {tasks.length} task{tasks.length !== 1 ? "s" : ""} · {totalMinutes} minutes
                        </CardDescription>
                      </div>
                      <Badge variant="secondary" className="text-green-600 dark:text-green-400">
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                        Completed
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {tasks.map((task) => (
                        <div
                          key={task.id}
                          className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
                        >
                          <div className="flex items-start gap-3 flex-1">
                            <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400 mt-0.5" />
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <h4 className="font-medium">{task.titleSnapshot}</h4>
                                <Badge variant="outline" className="text-xs">
                                  {task.plannedMinutes}m
                                </Badge>
                                {task.startTime && task.endTime && (
                                  <Badge variant="secondary" className="text-xs">
                                    <Clock className="h-3 w-3 mr-1" />
                                    {formatTime12Hour(task.startTime)} - {formatTime12Hour(task.endTime)}
                                  </Badge>
                                )}
                              </div>
                              <p className="text-sm text-muted-foreground">
                                {task.source}
                              </p>
                              {task.completedAt && (
                                <p className="text-xs text-muted-foreground mt-1">
                                  Completed at {format(new Date(task.completedAt), "h:mm a")}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>

        {/* Completed Goals Tab */}
        <TabsContent value="goals" className="space-y-4">
          {!completedGoals || completedGoals.length === 0 ? (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center py-12">
                  <Trophy className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">
                    No completed goals yet. Archive goals when you achieve them to see them here!
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            completedGoals.map((goal) => (
              <Card key={goal.id} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Trophy className="h-6 w-6 text-yellow-600 dark:text-yellow-400" />
                      <div>
                        <CardTitle>{goal.title}</CardTitle>
                        {goal.description && (
                          <CardDescription className="mt-1">{goal.description}</CardDescription>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setLocation(`/goals/${goal.id}`)}
                    >
                      View Details
                      <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    {goal.dueDate && (
                      <div className="flex items-center gap-1">
                        <Calendar className="h-4 w-4" />
                        <span>Due: {formatDateMDY(goal.dueDate)}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1">
                      <Target className="h-4 w-4" />
                      <span>Archived {format(new Date(goal.updatedAt), "MMM d, yyyy")}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
