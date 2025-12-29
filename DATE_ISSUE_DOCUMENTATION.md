# Date Display Issue - Technical Documentation

## Executive Summary

The Goal Execution Engine is experiencing persistent timezone-related date display issues in the **Weekly Plan** and **Calendar** pages. When a user in Central Time (Dallas, TX - UTC-6) selects a date like **12/30/2025**, it displays as **12/28/2025** (two days earlier). However, **Today's Plan** page displays dates correctly.

---

## Current Status

### Working Correctly ✅
- **Today's Plan page** - Shows correct dates
- **Date storage in database** - Dates are stored as VARCHAR strings in YYYY-MM-DD format
- **Backend API** - Returns date strings correctly

### Not Working ❌
- **Weekly Plan page** - Shows dates one day earlier than actual
- **Calendar page** - Shows dates one day earlier when displaying external events

---

## Technical Background

### User Context
- **Location**: Dallas, Texas
- **Timezone**: Central Time (CST/CDT)
- **UTC Offset**: UTC-6 (CST) or UTC-5 (CDT)
- **Example Issue**: Selects 12/30/2025 → Displays as 12/28/2025

### Architecture Overview

**Database Schema** (MySQL/TiDB):
```typescript
// All date fields are VARCHAR, not DATE columns
export const externalItems = mysqlTable("external_items", {
  date: varchar("date", { length: 10 }).notNull(), // Format: "YYYY-MM-DD"
  // ... other fields
});

export const scheduledTasks = mysqlTable("scheduled_tasks", {
  date: varchar("date", { length: 10 }).notNull(), // Format: "YYYY-MM-DD"
  // ... other fields
});
```

**Backend** (Express + tRPC):
- Dates are stored and retrieved as strings
- No Date object conversion on the backend
- API returns: `{ date: "2025-12-30" }`

**Frontend** (React 19):
- tRPC client receives date strings from API
- Some pages display correctly, others don't

---

## Root Cause Analysis

### What We've Tried

#### Attempt 1: parseLocalDate() on Backend ❌
**Problem**: Used `new Date(dateString)` which interprets as UTC midnight
```typescript
// WRONG: Interprets "2025-12-30" as UTC midnight
const date = new Date("2025-12-30"); 
// Result: 2025-12-29 18:00:00 CST (shifted back 6 hours)
```

**Fix Attempted**: Created `parseLocalDate()` to force local timezone
```typescript
function parseLocalDate(dateStr: string): Date {
  return new Date(dateStr + "T00:00:00"); // Force local midnight
}
```

**Result**: This helped but didn't fully solve the issue.

#### Attempt 2: dateToLocalString() on Frontend ❌
**Problem**: When dates come back from tRPC as Date objects, calling `.toISOString()` converts to UTC
```typescript
// WRONG: Converts to UTC, shifts date back
const dateStr = item.date.toISOString().split("T")[0];
```

**Fix Attempted**: Created `dateToLocalString()` to extract local date components
```typescript
function dateToLocalString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
```

**Result**: Made it worse - now showing 2 days off instead of 1.

#### Attempt 3: Store Dates as VARCHAR Strings ✅ (Partial)
**Change**: Converted all DATE columns to VARCHAR(10) in database schema
```sql
-- Before: date DATE
-- After: date VARCHAR(10)
```

**Backend**: Removed all Date object conversions, work with strings directly
**Frontend**: Should receive strings directly from tRPC

**Result**: Today's Plan works correctly, but Weekly Plan and Calendar still broken.

---

## Current Implementation

### Database Layer
```typescript
// drizzle/schema.ts
export const externalItems = mysqlTable("external_items", {
  id: int("id").primaryKey().autoincrement(),
  userId: varchar("user_id", { length: 255 }).notNull(),
  date: varchar("date", { length: 10 }).notNull(), // "YYYY-MM-DD"
  title: varchar("title", { length: 255 }).notNull(),
  duration: int("duration").notNull(),
  // ...
});
```

### Backend API
```typescript
// server/routers.ts - External Items Router
externalItems: {
  list: protectedProcedure
    .input(z.object({ 
      startDate: z.string().optional(),
      endDate: z.string().optional() 
    }))
    .query(async ({ ctx, input }) => {
      // Returns array of objects with date as string
      return db.getExternalItems(ctx.user.id, input.startDate, input.endDate);
    }),
  
  create: protectedProcedure
    .input(z.object({
      date: z.string(), // "YYYY-MM-DD"
      title: z.string(),
      duration: z.number(),
      // ...
    }))
    .mutation(async ({ ctx, input }) => {
      // Stores date string directly, no conversion
      return db.createExternalItem(ctx.user.id, input);
    }),
}
```

### Frontend - Today's Plan (WORKING ✅)
```typescript
// client/src/pages/TodayPlan.tsx
const { data: externalEvents } = trpc.externalItems.list.useQuery({
  startDate: todayStr, // "2025-12-29"
  endDate: todayStr,
});

// Display
{externalEvents?.map(event => (
  <div key={event.id}>
    {event.title} - {event.date} {/* Shows correct date */}
  </div>
))}
```

### Frontend - Calendar (NOT WORKING ❌)
```typescript
// client/src/pages/Calendar.tsx
const { data: items } = trpc.externalItems.list.useQuery({});

// Display - THIS IS WHERE THE BUG LIKELY IS
{items?.map(item => {
  // item.date should be a string "2025-12-30"
  // But it might be coming as a Date object due to tRPC/superjson serialization
  return (
    <div key={item.id}>
      {item.title} - {item.date} {/* Shows wrong date */}
    </div>
  );
})}
```

### Frontend - Weekly Plan (NOT WORKING ❌)
```typescript
// client/src/pages/WeeklyPlan.tsx
const weekDates = getWeekDates(new Date()); // Gets 7 days starting from today

// Display
{weekDates.map(dateStr => {
  // dateStr is "2025-12-29" but displays as "2025-12-28"
  return <div>{dateStr}</div>;
})}
```

---

## Hypothesis: tRPC Superjson Serialization Issue

### The Likely Culprit

tRPC uses **superjson** for serialization, which automatically converts Date objects during transport:

```typescript
// server/routers.ts uses superjson
import superjson from 'superjson';

// When MySQL returns a row with a VARCHAR date field,
// Drizzle ORM might be converting it to a Date object
// Then superjson serializes it for transport
// Then the client deserializes it back to a Date object
```

### Why Today's Plan Works But Others Don't

**Today's Plan**: Likely displays the date string directly without additional processing

**Calendar & Weekly Plan**: Likely perform date calculations or formatting that trigger timezone conversions

---

## Recommended Investigation Steps

### 1. Verify tRPC Response Type
Add console logging to see what type `item.date` actually is:

```typescript
// In Calendar.tsx
const { data: items } = trpc.externalItems.list.useQuery({});

console.log('Items from API:', items);
console.log('First item date type:', typeof items?.[0]?.date);
console.log('First item date value:', items?.[0]?.date);
```

**Expected**: `typeof` should be `"string"` and value should be `"2025-12-30"`  
**Actual**: Might be `"object"` (Date instance)

### 2. Check Drizzle ORM Behavior
Verify that Drizzle is not auto-converting VARCHAR to Date:

```typescript
// In server/db.ts
export async function getExternalItems(userId: string, startDate?: string, endDate?: string) {
  const items = await db.select().from(externalItems)
    .where(eq(externalItems.userId, userId));
  
  console.log('Raw DB result:', items[0]);
  console.log('Date field type:', typeof items[0]?.date);
  
  return items;
}
```

### 3. Inspect Network Response
Open browser DevTools → Network tab → Find the tRPC call → Check response:

```json
{
  "result": {
    "data": [
      {
        "id": 1,
        "date": "2025-12-30",  // Should be string, not object
        "title": "Meeting"
      }
    ]
  }
}
```

### 4. Check getWeekDates() Function
The Weekly Plan uses a `getWeekDates()` utility that might have timezone issues:

```typescript
// Find this function in client/src/lib/dateUtils.ts
function getWeekDates(startDate: Date): string[] {
  // This function might be using Date methods that trigger UTC conversion
}
```

---

## Proposed Solutions

### Solution 1: Force String Type in tRPC Schema (Recommended)
Explicitly tell tRPC that dates are strings, not Date objects:

```typescript
// server/routers.ts
import { z } from 'zod';

// Define explicit output schema
const ExternalItemSchema = z.object({
  id: z.number(),
  date: z.string(), // Explicitly string
  title: z.string(),
  duration: z.number(),
});

externalItems: {
  list: protectedProcedure
    .output(z.array(ExternalItemSchema)) // Enforce string type
    .query(async ({ ctx, input }) => {
      const items = await db.getExternalItems(ctx.user.id);
      // Ensure dates are strings
      return items.map(item => ({
        ...item,
        date: String(item.date), // Force string conversion
      }));
    }),
}
```

### Solution 2: Disable Superjson Date Serialization
Configure tRPC to not auto-convert dates:

```typescript
// server/_core/trpc.ts or wherever tRPC is configured
import superjson from 'superjson';

// Disable automatic Date serialization
superjson.registerCustom<Date, string>(
  {
    isApplicable: (v): v is Date => v instanceof Date,
    serialize: (v) => v.toISOString(),
    deserialize: (v) => v, // Return as string, don't convert back to Date
  },
  'Date'
);
```

### Solution 3: Client-Side Date String Handling
Ensure all date display code treats dates as strings:

```typescript
// client/src/pages/Calendar.tsx
const { data: items } = trpc.externalItems.list.useQuery({});

{items?.map(item => {
  // Force string conversion if it's a Date object
  const dateStr = item.date instanceof Date 
    ? item.date.toISOString().split('T')[0] 
    : item.date;
  
  return <div>{dateStr}</div>;
})}
```

### Solution 4: Use Unix Timestamps Instead
Store dates as integers (Unix timestamps) to avoid all timezone issues:

```typescript
// Database: store as INT (milliseconds since epoch)
date: int("date").notNull(), // 1735516800000

// Backend: convert to/from timestamps
const dateTimestamp = new Date(dateStr + "T00:00:00").getTime();

// Frontend: convert back to local date string
const dateStr = new Date(timestamp).toLocaleDateString('en-US');
```

---

## Testing Checklist

Once a fix is implemented, verify:

- [ ] Create external event for 12/30/2025 in Calendar page
- [ ] Verify it displays as 12/30/2025 immediately after creation
- [ ] Refresh page and verify it still shows 12/30/2025
- [ ] Navigate to Weekly Plan and verify 12/30/2025 shows correctly
- [ ] Navigate to Today's Plan and verify it still works
- [ ] Test with different timezones (change system timezone to PST, EST)
- [ ] Test creating events for dates in different months/years

---

## Files to Review

### Critical Files
1. **`server/routers.ts`** - tRPC API endpoints (lines 360-400, externalItems router)
2. **`client/src/pages/Calendar.tsx`** - Calendar display logic (line 102 had `.toISOString()` issue)
3. **`client/src/pages/WeeklyPlan.tsx`** - Weekly plan display logic
4. **`client/src/lib/dateUtils.ts`** - Date utility functions (getWeekDates, etc.)
5. **`server/_core/trpc.ts`** - tRPC configuration with superjson

### Supporting Files
6. **`drizzle/schema.ts`** - Database schema definitions
7. **`server/db.ts`** - Database query functions
8. **`client/src/lib/dateFormat.ts`** - Date formatting utilities

---

## Contact Information

**User Location**: Dallas, Texas (Central Time)  
**Current Date**: December 29, 2025  
**Issue Severity**: High - Blocks user from sharing app for testing

---

## Additional Notes

The fact that **Today's Plan works correctly** while **Calendar and Weekly Plan don't** suggests the issue is in the **display/rendering logic** of those specific pages, not in the database or API layer. The dates are being stored and retrieved correctly, but something in the Calendar and Weekly Plan components is triggering a timezone conversion.

The most likely culprit is either:
1. tRPC/superjson auto-converting VARCHAR strings to Date objects during serialization
2. The `getWeekDates()` utility function using Date methods that trigger UTC conversion
3. React component code calling Date methods (`.toISOString()`, `.getTime()`, etc.) on what should be strings

I recommend starting with **Solution 1** (explicit string types in tRPC schema) as it's the most straightforward and aligns with our decision to store dates as strings.
