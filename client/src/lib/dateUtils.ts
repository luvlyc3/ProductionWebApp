/**
 * Utility functions for consistent date handling across the application
 * All functions work with local timezone to avoid off-by-one errors
 */

/**
 * Get today's date in YYYY-MM-DD format in local timezone
 */
export function getTodayLocal(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Add days to a date string and return in YYYY-MM-DD format
 */
export function addDaysToDateString(dateStr: string, days: number): string {
  const date = new Date(dateStr + 'T00:00:00'); // Parse as local midnight
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Format a date string (YYYY-MM-DD) to MM/DD/YYYY
 */
export function formatDateDisplay(dateStr: string | Date | null): string {
  if (!dateStr) return '';
  
  let date: Date;
  if (typeof dateStr === 'string') {
    // Parse as local date
    date = new Date(dateStr + 'T00:00:00');
  } else {
    date = dateStr;
  }
  
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const year = date.getFullYear();
  return `${month}/${day}/${year}`;
}

/**
 * Convert MM/DD/YYYY to YYYY-MM-DD for database storage
 */
export function parseDisplayDate(displayDate: string): string {
  const parts = displayDate.split('/');
  if (parts.length !== 3) return displayDate;
  const [month, day, year] = parts;
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}

/**
 * Get day of week name from date string
 */
export function getDayName(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00');
  return date.toLocaleDateString('en-US', { weekday: 'short' });
}

/**
 * Get month and day from date string (e.g., "Dec 29")
 */
export function getMonthDay(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00');
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/**
 * Converts a Date object to "YYYY-MM-DD" without timezone shifting.
 * Uses local getters to stay in the user's current timezone.
 */
export function formatDateToLocalString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Generates an array of 7 date strings (YYYY-MM-DD) starting from a specific date.
 * This avoids the 1-2 day shift by using local date incrementing.
 */
export function getWeekDates(anchorDate: Date = new Date()): string[] {
  const dates: string[] = [];
  
  // Create a copy to avoid mutating the original
  const tempDate = new Date(anchorDate);
  
  // Find Sunday of the current week (local time)
  const dayOfWeek = tempDate.getDay(); 
  tempDate.setDate(tempDate.getDate() - dayOfWeek);

  for (let i = 0; i < 7; i++) {
    dates.push(formatDateToLocalString(tempDate));
    tempDate.setDate(tempDate.getDate() + 1); // Move to next day locally
  }
  
  return dates;
}

/**
 * Ensures any input (Date or String) is returned as a YYYY-MM-DD string.
 * Use this in components when you aren't sure what tRPC returned.
 */
export function safeDateString(input: string | Date | unknown): string {
  if (input instanceof Date) {
    return formatDateToLocalString(input);
  }
  if (typeof input === 'string') {
    // If it contains a T (ISO string), split it. Otherwise return as is.
    return input.includes('T') ? input.split('T')[0] : input;
  }
  return String(input);
}
