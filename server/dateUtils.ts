/**
 * Server-side date utilities
 * 
 * NOTE: Dates are now stored as VARCHAR strings (YYYY-MM-DD) in the database,
 * not as DATE columns. This eliminates all timezone conversion issues.
 */

/**
 * Convert a Date object or date string to YYYY-MM-DD format
 * Handles both Date objects and strings for backward compatibility
 */
export function toDateString(date: Date | string): string {
  if (typeof date === 'string') {
    // Already a string, return as-is (assume it's in YYYY-MM-DD format)
    return date;
  }
  // Date object - convert to YYYY-MM-DD in UTC
  // (We use UTC here because we want the ISO date, not local date)
  return date.toISOString().split('T')[0];
}

/**
 * Get today's date as YYYY-MM-DD string
 */
export function getTodayString(): string {
  return new Date().toISOString().split('T')[0];
}
