import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Plus, ArrowRight, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useLocation } from "wouter";

export default function GoalInbox() {
  const [, setLocation] = useLocation();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const { data: inboxGoals, refetch } = trpc.goals.list.useQuery({ status: "inbox" });
  const { data: activeGoals } = trpc.goals.list.useQuery({ status: "active" });
  const createGoal = trpc.goals.create.useMutation();
  const updateGoal = trpc.goals.update.useMutation();
  const deleteGoal = trpc.goals.delete.useMutation();

  const activeCount = activeGoals?.length || 0;
  const canActivate = activeCount < 4;

  const handleCreate = async () => {
    if (!title.trim()) {
      toast.error("Please enter a goal title");
      return;
    }

    try {
      await createGoal.mutateAsync({
        title: title.trim(),
        description: description.trim() || undefined,
        status: "inbox",
      });
      toast.success("Goal added to inbox");
      setTitle("");
      setDescription("");
      setOpen(false);
      refetch();
    } catch (error: any) {
      toast.error(error.message || "Failed to create goal");
    }
  };

  const handleActivate = async (goalId: number) => {
    if (!canActivate) {
      toast.error("Maximum 4 active goals allowed. Please deactivate a goal first.");
      return;
    }

    // Need to set due date before activating
    setLocation(`/goals/${goalId}`);
  };

  const handleDelete = async (goalId: number) => {
    try {
      await deleteGoal.mutateAsync({ id: goalId });
      toast.success("Goal deleted");
      refetch();
    } catch (error: any) {
      toast.error(error.message || "Failed to delete goal");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Goal Inbox</h1>
          <p className="text-muted-foreground mt-1">
            Capture all your goals here. Select 2-4 to focus on.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Goal
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Goal</DialogTitle>
              <DialogDescription>
                Capture a goal you want to work on. You can activate it later.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="title">Goal Title</Label>
                <Input
                  id="title"
                  placeholder="e.g., Launch my side project"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description (Optional)</Label>
                <Textarea
                  id="description"
                  placeholder="Add any notes or context..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreate} disabled={createGoal.isPending}>
                {createGoal.isPending ? "Adding..." : "Add Goal"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Active Goal Slots</CardTitle>
          <CardDescription>
            You can have 2-4 active goals at once. Currently: {activeCount}/4
          </CardDescription>
        </CardHeader>
      </Card>

      {!inboxGoals || inboxGoals.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center py-12">
              <p className="text-muted-foreground mb-4">
                Your inbox is empty. Add your first goal to get started.
              </p>
              <Button onClick={() => setOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Your First Goal
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {inboxGoals.map((goal) => (
            <Card key={goal.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle>{goal.title}</CardTitle>
                    {goal.description && (
                      <CardDescription className="mt-2">
                        {goal.description}
                      </CardDescription>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => handleActivate(goal.id)}
                      disabled={!canActivate}
                    >
                      <ArrowRight className="mr-2 h-4 w-4" />
                      Activate
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDelete(goal.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
