import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, Circle, RefreshCw, Calendar, Clock, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { formatTime12Hour } from "@/lib/timeFormat";
import { getTodayLocal } from "@/lib/dateUtils";


export default function TodayPlan() {
  const today = getTodayLocal();
  const [isGenerating, setIsGenerating] = useState(false);

  const { data: user } = trpc.user.getSettings.useQuery();
  const { data: tasks, refetch: refetchTasks } = trpc.schedule.getTasks.useQuery({
    startDate: today,
    endDate: today,
  });
  const { data: logs } = trpc.schedule.getLogs.useQuery({
    startDate: today,
    endDate: today,
  });
  const { data: externalEvents } = trpc.externalItems.list.useQuery({
    startDate: today,
    endDate: today,
  });

  const todayExternalEvents = externalEvents?.filter(e => e.date === today) || [];

  const generateSchedule = trpc.schedule.generate.useMutation();
  const markComplete = trpc.schedule.markComplete.useMutation();
  const toggleExternalEvent = trpc.externalItems.toggleComplete.useMutation();

  const todayTasks = tasks?.filter(t => t.date === today) || [];
  const completedTasks = todayTasks.filter(t => t.completedAt);
  const incompleteTasks = todayTasks.filter(t => !t.completedAt);

  const totalPlannedMinutes = todayTasks.reduce((sum, t) => sum + t.plannedMinutes, 0);
  const completedMinutes = completedTasks.reduce((sum, t) => sum + t.plannedMinutes, 0);
  const progressPercentage = totalPlannedMinutes > 0 ? (completedMinutes / totalPlannedMinutes) * 100 : 0;

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const result = await generateSchedule.mutateAsync({
        startDate: today,
        days: 7,
      });
      
      if (result.warnings && result.warnings.length > 0) {
        result.warnings.forEach(warning => toast.warning(warning));
      } else {
        toast.success("Schedule generated successfully");
      }
      
      refetchTasks();
    } catch (error: any) {
      toast.error(error.message || "Failed to generate schedule");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleMarkComplete = async (taskId: number) => {
    try {
      await markComplete.mutateAsync({ taskId });
      toast.success("Task marked complete");
      refetchTasks();
    } catch (error: any) {
      toast.error(error.message || "Failed to mark task complete");
    }
  };

  const handleToggleExternalEvent = async (eventId: number, currentCompleted: number) => {
    try {
      await toggleExternalEvent.mutateAsync({ 
        id: eventId, 
        completed: currentCompleted === 1 ? 0 : 1 
      });
      toast.success(currentCompleted === 1 ? "Event marked incomplete" : "Event marked complete");
      refetchTasks(); // This will also refetch external events
    } catch (error: any) {
      toast.error(error.message || "Failed to update event");
    }
  };

  const todayLog = logs?.find(log => log.date === today);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Today's Plan</h1>
          <p className="text-muted-foreground mt-1">
            {format(new Date(), "EEEE, MMMM d, yyyy")}
          </p>
        </div>
        <Button onClick={handleGenerate} disabled={isGenerating}>
          <RefreshCw className={`mr-2 h-4 w-4 ${isGenerating ? "animate-spin" : ""}`} />
          {isGenerating ? "Generating..." : "Generate Schedule"}
        </Button>
      </div>

      {/* Capacity Overview */}
      <Card>
        <CardHeader>
          <CardTitle>Daily Capacity</CardTitle>
          <CardDescription>
            {user?.schedulingMode === "flexible" ? "Flexible To-Do List Mode" : "Time Blocking Mode"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Progress</span>
              <span>{completedMinutes} / {totalPlannedMinutes} minutes</span>
            </div>
            <Progress value={progressPercentage} className="h-2" />
          </div>
          <div className="grid grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">Total Tasks</p>
              <p className="text-2xl font-bold">{todayTasks.length}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Completed</p>
              <p className="text-2xl font-bold text-green-600">{completedTasks.length}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Remaining</p>
              <p className="text-2xl font-bold">{incompleteTasks.length}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Schedule Explanation */}
      {todayLog && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Schedule Explanation</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{todayLog.explanation}</p>
            {todayLog.warnings && JSON.parse(todayLog.warnings).length > 0 && (
              <div className="mt-3 p-3 bg-destructive/10 rounded-md">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-destructive mt-0.5" />
                  <div className="space-y-1">
                    {JSON.parse(todayLog.warnings).map((warning: string, i: number) => (
                      <p key={i} className="text-sm text-destructive">{warning}</p>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* External Events */}
      {todayExternalEvents.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xl font-semibold">External Events</h2>
          <div className="space-y-2">
            {todayExternalEvents
              .sort((a, b) => {
                if (!a.startTime && !b.startTime) return 0;
                if (!a.startTime) return 1;
                if (!b.startTime) return -1;
                return a.startTime.localeCompare(b.startTime);
              })
              .map((event) => (
                <Card key={event.id} className={`border-l-4 border-l-blue-500 ${event.completed === 1 ? 'opacity-60' : ''}`}>
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 mt-1"
                        onClick={() => handleToggleExternalEvent(event.id, event.completed)}
                      >
                        {event.completed === 1 ? (
                          <CheckCircle2 className="h-5 w-5 text-green-600" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </Button>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold">{event.title}</h3>
                          <Badge variant="secondary">{event.durationMinutes}m</Badge>
                          {event.startTime && event.endTime && (
                            <Badge variant="outline" className="bg-blue-50">
                              <Clock className="h-3 w-3 mr-1" />
                              {formatTime12Hour(event.startTime)} - {formatTime12Hour(event.endTime)}
                            </Badge>
                          )}
                        </div>
                        {event.notes && (
                          <p className="text-sm text-muted-foreground">{event.notes}</p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
          </div>
        </div>
      )}

      {/* Task List */}
      {todayTasks.length === 0 && todayExternalEvents.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center py-12">
              <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground mb-4">
                No tasks scheduled for today. Generate a schedule to get started.
              </p>
              <Button onClick={handleGenerate} disabled={isGenerating}>
                <RefreshCw className={`mr-2 h-4 w-4 ${isGenerating ? "animate-spin" : ""}`} />
                Generate Schedule
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <h2 className="text-xl font-semibold">Tasks</h2>
          
          {incompleteTasks.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-muted-foreground">To Do</h3>
              {incompleteTasks
                .sort((a, b) => a.orderIndex - b.orderIndex)
                .map((task) => (
                  <Card key={task.id} className="hover:shadow-md transition-shadow">
                    <CardContent className="pt-6">
                      <div className="flex items-start gap-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0 mt-1"
                          onClick={() => handleMarkComplete(task.id)}
                        >
                          <Circle className="h-5 w-5" />
                        </Button>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold">{task.titleSnapshot}</h3>
                            <Badge variant="secondary">{task.plannedMinutes}m</Badge>
                            {task.startTime && task.endTime && (
                              <Badge variant="outline">
                                <Clock className="h-3 w-3 mr-1" />
                                {formatTime12Hour(task.startTime)} - {formatTime12Hour(task.endTime)}
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            Source: {task.source}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
            </div>
          )}

          {completedTasks.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-muted-foreground">Completed</h3>
              {completedTasks
                .sort((a, b) => a.orderIndex - b.orderIndex)
                .map((task) => (
                  <Card key={task.id} className="opacity-60">
                    <CardContent className="pt-6">
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="h-5 w-5 text-green-600 mt-1" />
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold line-through">{task.titleSnapshot}</h3>
                            <Badge variant="secondary">{task.plannedMinutes}m</Badge>
                            {task.startTime && task.endTime && (
                              <Badge variant="outline">
                                <Clock className="h-3 w-3 mr-1" />
                                {formatTime12Hour(task.startTime)} - {formatTime12Hour(task.endTime)}
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            Completed at {task.completedAt && format(new Date(task.completedAt), "h:mm a")}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
