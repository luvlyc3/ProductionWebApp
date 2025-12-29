/**
 * Convert 24-hour time format (HH:mm) to 12-hour format with AM/PM
 * @param time24 - Time in 24-hour format (e.g., "14:30")
 * @returns Time in 12-hour format (e.g., "2:30 PM")
 */
export function formatTime12Hour(time24: string | null): string {
  if (!time24 || !time24.match(/^\d{2}:\d{2}$/)) {
    return "";
  }

  const [hourStr, minute] = time24.split(":");
  let hour = parseInt(hourStr);
  const period = hour >= 12 ? "PM" : "AM";

  if (hour === 0) {
    hour = 12;
  } else if (hour > 12) {
    hour -= 12;
  }

  return `${hour}:${minute} ${period}`;
}
