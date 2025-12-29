import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Plus, Calendar, Clock, Trash2, ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { useLocation } from "wouter";
import { formatDateMDY } from "@/lib/dateFormat";

interface GoalDetailProps {
  goalId: number;
}

export default function GoalDetail({ goalId }: GoalDetailProps) {
  const [, setLocation] = useLocation();
  const [openMilestone, setOpenMilestone] = useState(false);
  const [openActionItem, setOpenActionItem] = useState<number | null>(null);
  const [expandedMilestones, setExpandedMilestones] = useState<Set<number>>(new Set());
  
  // Milestone form
  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [milestoneDescription, setMilestoneDescription] = useState("");
  const [milestoneTargetDate, setMilestoneTargetDate] = useState("");
  
  // Action item form
  const [actionTitle, setActionTitle] = useState("");
  const [actionNotes, setActionNotes] = useState("");
  const [actionEstimate, setActionEstimate] = useState("");
  const [actionPriority, setActionPriority] = useState<"low" | "medium" | "high">("medium");
  const [actionDueDate, setActionDueDate] = useState("");
  const [goalDueDate, setGoalDueDate] = useState("");
  const [goalStatus, setGoalStatus] = useState<"inbox" | "active" | "inactive" | "archived">("inbox");

  const { data: goal, refetch: refetchGoal } = trpc.goals.getById.useQuery({ id: goalId });
  const { data: milestones, refetch: refetchMilestones } = trpc.milestones.listByGoal.useQuery({ goalId });
  const { data: activeGoals } = trpc.goals.list.useQuery({ status: "active" });
  
  const createMilestone = trpc.milestones.create.useMutation();
  const deleteMilestone = trpc.milestones.delete.useMutation();
  const createActionItem = trpc.actionItems.create.useMutation();
  const deleteActionItem = trpc.actionItems.delete.useMutation();
  const updateGoal = trpc.goals.update.useMutation();

  const activeCount = activeGoals?.length || 0;
  const canActivate = goal?.status !== "active" && activeCount < 4;

  const toggleMilestone = (milestoneId: number) => {
    const newExpanded = new Set(expandedMilestones);
    if (newExpanded.has(milestoneId)) {
      newExpanded.delete(milestoneId);
    } else {
      newExpanded.add(milestoneId);
    }
    setExpandedMilestones(newExpanded);
  };

  const handleCreateMilestone = async () => {
    if (!milestoneTitle.trim()) {
      toast.error("Please enter a milestone title");
      return;
    }
    if (!milestoneTargetDate) {
      toast.error("Please set a due date for this milestone");
      return;
    }

    try {
      await createMilestone.mutateAsync({
        goalId,
        title: milestoneTitle.trim(),
        description: milestoneDescription.trim() || undefined,
        dueDate: milestoneTargetDate || undefined,
        orderIndex: milestones?.length || 0,
      });
      toast.success("Milestone added");
      setMilestoneTitle("");
      setMilestoneDescription("");
      setMilestoneTargetDate("");
      setOpenMilestone(false);
      refetchMilestones();
    } catch (error: any) {
      toast.error(error.message || "Failed to create milestone");
    }
  };

  const handleCreateActionItem = async (milestoneId: number) => {
    if (!actionTitle.trim()) {
      toast.error("Please enter an action item title");
      return;
    }
    if (!actionEstimate || parseInt(actionEstimate) <= 0) {
      toast.error("Please enter a valid time estimate (minutes)");
      return;
    }

    try {
      await createActionItem.mutateAsync({
        milestoneId,
        title: actionTitle.trim(),
        notes: actionNotes.trim() || undefined,
        estimateMinutes: parseInt(actionEstimate),
        priority: actionPriority,
        dueDate: actionDueDate || undefined,
      });
      toast.success("Action item added");
      setActionTitle("");
      setActionNotes("");
      setActionEstimate("");
      setActionPriority("medium");
      setActionDueDate("");
      setOpenActionItem(null);
      refetchMilestones();
    } catch (error: any) {
      toast.error(error.message || "Failed to create action item");
    }
  };

  const handleDeleteMilestone = async (milestoneId: number) => {
    try {
      await deleteMilestone.mutateAsync({ id: milestoneId });
      toast.success("Milestone deleted");
      refetchMilestones();
    } catch (error: any) {
      toast.error(error.message || "Failed to delete milestone");
    }
  };

  const handleDeleteActionItem = async (actionItemId: number) => {
    try {
      await deleteActionItem.mutateAsync({ id: actionItemId });
      toast.success("Action item deleted");
      refetchMilestones();
    } catch (error: any) {
      toast.error(error.message || "Failed to delete action item");
    }
  };

  const handleUpdateGoal = async () => {
    if (!goalDueDate && goalStatus === "active") {
      toast.error("Active goals require a due date");
      return;
    }

    try {
      await updateGoal.mutateAsync({
        id: goalId,
        status: goalStatus,
        dueDate: goalDueDate || undefined,
      });
      toast.success("Goal updated");
      refetchGoal();
      if (goalStatus === "active") {
        setLocation("/active-goals");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to update goal");
    }
  };

  if (!goal) {
    return <div>Loading...</div>;
  }

  // Get action items for each milestone
  const milestonesWithActions = milestones?.map(milestone => ({
    ...milestone,
    actions: [] as any[], // Will be populated by separate queries
  })) || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold">{goal.title}</h1>
            <Badge variant={goal.status === "active" ? "default" : "secondary"}>
              {goal.status}
            </Badge>
          </div>
          {goal.description && (
            <p className="text-muted-foreground">{goal.description}</p>
          )}
        </div>
        <Button variant="outline" onClick={() => setLocation("/active-goals")}>
          Back to Goals
        </Button>
      </div>

      {/* Goal Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Goal Settings</CardTitle>
          <CardDescription>
            {goal.status === "inbox" 
              ? "Set a due date and activate this goal to start scheduling"
              : "Update goal status and due date"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <Select value={goalStatus || goal.status} onValueChange={(value: any) => setGoalStatus(value)}>
                <SelectTrigger id="status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="inbox">Inbox</SelectItem>
                  <SelectItem value="active" disabled={!canActivate && goal.status !== "active"}>
                    Active {!canActivate && goal.status !== "active" && "(Max 4)"}
                  </SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="dueDate">Due Date {goalStatus === "active" && <span className="text-destructive">*</span>}</Label>
              <Input
                id="dueDate"
                type="date"
                value={goalDueDate || (goal.dueDate ? format(new Date(goal.dueDate), "yyyy-MM-dd") : "")}
                onChange={(e) => setGoalDueDate(e.target.value)}
              />
            </div>
          </div>
          <Button onClick={handleUpdateGoal} disabled={updateGoal.isPending}>
            {updateGoal.isPending ? "Updating..." : "Update Goal"}
          </Button>
        </CardContent>
      </Card>

      {/* Milestones */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">Milestones & Action Items</h2>
          <Dialog open={openMilestone} onOpenChange={setOpenMilestone}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add Milestone
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Milestone</DialogTitle>
                <DialogDescription>
                  Break your goal into major milestones
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="milestoneTitle">Milestone Title</Label>
                  <Input
                    id="milestoneTitle"
                    placeholder="e.g., Complete MVP"
                    value={milestoneTitle}
                    onChange={(e) => setMilestoneTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="milestoneDescription">Description (Optional)</Label>
                  <Textarea
                    id="milestoneDescription"
                    placeholder="Add details..."
                    value={milestoneDescription}
                    onChange={(e) => setMilestoneDescription(e.target.value)}
                    rows={2}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="milestoneTargetDate">Due Date *</Label>
                  <Input
                    id="milestoneTargetDate"
                    type="date"
                    value={milestoneTargetDate}
                    onChange={(e) => setMilestoneTargetDate(e.target.value)}
                    required
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpenMilestone(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreateMilestone} disabled={createMilestone.isPending}>
                  {createMilestone.isPending ? "Adding..." : "Add Milestone"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {!milestones || milestones.length === 0 ? (
          <Card>
            <CardContent className="pt-6">
              <div className="text-center py-12">
                <p className="text-muted-foreground mb-4">
                  No milestones yet. Add milestones to break down your goal.
                </p>
                <Button onClick={() => setOpenMilestone(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add First Milestone
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {milestones.map((milestone, index) => (
              <MilestoneCard
                key={milestone.id}
                milestone={milestone}
                index={index}
                expanded={expandedMilestones.has(milestone.id)}
                onToggle={() => toggleMilestone(milestone.id)}
                onDelete={() => handleDeleteMilestone(milestone.id)}
                onAddAction={() => setOpenActionItem(milestone.id)}
                onDeleteAction={handleDeleteActionItem}
                openActionDialog={openActionItem === milestone.id}
                actionTitle={actionTitle}
                setActionTitle={setActionTitle}
                actionNotes={actionNotes}
                setActionNotes={setActionNotes}
                actionEstimate={actionEstimate}
                setActionEstimate={setActionEstimate}
                actionPriority={actionPriority}
                setActionPriority={setActionPriority}
                actionDueDate={actionDueDate}
                setActionDueDate={setActionDueDate}
                onCreateAction={() => handleCreateActionItem(milestone.id)}
                onCloseActionDialog={() => setOpenActionItem(null)}
                isCreatingAction={createActionItem.isPending}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function MilestoneCard({ milestone, index, expanded, onToggle, onDelete, onAddAction, onDeleteAction, openActionDialog, actionTitle, setActionTitle, actionNotes, setActionNotes, actionEstimate, setActionEstimate, actionPriority, setActionPriority, actionDueDate, setActionDueDate, onCreateAction, onCloseActionDialog, isCreatingAction }: any) {
  const { data: actions } = trpc.actionItems.listByMilestone.useQuery({ milestoneId: milestone.id });

  const totalMinutes = actions?.reduce((sum, action) => sum + action.estimateMinutes, 0) || 0;
  const completedActions = actions?.filter(a => a.status === "done").length || 0;
  const totalActions = actions?.length || 0;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0"
                onClick={onToggle}
              >
                {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </Button>
              <CardTitle className="text-lg">
                {index + 1}. {milestone.title}
              </CardTitle>
              <Badge variant={milestone.status === "complete" ? "default" : "secondary"}>
                {milestone.status.replace("_", " ")}
              </Badge>
            </div>
            {milestone.description && (
              <CardDescription className="ml-8">{milestone.description}</CardDescription>
            )}
            <div className="flex items-center gap-4 ml-8 mt-2 text-sm text-muted-foreground">
              {milestone.dueDate && (
                <div className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  <span>{formatDateMDY(milestone.dueDate)}</span>
                </div>
              )}
              <div className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                <span>{totalMinutes} minutes</span>
              </div>
              <span>{completedActions}/{totalActions} tasks complete</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={onAddAction}>
              <Plus className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="ghost" onClick={onDelete}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      
      {expanded && (
        <CardContent>
          {!actions || actions.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground">
              No action items yet. Click + to add tasks.
            </div>
          ) : (
            <div className="space-y-2">
              {actions.map((action) => (
                <div
                  key={action.id}
                  className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className={action.status === "done" ? "line-through text-muted-foreground" : ""}>
                        {action.title}
                      </span>
                      <Badge variant="outline" className="text-xs">
                        {action.priority}
                      </Badge>
                      <Badge variant="secondary" className="text-xs">
                        {action.estimateMinutes}m
                      </Badge>
                      {action.status === "done" && (
                        <Badge variant="default" className="text-xs">Done</Badge>
                      )}
                    </div>
                    {action.notes && (
                      <p className="text-sm text-muted-foreground mt-1">{action.notes}</p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onDeleteAction(action.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      )}

      <Dialog open={openActionDialog} onOpenChange={onCloseActionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Action Item</DialogTitle>
            <DialogDescription>
              Add a specific task with a time estimate
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="actionTitle">Task Title</Label>
              <Input
                id="actionTitle"
                placeholder="e.g., Design database schema"
                value={actionTitle}
                onChange={(e) => setActionTitle(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="actionEstimate">Time Estimate (minutes) *</Label>
              <Input
                id="actionEstimate"
                type="number"
                min="1"
                placeholder="60"
                value={actionEstimate}
                onChange={(e) => setActionEstimate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="actionPriority">Priority</Label>
              <Select value={actionPriority} onValueChange={(value: any) => setActionPriority(value)}>
                <SelectTrigger id="actionPriority">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="actionNotes">Notes (Optional)</Label>
              <Textarea
                id="actionNotes"
                placeholder="Add details..."
                value={actionNotes}
                onChange={(e) => setActionNotes(e.target.value)}
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="actionDueDate">Due Date (Optional)</Label>
              <Input
                id="actionDueDate"
                type="date"
                value={actionDueDate}
                onChange={(e) => setActionDueDate(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={onCloseActionDialog}>
              Cancel
            </Button>
            <Button onClick={onCreateAction} disabled={isCreatingAction}>
              {isCreatingAction ? "Adding..." : "Add Action Item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
