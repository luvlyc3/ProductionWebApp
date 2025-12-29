import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Target, Calendar, AlertCircle, ChevronRight } from "lucide-react";
import { useLocation } from "wouter";
import { format, differenceInDays } from "date-fns";
import { formatDateMDY } from "@/lib/dateFormat";

export default function ActiveGoals() {
  const [, setLocation] = useLocation();
  const { data: activeGoals } = trpc.goals.list.useQuery({ status: "active" });

  const activeCount = activeGoals?.length || 0;

  const getDaysUntilDue = (dueDate: string | null) => {
    if (!dueDate) return null;
    const days = differenceInDays(new Date(dueDate), new Date());
    return days;
  };

  const getUrgencyColor = (days: number | null) => {
    if (days === null) return "default";
    if (days < 0) return "destructive";
    if (days <= 3) return "destructive";
    if (days <= 7) return "default";
    return "secondary";
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Active Goals</h1>
          <p className="text-muted-foreground mt-1">
            Focus on 2-4 goals at a time for maximum impact
          </p>
        </div>
        <Button onClick={() => setLocation("/goal-inbox")}>
          View Inbox
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Active Goal Slots</CardTitle>
          <CardDescription>
            {activeCount}/4 slots used. {activeCount < 2 && "Add at least 2 goals to get started."}
            {activeCount >= 4 && "Maximum capacity reached."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            {[1, 2, 3, 4].map((slot) => (
              <div
                key={slot}
                className={`h-12 flex-1 rounded-md border-2 ${
                  slot <= activeCount
                    ? "bg-primary border-primary"
                    : "bg-muted border-muted"
                }`}
              />
            ))}
          </div>
        </CardContent>
      </Card>

      {!activeGoals || activeGoals.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center py-12">
              <Target className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground mb-4">
                No active goals yet. Go to your inbox and activate 2-4 goals to start.
              </p>
              <Button onClick={() => setLocation("/goal-inbox")}>
                Go to Inbox
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {activeGoals.map((goal) => {
            const daysUntilDue = getDaysUntilDue(goal.dueDate);
            const urgencyColor = getUrgencyColor(daysUntilDue);

            return (
              <Card
                key={goal.id}
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => setLocation(`/goals/${goal.id}`)}
              >
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <CardTitle>{goal.title}</CardTitle>
                        {daysUntilDue !== null && (
                          <Badge variant={urgencyColor}>
                            {daysUntilDue < 0
                              ? `${Math.abs(daysUntilDue)} days overdue`
                              : daysUntilDue === 0
                              ? "Due today"
                              : `${daysUntilDue} days left`}
                          </Badge>
                        )}
                      </div>
                      {goal.description && (
                        <CardDescription>{goal.description}</CardDescription>
                      )}
                    </div>
                    <ChevronRight className="h-5 w-5 text-muted-foreground" />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {goal.dueDate && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Calendar className="h-4 w-4" />
                        <span>
                          Due: {formatDateMDY(goal.dueDate)}
                        </span>
                      </div>
                    )}
                    
                    {daysUntilDue !== null && daysUntilDue < 0 && (
                      <div className="flex items-center gap-2 text-sm text-destructive">
                        <AlertCircle className="h-4 w-4" />
                        <span>This goal is overdue</span>
                      </div>
                    )}
                    
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Progress</span>
                        <span className="text-muted-foreground">Click to add milestones</span>
                      </div>
                      <Progress value={0} className="h-2" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {activeCount < 4 && activeCount > 0 && (
        <Card className="border-dashed">
          <CardContent className="pt-6">
            <div className="text-center py-8">
              <p className="text-muted-foreground mb-4">
                You have {4 - activeCount} more slot{4 - activeCount > 1 ? "s" : ""} available
              </p>
              <Button variant="outline" onClick={() => setLocation("/goal-inbox")}>
                Activate More Goals
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
