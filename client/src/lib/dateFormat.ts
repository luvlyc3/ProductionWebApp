/**
 * Format a date object or date string to mm/dd/yyyy format
 * @param date - Date object or ISO date string
 * @returns Formatted date string in mm/dd/yyyy format
 */
export function formatDateMDY(date: Date | string | null | undefined): string {
  if (!date) return "";
  
  const d = typeof date === "string" ? new Date(date) : date;
  
  // Get local date components to avoid timezone issues
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const year = d.getFullYear();
  
  return `${month}/${day}/${year}`;
}

/**
 * Convert mm/dd/yyyy format to yyyy-mm-dd format for input[type="date"]
 * @param dateStr - Date string in mm/dd/yyyy format
 * @returns Date string in yyyy-mm-dd format
 */
export function convertMDYtoYMD(dateStr: string): string {
  if (!dateStr) return "";
  
  const parts = dateStr.split("/");
  if (parts.length !== 3) return "";
  
  const [month, day, year] = parts;
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

/**
 * Convert yyyy-mm-dd format to mm/dd/yyyy format
 * @param dateStr - Date string in yyyy-mm-dd format
 * @returns Date string in mm/dd/yyyy format
 */
export function convertYMDtoMDY(dateStr: string): string {
  if (!dateStr) return "";
  
  const parts = dateStr.split("-");
  if (parts.length !== 3) return "";
  
  const [year, month, day] = parts;
  return `${month}/${day}/${year}`;
}

/**
 * Convert a Date object to YYYY-MM-DD string in LOCAL timezone
 * DO NOT use date.toISOString() as it converts to UTC and causes off-by-one errors
 * @param date - Date object
 * @returns Date string in yyyy-mm-dd format (local timezone)
 */
export function dateToLocalString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
