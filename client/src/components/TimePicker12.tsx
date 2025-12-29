import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface TimePicker12Props {
  value: string; // 24-hour format HH:mm
  onChange: (value: string) => void; // Returns 24-hour format HH:mm
  id?: string;
}

export function TimePicker12({ value, onChange, id }: TimePicker12Props) {
  const [hour, setHour] = useState("12");
  const [minute, setMinute] = useState("00");
  const [period, setPeriod] = useState<"AM" | "PM">("PM");

  // Parse 24-hour format to 12-hour format
  useEffect(() => {
    if (value && value.match(/^\d{2}:\d{2}$/)) {
      const [h, m] = value.split(":").map(Number);
      setMinute(m.toString().padStart(2, "0"));
      
      if (h === 0) {
        setHour("12");
        setPeriod("AM");
      } else if (h < 12) {
        setHour(h.toString());
        setPeriod("AM");
      } else if (h === 12) {
        setHour("12");
        setPeriod("PM");
      } else {
        setHour((h - 12).toString());
        setPeriod("PM");
      }
    }
  }, [value]);

  // Convert 12-hour format to 24-hour format
  const updateValue = (newHour: string, newMinute: string, newPeriod: "AM" | "PM") => {
    let h = parseInt(newHour);
    if (isNaN(h) || h < 1 || h > 12) return;
    
    if (newPeriod === "AM") {
      if (h === 12) h = 0;
    } else {
      if (h !== 12) h += 12;
    }
    
    const m = parseInt(newMinute);
    if (isNaN(m) || m < 0 || m > 59) return;
    
    const formatted = `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
    onChange(formatted);
  };

  const handleHourChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/\D/g, "");
    if (val.length > 2) val = val.slice(0, 2);
    const num = parseInt(val);
    if (val === "" || (num >= 1 && num <= 12)) {
      setHour(val);
      if (val.length === 2) {
        updateValue(val, minute, period);
      }
    }
  };

  const handleMinuteChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/\D/g, "");
    if (val.length > 2) val = val.slice(0, 2);
    const num = parseInt(val);
    if (val === "" || num <= 59) {
      setMinute(val.padStart(2, "0"));
      if (val.length === 2) {
        updateValue(hour, val, period);
      }
    }
  };

  const handlePeriodChange = (newPeriod: "AM" | "PM") => {
    setPeriod(newPeriod);
    updateValue(hour, minute, newPeriod);
  };

  return (
    <div className="flex items-center gap-2" id={id}>
      <Input
        type="text"
        value={hour}
        onChange={handleHourChange}
        onBlur={() => {
          if (hour) {
            const padded = hour.padStart(2, "0");
            setHour(padded);
            updateValue(padded, minute, period);
          }
        }}
        placeholder="12"
        className="w-16 text-center"
        maxLength={2}
      />
      <span className="text-lg">:</span>
      <Input
        type="text"
        value={minute}
        onChange={handleMinuteChange}
        placeholder="00"
        className="w-16 text-center"
        maxLength={2}
      />
      <Select value={period} onValueChange={handlePeriodChange}>
        <SelectTrigger className="w-20">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="AM">AM</SelectItem>
          <SelectItem value="PM">PM</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
