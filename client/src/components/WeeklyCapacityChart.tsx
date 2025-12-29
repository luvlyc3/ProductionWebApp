import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export interface DayCapacity {
  date: string;
  dayOfWeek: string;
  availableMinutes: number;
  scheduledMinutes: number;
  externalMinutes: number;
  utilizationPercent: number;
  status: "under" | "near" | "over";
}

interface WeeklyCapacityChartProps {
  data: DayCapacity[];
}

function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function WeeklyCapacityChart({ data }: WeeklyCapacityChartProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case "under":
        return "bg-green-500";
      case "near":
        return "bg-yellow-500";
      case "over":
        return "bg-red-500";
      default:
        return "bg-gray-400";
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case "under":
        return "Under capacity";
      case "near":
        return "Near capacity";
      case "over":
        return "Overbooked";
      default:
        return "Unknown";
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Weekly Capacity Overview</CardTitle>
        <CardDescription>
          Scheduled time vs available capacity for each day
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {data.map((day) => {
            const utilizationHeight = Math.min(day.utilizationPercent, 150); // Cap at 150% for display
            const barColor = getStatusColor(day.status);

            return (
              <div key={day.date} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-3 min-w-[120px]">
                    <span className="font-medium w-12">{day.dayOfWeek}</span>
                    <span className="text-muted-foreground">
                      {new Date(day.date).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <div className="text-right">
                      <div className="text-muted-foreground">Scheduled</div>
                      <div className="font-medium">
                        {formatMinutes(day.scheduledMinutes)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-muted-foreground">Available</div>
                      <div className="font-medium">
                        {formatMinutes(day.availableMinutes)}
                      </div>
                    </div>
                    <div className="text-right min-w-[80px]">
                      <div className="text-muted-foreground">Utilization</div>
                      <div className={`font-semibold ${
                        day.status === "over" ? "text-red-600" :
                        day.status === "near" ? "text-yellow-600" :
                        "text-green-600"
                      }`}>
                        {day.utilizationPercent}%
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bar visualization */}
                <div className="relative h-8 bg-muted rounded-md overflow-hidden">
                  <div
                    className={`h-full ${barColor} transition-all duration-300 flex items-center justify-end pr-2`}
                    style={{ width: `${utilizationHeight}%` }}
                  >
                    {day.utilizationPercent > 10 && (
                      <span className="text-xs font-medium text-white">
                        {day.utilizationPercent}%
                      </span>
                    )}
                  </div>
                  {/* 100% marker */}
                  <div className="absolute left-0 top-0 h-full w-full pointer-events-none">
                    <div className="absolute h-full border-r-2 border-dashed border-gray-400" style={{ left: "100%" }} />
                  </div>
                </div>

                {/* Status indicator */}
                <div className="flex items-center gap-2 text-xs">
                  <div className={`w-2 h-2 rounded-full ${barColor}`} />
                  <span className="text-muted-foreground">{getStatusText(day.status)}</span>
                  {day.externalMinutes > 0 && (
                    <span className="text-muted-foreground">
                      · {formatMinutes(day.externalMinutes)} blocked by external events
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-6 pt-4 border-t flex items-center gap-6 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-green-500" />
            <span>Under 80%</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-yellow-500" />
            <span>80-100%</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-red-500" />
            <span>Over 100%</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
