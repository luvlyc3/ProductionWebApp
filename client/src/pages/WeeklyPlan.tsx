import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, Calendar as CalendarIcon, Clock } from "lucide-react";
import { toast } from "sonner";
import { format, addDays } from "date-fns";
import { getTodayLocal, addDaysToDateString, getWeekDates, safeDateString, formatDateToLocalString } from "@/lib/dateUtils";
import { formatDateMDY } from "@/lib/dateFormat";
import { WeeklyCapacityChart } from "@/components/WeeklyCapacityChart";

export default function WeeklyPlan() {
  const startDate = getTodayLocal();
  const endDate = addDaysToDateString(startDate, 6);
  
  const [isGenerating, setIsGenerating] = useState(false);

  const { data: tasks, refetch: refetchTasks } = trpc.schedule.getTasks.useQuery({
    startDate,
    endDate,
  });
  const { data: logs } = trpc.schedule.getLogs.useQuery({
    startDate,
    endDate,
  });
  const { data: capacityData } = trpc.schedule.weeklyCapacity.useQuery({
    startDate,
    endDate,
  });

  const generateSchedule = trpc.schedule.generate.useMutation();

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const result = await generateSchedule.mutateAsync({
        startDate,
        days: 7,
      });
      
      if (result.warnings && result.warnings.length > 0) {
        result.warnings.forEach(warning => toast.warning(warning));
      } else {
        toast.success("7-day schedule generated successfully");
      }
      
      refetchTasks();
    } catch (error: any) {
      toast.error(error.message || "Failed to generate schedule");
    } finally {
      setIsGenerating(false);
    }
  };

  // Group tasks by date
  const tasksByDate = new Map<string, typeof tasks>();
  tasks?.forEach(task => {
    const dateStr = safeDateString(task.date); // Ensure it's a string (YYYY-MM-DD)
    if (!tasksByDate.has(dateStr)) {
      tasksByDate.set(dateStr, []);
    }
    tasksByDate.get(dateStr)!.push(task);
  });

  // Use getWeekDates to generate dates without timezone shifts
  const dates = getWeekDates(new Date());

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">7-Day Plan</h1>
          <p className="text-muted-foreground mt-1">
            {format(new Date(startDate + 'T00:00:00'), "MMM d")} - {format(new Date(endDate + 'T00:00:00'), "MMM d, yyyy")}
          </p>
        </div>
        <Button onClick={handleGenerate} disabled={isGenerating}>
          <RefreshCw className={`mr-2 h-4 w-4 ${isGenerating ? "animate-spin" : ""}`} />
          {isGenerating ? "Generating..." : "Generate Schedule"}
        </Button>
      </div>

      {/* Weekly Capacity Chart */}
      {capacityData && capacityData.length > 0 && (
        <WeeklyCapacityChart data={capacityData} />
      )}

      {dates.length === 0 || !tasks || tasks.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center py-12">
              <CalendarIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground mb-4">
                No schedule generated yet. Click the button above to create your 7-day plan.
              </p>
              <Button onClick={handleGenerate} disabled={isGenerating}>
                <RefreshCw className={`mr-2 h-4 w-4 ${isGenerating ? "animate-spin" : ""}`} />
                Generate 7-Day Schedule
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {dates.map((dateStr) => {
            const date = new Date(dateStr);
            const dayTasks = tasksByDate.get(dateStr) || [];
            const dayLog = logs?.find(log => log.date === dateStr);
            const totalMinutes = dayTasks.reduce((sum, t) => sum + t.plannedMinutes, 0);
            const isToday = dateStr === startDate;

            return (
              <Card key={dateStr} className={isToday ? "border-primary" : ""}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        {format(date, "EEEE")} - {formatDateMDY(date)}
                        {isToday && <Badge>Today</Badge>}
                      </CardTitle>
                      <CardDescription className="mt-1">
                        {dayTasks.length} tasks · {totalMinutes} minutes
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {dayLog && (
                    <div className="mb-4 p-3 bg-muted rounded-md">
                      <p className="text-sm text-muted-foreground">{dayLog.explanation}</p>
                    </div>
                  )}
                  
                  {dayTasks.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      No tasks scheduled for this day
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {dayTasks
                        .sort((a, b) => a.orderIndex - b.orderIndex)
                        .map((task) => (
                          <div
                            key={task.id}
                            className="flex items-center justify-between p-3 rounded-lg border bg-card"
                          >
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{task.titleSnapshot}</span>
                                <Badge variant="secondary">{task.plannedMinutes}m</Badge>
                                {task.startTime && task.endTime && (
                                  <Badge variant="outline">
                                    <Clock className="h-3 w-3 mr-1" />
                                    {task.startTime} - {task.endTime}
                                  </Badge>
                                )}
                              </div>
                            </div>
                            {task.completedAt && (
                              <Badge variant="default">Done</Badge>
                            )}
                          </div>
                        ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
