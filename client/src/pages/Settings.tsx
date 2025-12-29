import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export default function Settings() {
  const { data: user, refetch } = trpc.user.getSettings.useQuery();
  const updateSettings = trpc.user.updateSettings.useMutation();

  const [defaultCapacity, setDefaultCapacity] = useState("");
  const [schedulingMode, setSchedulingMode] = useState<"flexible" | "timeblocking">("flexible");
  const [workdayStart, setWorkdayStart] = useState("09:00");
  const [workdayEnd, setWorkdayEnd] = useState("17:00");
  const [bufferMinutes, setBufferMinutes] = useState("15");

  useEffect(() => {
    if (user) {
      setDefaultCapacity(user.defaultCapacityMinutes.toString());
      setSchedulingMode(user.schedulingMode);
      setWorkdayStart(user.workdayStartTime || "09:00");
      setWorkdayEnd(user.workdayEndTime || "17:00");
      setBufferMinutes(user.bufferMinutes.toString());
    }
  }, [user]);

  const handleSave = async () => {
    try {
      await updateSettings.mutateAsync({
        defaultCapacityMinutes: parseInt(defaultCapacity),
        schedulingMode,
        workdayStartTime: workdayStart,
        workdayEndTime: workdayEnd,
        bufferMinutes: parseInt(bufferMinutes),
      });
      toast.success("Settings saved successfully");
      refetch();
    } catch (error: any) {
      toast.error(error.message || "Failed to save settings");
    }
  };

  if (!user) {
    return <div>Loading...</div>;
  }

  const capacityHours = Math.floor(parseInt(defaultCapacity) / 60);
  const capacityMinutes = parseInt(defaultCapacity) % 60;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground mt-1">
          Configure your scheduling preferences
        </p>
      </div>

      {/* Scheduling Mode */}
      <Card>
        <CardHeader>
          <CardTitle>Scheduling Mode</CardTitle>
          <CardDescription>
            Choose how you want your daily plan to be structured
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="mode">Mode</Label>
            <Select value={schedulingMode} onValueChange={(value: any) => setSchedulingMode(value)}>
              <SelectTrigger id="mode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="flexible">Flexible To-Do List</SelectItem>
                <SelectItem value="timeblocking">Time Blocking</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="p-4 bg-muted rounded-lg">
            {schedulingMode === "flexible" ? (
              <div>
                <h4 className="font-semibold mb-2">Flexible To-Do List</h4>
                <p className="text-sm text-muted-foreground">
                  Tasks are ordered by priority and deadline, but not assigned specific times. 
                  You decide when to work on each task within your daily capacity.
                </p>
              </div>
            ) : (
              <div>
                <h4 className="font-semibold mb-2">Time Blocking</h4>
                <p className="text-sm text-muted-foreground">
                  Tasks are assigned specific start and end times within your work hours. 
                  The system avoids overlaps and respects buffer time between tasks.
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Daily Capacity */}
      <Card>
        <CardHeader>
          <CardTitle>Daily Capacity</CardTitle>
          <CardDescription>
            How much time you can dedicate to goal work each day
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="capacity">Default Capacity (minutes per day)</Label>
            <Input
              id="capacity"
              type="number"
              min="0"
              value={defaultCapacity}
              onChange={(e) => setDefaultCapacity(e.target.value)}
            />
            <p className="text-sm text-muted-foreground">
              Current: {capacityHours}h {capacityMinutes}m per day
            </p>
          </div>

          <div className="p-4 bg-muted rounded-lg">
            <p className="text-sm text-muted-foreground">
              This is your default daily capacity. You can override specific dates in the Calendar page. 
              External events will reduce your available capacity automatically.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Time Blocking Settings */}
      {schedulingMode === "timeblocking" && (
        <Card>
          <CardHeader>
            <CardTitle>Time Blocking Settings</CardTitle>
            <CardDescription>
              Configure your work hours and buffer time
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="workStart">Workday Start</Label>
                <Input
                  id="workStart"
                  type="time"
                  value={workdayStart}
                  onChange={(e) => setWorkdayStart(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="workEnd">Workday End</Label>
                <Input
                  id="workEnd"
                  type="time"
                  value={workdayEnd}
                  onChange={(e) => setWorkdayEnd(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="buffer">Buffer Between Tasks (minutes)</Label>
              <Input
                id="buffer"
                type="number"
                min="0"
                value={bufferMinutes}
                onChange={(e) => setBufferMinutes(e.target.value)}
              />
              <p className="text-sm text-muted-foreground">
                Time added between tasks to allow for breaks and transitions
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Save Button */}
      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={updateSettings.isPending}>
          {updateSettings.isPending ? "Saving..." : "Save Settings"}
        </Button>
      </div>
    </div>
  );
}
