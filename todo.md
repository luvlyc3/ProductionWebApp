# Goal Execution Engine - TODO

## Phase 1: Database Schema & Planning
- [x] Design and implement database schema for goals, milestones, action items
- [x] Add capacity model tables (daily capacity, overrides, external events)
- [x] Add scheduling mode and user preferences tables
- [x] Run database migrations

## Phase 2: Core Scheduling Engine
- [x] Implement shared prioritized task queue logic
- [x] Build Flexible To-Do List scheduler strategy
- [x] Build Time Blocking scheduler strategy
- [x] Implement capacity calculation with external events
- [x] Add task splitting logic for multi-day tasks
- [x] Implement feasibility checking algorithm

## Phase 3: tRPC API Endpoints
- [x] Goal CRUD endpoints (create, read, update, delete, activate/deactivate)
- [x] Milestone CRUD endpoints
- [x] Action item CRUD endpoints
- [x] Capacity management endpoints (set default, add overrides)
- [x] External event CRUD endpoints
- [x] Scheduling mode toggle endpoint
- [x] Daily plan generation endpoint
- [x] Daily check-in/rescheduling endpoint
- [x] Feasibility check endpoint

## Phase 4: Goal Management UI
- [x] Goal inbox page with list view
- [x] Active goals dashboard (max 4 enforcement)
- [x] Goal creation/edit form with due date picker
- [x] Goal decomposition UI (milestones and action items)
- [x] Time estimate input for action items
- [x] Goal priority and status indicators

## Phase 5: Scheduling & Daily Plan UI
- [x] Scheduling mode selector (Flexible vs Time Blocking)
- [x] Flexible To-Do List view (ordered tasks with capacity totals)
- [x] Time Blocking calendar view (timeline with blocks)
- [x] Daily plan page showing today's scheduled tasks
- [x] Task completion checkbox and marking interface
- [x] Daily check-in flow for rescheduling

## Phase 6: Capacity & External Events
- [x] User settings page for default daily capacity
- [x] Per-date capacity override interface
- [x] External events calendar integration UI
- [x] External event creation form (date, duration, title)
- [x] Capacity visualization (available vs used)
- [x] Work hours configuration for Time Blocking mode

## Phase 7: Rescheduling & Feasibility
- [x] Automatic daily rescheduling logic
- [x] Incomplete task handling (return to backlog)
- [x] Feasibility warning system
- [x] At-risk goal indicators
- [x] Explanation messages for scheduling decisions
- [x] Deadline conflict resolution UI

## Phase 8: Testing
- [x] Unit tests for scheduling algorithms
- [x] Unit tests for capacity calculations
- [x] Unit tests for feasibility checks
- [x] Integration tests for goal workflow
- [x] Edge case tests (zero capacity, overloaded deadlines, mode switching)
- [x] End-to-end workflow tests

## Phase 9: Deployment
- [x] Final code review and cleanup
- [x] Create comprehensive checkpoint
- [x] Prepare deployment documentation
- [x] Deliver application to user
## Navigation and Accessibility Issues (Reported by User)
- [x] Fix DashboardLayout sidebar navigation to show all pages
- [x] Ensure Goal Inbox page is accessible from navigation
- [x] Ensure Active Goals page is accessible from navigation
- [x] Ensure Weekly Plan page is accessible from navigation
- [x] Ensure Calendar page is accessible from navigation
- [x] Ensure Settings page is accessible from navigation
- [x] Verify all pages render correctly
- [x] Test complete user workflow from goal creation to scheduling

## Milestone Due Date Feature (User Clarification)
- [x] Add dueDate field to milestones table in database schema
- [x] Run database migration for milestone due dates
- [x] Update createMilestone and updateMilestone functions to handle due dates
- [x] Update scheduling algorithm to prioritize by milestone due dates
- [x] Modify prioritized task queue to consider milestone due dates
- [x] Update Goal Detail page UI to show milestone due date input
- [x] Add date picker for milestone due dates in milestone creation/edit forms
- [x] Display milestone due dates in milestone list view
- [x] Test scheduling with milestone due dates set
- [x] Verify scheduling hierarchy: Goal due date → Milestone due date → Action item order

## Critical Bug Fixes (User Reported)
- [x] Fix insertId NaN error in createGoal function
- [x] Fix insertId NaN error in createMilestone function
- [x] Fix insertId NaN error in createActionItem function
- [x] Fix 404 navigation error after goal update
- [x] Make milestone due date mandatory (currently optional)
- [x] Improve UI design and visual polish
- [x] Test all CRUD operations work without errors
- [x] Verify no page refreshes needed to see created items

## External Events & Time Format Improvements (User Requested)
- [x] Fix external event creation insertId error
- [x] Change time inputs from 24-hour to 12-hour format with AM/PM
- [x] Display external events on Today's Plan page alongside scheduled tasks
- [x] Sort Today's Plan by time when external events are present
- [x] Test external event creation works without errors

## Recurring External Events Feature (User Requested)
- [x] Add recurring pattern fields to externalItems schema (recurrenceType, recurrenceEndDate, parentEventId)
- [x] Run database migration for recurring fields
- [x] Implement recurring event generation logic (daily, weekly, monthly)
- [x] Add recurring options to Calendar UI (repeat type, end date)
- [x] Display recurring event indicator in event list
- [x] Test creating daily recurring events
- [x] Test creating weekly recurring events
- [x] Test creating monthly recurring events

## Weekly Capacity Chart Feature (User Requested)
- [x] Create API endpoint to calculate weekly capacity utilization
- [x] Calculate available capacity per day (default capacity - external events - capacity overrides)
- [x] Calculate scheduled time per day (sum of scheduled action items)
- [x] Build WeeklyCapacityChart component with bar visualization
- [x] Add color coding: green (<80%), yellow (80-100%), red (>100%)
- [x] Integrate chart into Weekly Plan page
- [x] Test capacity calculations with various scenarios

## Navigation and Date Bug Fixes (User Reported)
- [x] Fix "View Inbox" button 404 error on Active Goals page
- [x] Fix "Go to Inbox" button 404 error on Active Goals empty state
- [x] Fix "Back to Goals" button 404 error on Goal Detail page
- [x] Fix date offset in Weekly Plan (showing Dec 28 instead of Dec 29)
- [x] Fix date offset in Calendar page
- [x] Add checkbox functionality for external events on Today's Plan
- [x] Change all date displays from yyyy-mm-dd to mm/dd/yyyy format
- [x] Update date inputs to use mm/dd/yyyy format

## Dashboard with Productivity Metrics (User Requested)
- [x] Design dashboard metrics structure (goal completion, milestone progress, daily productivity)
- [x] Create API endpoint for goal completion statistics
- [x] Create API endpoint for milestone progress metrics
- [x] Create API endpoint for daily/weekly productivity data
- [x] Create API endpoint for historical trends (last 7/30 days)
- [x] Create API endpoint for completed tasks history with pagination
- [x] Create API endpoint for completed goals archive
- [x] Build Dashboard page component with grid layout
- [x] Create GoalCompletionCard component with percentage visualization
- [x] Create MilestoneProgressCard component with progress bars
- [x] Create DailyProductivityChart component with line/bar chart
- [x] Create WeeklyPerformanceChart component
- [x] Create GoalHealthIndicators component (on-track, at-risk, overdue)
- [x] Build Accomplishment History page with completed tasks timeline
- [x] Create CompletedTasksList component with date grouping
- [x] Create CompletedGoalsArchive component
- [x] Add filter options (date range, goal, milestone)
- [x] Add Dashboard and History to navigation menu
- [x] Test all metrics calculations with sample data
- [x] Verify charts render correctly with different data ranges
- [x] Test accomplishment history with various completion dates

## Bug: External Events Not Displaying After Creation (User Reported)
- [x] Investigate Calendar page external event creation flow
- [x] Identify why events don't appear after being added
- [x] Fix the bug (changed from refetch() to utils.invalidate() pattern)
- [x] Test that events appear immediately after creation
- [x] Verify events persist after page refresh

## Bug: Date Off-by-One Error in External Events (User Reported)
- [x] Investigate date input handling in Calendar page
- [x] Identify timezone conversion issue causing date to be one day earlier
- [x] Fix date input to preserve local date without timezone conversion (created parseLocalDate utility)
- [x] Test that selecting 12/29 saves as 12/29 (not 12/28)
- [x] Verify external events appear on correct day in Weekly Plan

## Bug: Date Display Off-by-One in Calendar and Weekly Plan (User Reported)
- [x] Investigate how Calendar page displays dates from database
- [x] Investigate how Weekly Plan displays dates
- [x] Fix date display to show correct local dates (created dateToLocalString utility)
- [x] Test that 12/30/2025 event shows as 12/30 (not 12/29)
- [x] Test that Weekly Plan shows correct current date (Dec 29, not Dec 28)
- [x] Verify Today's Plan continues to work correctly

## CRITICAL BUG: Double Date Shift (User Reported)
- [x] Investigate why 12/30 input shows as 12/28 (2 days off)
- [x] Check if parseLocalDate is causing issues with Date objects from DB
- [x] Verify date flow: input → backend → database → API response → frontend display
- [x] Fix the double conversion issue (changed all date columns to VARCHAR strings)
- [x] Test that 12/30 input shows as 12/30 in UI

## Onboarding Tutorial Feature (User Requested)
- [x] Design onboarding flow (welcome → create goal → add milestones → set capacity → generate schedule)
- [x] Create onboarding state management (track completion, allow skip/restart)
- [x] Build OnboardingTooltip component with positioning and styling
- [x] Add onboarding steps to Goal Inbox page (create first goal)
- [x] Add onboarding steps to Goal Detail page (add milestones and action items)
- [x] Add onboarding steps to Settings page (set daily capacity)
- [x] Add onboarding steps to Today's Plan page (generate schedule, complete tasks)
- [x] Create welcome modal with overview and start button
- [x] Add progress indicator showing current step
- [x] Add skip/complete onboarding functionality
- [x] Store onboarding completion status in database
- [x] Test onboarding flow end-to-end

## Mobile Responsiveness Feature (User Requested)
- [x] Design mobile navigation strategy (collapsible sidebar, hamburger menu)
- [x] Update DashboardLayout for mobile breakpoints
- [x] Make sidebar collapsible on mobile with smooth animations
- [x] Add hamburger menu button for mobile navigation
- [x] Optimize Today's Plan page for mobile (stack cards vertically)
- [x] Optimize Active Goals page for mobile (responsive grid)
- [x] Optimize Goal Detail page for mobile (stack sections)
- [x] Optimize Weekly Plan page for mobile (horizontal scroll for calendar)
- [x] Optimize Calendar page for mobile (responsive event list)
- [x] Optimize Dashboard page for mobile (stack metric cards)
- [x] Optimize History page for mobile (compact list view)
- [x] Make all buttons and interactive elements touch-friendly (min 44px)
- [x] Test on various mobile screen sizes (320px, 375px, 428px)
- [x] Test touch interactions and gestures
- [x] Verify all pages are scrollable and accessible on mobile

## Date Display Fix - Architect's Solution (User Requested)
- [x] Add explicit z.string() output schemas to all tRPC endpoints returning dates
- [x] Update externalItems.list endpoint with output schema
- [x] Update externalItems.getById endpoint with output schema
- [x] Update scheduledTasks endpoints with output schemas
- [x] Update goals endpoints with output schemas
- [x] Update milestones endpoints with output schemas
- [x] Update actionItems endpoints with output schemas
- [x] Fix dateToLocalString to use getFullYear/getMonth/getDate
- [x] Test Calendar page date display
- [x] Test Weekly Plan date display
- [x] Test Today's Plan still works correctly
- [x] Verify no timezone shifts occur
