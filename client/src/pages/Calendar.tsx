import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Plus, Calendar as CalendarIcon, Clock, Trash2 } from "lucide-react";
import { TimePicker12 } from "@/components/TimePicker12";
import { toast } from "sonner";
import { format, addDays } from "date-fns";
import { getTodayLocal, addDaysToDateString, safeDateString } from "@/lib/dateUtils";
import { formatDateMDY } from "@/lib/dateFormat";

export default function Calendar() {
  const startDate = getTodayLocal();
  const endDate = addDaysToDateString(startDate, 30);

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(getTodayLocal());
  const [durationMinutes, setDurationMinutes] = useState("60");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [notes, setNotes] = useState("");
  const [recurrenceType, setRecurrenceType] = useState<"none" | "daily" | "weekly" | "monthly">("none");
  const [recurrenceEndDate, setRecurrenceEndDate] = useState("");

  const { data: externalItems } = trpc.externalItems.list.useQuery({
    startDate,
    endDate,
  });

  const utils = trpc.useUtils();
  const createItem = trpc.externalItems.create.useMutation({
    onSuccess: () => {
      utils.externalItems.list.invalidate();
    },
  });
  const deleteItem = trpc.externalItems.delete.useMutation({
    onSuccess: () => {
      utils.externalItems.list.invalidate();
    },
  });

  const handleCreate = async () => {
    if (!title.trim()) {
      toast.error("Please enter a title");
      return;
    }
    if (!date) {
      toast.error("Please select a date");
      return;
    }

    // Validate recurrence end date if recurring
    if (recurrenceType !== "none" && !recurrenceEndDate) {
      toast.error("Please select an end date for recurring events");
      return;
    }

    try {
      await createItem.mutateAsync({
        title: title.trim(),
        date,
        durationMinutes: parseInt(durationMinutes) || 60,
        startTime: startTime || undefined,
        endTime: endTime || undefined,
        notes: notes.trim() || undefined,
        recurrenceType,
        recurrenceEndDate: recurrenceType !== "none" ? recurrenceEndDate : undefined,
      });
      toast.success(recurrenceType !== "none" ? "Recurring events created" : "External event added");
      setTitle("");
      setDate(getTodayLocal());
      setDurationMinutes("60");
      setStartTime("");
      setEndTime("");
      setNotes("");
      setRecurrenceType("none");
      setRecurrenceEndDate("");
      setOpen(false);
    } catch (error: any) {
      toast.error(error.message || "Failed to create external event");
    }
  };

  const handleDelete = async (id: number, isRecurring: boolean = false) => {
    try {
      await deleteItem.mutateAsync({ id, deleteRecurring: isRecurring });
      toast.success(isRecurring ? "Recurring events deleted" : "External event deleted");
    } catch (error: any) {
      toast.error(error.message || "Failed to delete external event");
    }
  };

  // Group by date
  const itemsByDate = new Map<string, typeof externalItems>();
  externalItems?.forEach(item => {
    const dateStr = safeDateString(item.date); // Ensure it's a string (YYYY-MM-DD)
    if (!itemsByDate.has(dateStr)) {
      itemsByDate.set(dateStr, []);
    }
    itemsByDate.get(dateStr)!.push(item);
  });

  const sortedDates = Array.from(itemsByDate.keys()).sort();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">External Events</h1>
          <p className="text-muted-foreground mt-1">
            Add commitments that block your capacity
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Event
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add External Event</DialogTitle>
              <DialogDescription>
                Add meetings, appointments, or other commitments that consume your daily capacity
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="title">Event Title</Label>
                <Input
                  id="title"
                  placeholder="e.g., Team meeting"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="date">Date</Label>
                <Input
                  id="date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="duration">Duration (minutes)</Label>
                <Input
                  id="duration"
                  type="number"
                  min="1"
                  placeholder="60"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startTime">Start Time (Optional)</Label>
                  <TimePicker12
                    id="startTime"
                    value={startTime}
                    onChange={setStartTime}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endTime">End Time (Optional)</Label>
                  <TimePicker12
                    id="endTime"
                    value={endTime}
                    onChange={setEndTime}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="notes">Notes (Optional)</Label>
                <Textarea
                  id="notes"
                  placeholder="Add any details..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="recurrence">Repeat</Label>
                <select
                  id="recurrence"
                  className="w-full h-10 px-3 rounded-md border border-input bg-background"
                  value={recurrenceType}
                  onChange={(e) => setRecurrenceType(e.target.value as any)}
                >
                  <option value="none">Does not repeat</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
              {recurrenceType !== "none" && (
                <div className="space-y-2">
                  <Label htmlFor="recurrenceEndDate">Repeat Until *</Label>
                  <Input
                    id="recurrenceEndDate"
                    type="date"
                    value={recurrenceEndDate}
                    onChange={(e) => setRecurrenceEndDate(e.target.value)}
                    min={date}
                  />
                  <p className="text-sm text-muted-foreground">
                    Events will repeat until this date
                  </p>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreate} disabled={createItem.isPending}>
                {createItem.isPending ? "Adding..." : "Add Event"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>How External Events Work</CardTitle>
          <CardDescription>
            External events reduce your available capacity for each day. For example, a 60-minute meeting reduces your daily work capacity by 60 minutes.
          </CardDescription>
        </CardHeader>
      </Card>

      {!externalItems || externalItems.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center py-12">
              <CalendarIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground mb-4">
                No external events yet. Add meetings or commitments to block time.
              </p>
              <Button onClick={() => setOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Your First Event
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {sortedDates.map((dateStr) => {
            const date = new Date(dateStr);
            const dayItems = itemsByDate.get(dateStr) || [];
            const totalMinutes = dayItems.reduce((sum, item) => sum + item.durationMinutes, 0);

            return (
              <Card key={dateStr}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">
                        {format(date, "EEEE")} - {formatDateMDY(date)}
                      </CardTitle>
                      <CardDescription>
                        {dayItems.length} event{dayItems.length !== 1 ? "s" : ""} · {totalMinutes} minutes blocked
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {dayItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start justify-between p-3 rounded-lg border bg-card"
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-medium">{item.title}</h3>
                            <Badge variant="secondary">{item.durationMinutes}m</Badge>
                            {item.startTime && item.endTime && (
                              <Badge variant="outline">
                                <Clock className="h-3 w-3 mr-1" />
                                {item.startTime} - {item.endTime}
                              </Badge>
                            )}
                            {item.recurrenceType && item.recurrenceType !== "none" && (
                              <Badge variant="default" className="bg-blue-600">
                                🔁 {item.recurrenceType.charAt(0).toUpperCase() + item.recurrenceType.slice(1)}
                              </Badge>
                            )}
                            {item.parentEventId && (
                              <Badge variant="outline" className="text-xs">
                                Recurring instance
                              </Badge>
                            )}
                          </div>
                          {item.notes && (
                            <p className="text-sm text-muted-foreground">{item.notes}</p>
                          )}
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDelete(item.id, item.recurrenceType !== "none")}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
