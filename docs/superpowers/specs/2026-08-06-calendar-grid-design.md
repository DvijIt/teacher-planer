# Calendar Grid Component Design
**Date:** 2026-08-06  
**Author:** Claude Code  
**Status:** Design Approved

---

## 1. Overview

A reusable, self-contained calendar library module for Nuxt that provides a custom scheduling grid with multiple views (week/day/month), full CRUD support, drag-drop interactions, and overlap handling. Designed for extraction to a standalone package and integration with the Teacher Planner's schedule module.

**Key Properties:**
- No domain-specific dependencies (lessons, groups, teachers)
- Generic `CalendarEvent` interface
- Modular composables and components
- TypeScript strict mode
- Light/dark theme support via shadcn-vue

---

## 2. Core Domain

### 2.1 Calendar Event Model

```typescript
interface CalendarEvent {
  id: string
  title: string
  description?: string
  start: string // ISO 8601
  end: string   // ISO 8601
  allDay?: boolean
  color?: 'blue' | 'green' | 'red' | 'amber' | 'violet' | 'slate'
  location?: string
}
```

### 2.2 Time Grid & Views

**Week View (Primary)**
- 7 day columns (Monday–Sunday)
- Vertical timeslots: 30-minute intervals
- Configurable work hours (default 00:00–24:00)
- Sticky time gutter (left), sticky day headers (top)
- Scroll-to-current-time on mount (if today in week)
- Responsive column width

**Day View**
- Single column, same timeslot grid
- Full-width event rendering

**Month View**
- Compact grid (6 weeks × 7 days)
- Event badges with "+N more" truncation
- Click day → navigate to day view
- Navigation via prev/next/today buttons

---

## 3. Architecture

### 3.1 Composables (Business Logic & State)

#### `useCalendarGrid.ts`
Generates the time grid structure for week/day views.

**Input:**
- `weekStartDate: Date`
- `workHoursStart?: number` (default 0)
- `workHoursEnd?: number` (default 24)
- `timeZone?: string` (uses system timezone if omitted)

**Output:**
```typescript
interface TimeSlot {
  hour: number
  minute: number
  time: string // "HH:MM"
  dateString: string // "YYYY-MM-DD"
}

interface DayColumn {
  date: Date
  label: string // "Mon 6 Aug"
  dayOfWeek: number
  isToday: boolean
  slots: TimeSlot[]
}

interface CalendarGridState {
  weekStart: Date
  columns: DayColumn[]
  allSlots: TimeSlot[]
}
```

**Uses:** `@internationalized/date` (CalendarDate, Time, getLocalTimeZone, startOfWeek, addDays), `date-fns` (format)

---

#### `useEventLayout.ts`
Computes overlap column-packing layout for events.

**Algorithm:**
1. Sort events by start time
2. Group overlapping events
3. For each group: assign column index and compute width/left percentage
4. Handle edge case: event spanning multiple slots within same hour

**Input:**
```typescript
interface EventLayoutInput {
  events: CalendarEvent[]
  gridStart: Date
  gridEnd: Date
  slotHeightPx: number
  columnWidth: number
}
```

**Output:**
```typescript
interface PositionedEvent extends CalendarEvent {
  column: number
  totalColumns: number
  top: number // px offset from grid start
  height: number // px
  left: number // %
  width: number // %
}
```

**Unit Tests:**
- 2+ overlapping events → equal width split
- 3+ events in chain (A–B overlap, B–C overlap) → all three share space
- All-day events (separate handling)
- Zero-duration events (point-in-time)

---

#### `useEventDrag.ts`
Handles drag-to-move event interactions.

**Behavior:**
- Pointer events (pointerdown/pointermove/pointerup)
- Snap to 15-minute grid
- Visual feedback: opacity reduction, placeholder
- Emits optimistic update event
- Rollback on API failure

**Output Events:**
```typescript
emit('eventMove', {
  eventId: string
  newStart: string // ISO 8601
  newEnd: string
})
```

---

#### `useEventResize.ts`
Handles drag-to-resize event interactions (week/day view only).

**Behavior:**
- Drag bottom edge of event card
- Snap to 15-minute grid
- Minimum duration: 15 minutes
- Emits optimistic update
- Rollback on failure

**Output Events:**
```typescript
emit('eventResize', {
  eventId: string
  newEnd: string // ISO 8601
})
```

---

#### `useCalendarEvents.ts`
Central CRUD state and API mutations.

**State:**
- `events: Ref<CalendarEvent[]>`
- `isLoading: Ref<boolean>`
- `error: Ref<string | null>`

**Methods:**
```typescript
const {
  events,
  isLoading,
  error,
  createEvent,      // (event: Omit<CalendarEvent, 'id'>) => Promise
  updateEvent,      // (id: string, updates: Partial<CalendarEvent>) => Promise
  deleteEvent,      // (id: string) => Promise
  moveEvent,        // (id: string, newStart: string, newEnd: string) => Promise
  resizeEvent,      // (id: string, newEnd: string) => Promise
  fetchEvents,      // (start: Date, end: Date) => Promise
} = useCalendarEvents()
```

**Optimistic Updates:** UI updates immediately, reverts on error (toast notification).

---

### 3.2 Components (UI/Presentation)

#### `CalendarRoot.vue`
Container and orchestrator for the calendar.

**Props:**
```typescript
interface Props {
  events: CalendarEvent[]
  currentView: 'week' | 'day' | 'month'
  startDate: Date
  isLoading?: boolean
}
```

**Emits:**
- `event:create`, `event:update`, `event:delete`
- `event:move`, `event:resize`
- `view:change`, `date:navigate`

**Layout:**
```
[Header: title, date nav buttons, view toggle]
[Content: active view component]
```

---

#### `CalendarWeekView.vue`
Week view with grid and event rendering.

**Uses:**
- `useCalendarGrid` → generates columns
- `useEventLayout` → positions events
- `CalendarTimeGutter` (left)
- `CalendarTimeGrid` (shared grid engine)
- `CalendarEventCard` (per event)
- `CalendarCurrentTimeLine` (if today in week)

---

#### `CalendarDayView.vue`
Single-day view, same grid as week (1 column).

---

#### `CalendarMonthView.vue`
Month grid with compact event display.

**Features:**
- 6-row × 7-col grid
- Event badges: max 2 visible, "+N more" link
- Day click → navigate to day view
- Mini calendar in sidebar (via shadcn `calendar` component)

---

#### `CalendarTimeGrid.vue`
Shared grid rendering engine for week/day views.

**Props:**
- `columns: DayColumn[]`
- `positionedEvents: PositionedEvent[]`
- `currentTimeLineTop?: number` (px, if today in week)

**Renders:**
- Time gutter (sticky left)
- Day headers (sticky top)
- Grid cells with 30-min slots
- Event cards positioned via CSS Grid or absolute positioning
- Current-time indicator (red line with time label)

---

#### `CalendarEventCard.vue`
Single event card with drag/resize handlers.

**Props:**
- `event: PositionedEvent`
- `draggable?: boolean`
- `resizable?: boolean`

**Features:**
- Colored left border (event.color)
- Title + optional time display
- Drag handlers (pointer events)
- Resize handle (bottom edge, drag icon)
- Click → open popover/sheet for details

**Styling:**
```css
.event-card {
  background-color: var(--color-bg-{event.color}-subtle);
  border-left: 2px solid var(--color-border-{event.color});
  color: var(--color-text-{event.color});
}
@media (prefers-color-scheme: dark) {
  /* dark mode overrides */
}
```

---

#### `CalendarEventForm.vue`
Form for creating/editing events.

**Fields:**
- Title (required, text)
- Description (optional, textarea)
- Start date & time
- End date & time
- All-day toggle
- Color picker
- Location (optional, text)

**Validation:** VeeValidate + Zod

**Uses:** shadcn-vue `form` components (input, textarea, select, etc.)

---

#### `CalendarEventPopover.vue`
Quick-view popover triggered by event card click.

**Content:**
- Title, time, location
- Edit / Delete buttons
- Link to full form (Sheet)

**Uses:** shadcn-vue `popover` component

---

#### `CalendarCurrentTimeLine.vue`
Horizontal line showing current time in week/day view.

**Features:**
- Updates every 60 seconds
- Shows time label (e.g., "14:32")
- Red/accent color
- Only visible if today is in the displayed week
- Positioned via computed `top` px value based on current time

**Uses:** `setInterval` for updates, computed property for positioning

---

#### `CalendarTimeGutter.vue`
Left sidebar showing hour labels (sticky on scroll).

**Renders:**
- 24 hours (or work hours range)
- Format: "00:00", "01:00", etc.
- Sticky positioning

---

### 3.3 Types

**File:** `types/calendar.ts`

```typescript
// Re-export all calendar-related types
export type { CalendarEvent, TimeSlot, DayColumn, PositionedEvent, ... }
export interface CalendarEventFormData { ... }
export interface CalendarGridConfig { ... }
```

---

### 3.4 Utils

**File:** `utils/calendar.ts`

Wrapper utilities over `@internationalized/date` and `date-fns`:

```typescript
export const getWeekStart = (date: Date, timeZone?: string): Date
export const getDayColumns = (weekStart: Date): DayColumn[]
export const isEventInSlot = (event: CalendarEvent, slot: TimeSlot): boolean
export const computeEventDuration = (start: string, end: string): number // minutes
export const snapToGrid = (time: Date, minutes: number): Date
export const formatEventTime = (start: string, end: string): string // "09:00–10:30"
```

---

## 4. Implementation Phases

### Phase 1: Grid & Types
- Define `CalendarEvent`, `TimeSlot`, `DayColumn`, `PositionedEvent` types
- Implement `useCalendarGrid.ts` (generate week/day columns)
- Implement `CalendarTimeGutter.vue` + `CalendarTimeGrid.vue` (static grid)
- Test: week grid renders correctly for any start date

### Phase 2: Event Rendering
- Implement `useCalendarEvents.ts` (state + mock data)
- Implement `CalendarEventCard.vue` (no drag/resize yet)
- Render events in grid without overlap handling
- Test: events appear in correct cells

### Phase 3: Overlap Layout
- Implement `useEventLayout.ts` (column-packing algorithm)
- Unit tests for overlap scenarios
- Integrate into `CalendarTimeGrid.vue`
- Test: overlapping events split width equally

### Phase 4: Drag & Resize
- Implement `useEventDrag.ts` + `useEventResize.ts`
- Connect to `CalendarEventCard.vue` handlers
- Snap-to-grid logic
- Test: events move/resize smoothly with 15-min snapping

### Phase 5: Forms & CRUD
- Implement `CalendarEventForm.vue` (VeeValidate + Zod)
- Implement `CalendarEventPopover.vue`
- Wire up create/edit/delete mutations
- Test: form validation, toast feedback

### Phase 6: Month View & Navigation
- Implement `CalendarMonthView.vue`
- `CalendarRoot.vue` with view switcher (Tabs/ToggleGroup)
- Date navigation (prev/next/today)
- Test: month view renders, day click works

### Phase 7: API Integration
- Replace mock data with server API calls
- Implement `server/api/events/index.get.ts`, `.post.ts`, `[id].patch.ts`, `.delete.ts`
- Optimistic updates + error rollback
- Test: real backend integration

### Phase 8: Polish
- Current-time indicator (`CalendarCurrentTimeLine.vue`)
- Keyboard accessibility (Tab, Enter, Escape)
- Dark mode styling
- Skeleton loading states
- Empty state messages

---

## 5. File Structure

```
app/
  components/
    calendar/
      CalendarRoot.vue
      CalendarWeekView.vue
      CalendarDayView.vue
      CalendarMonthView.vue
      CalendarTimeGrid.vue
      CalendarEventCard.vue
      CalendarEventForm.vue
      CalendarEventPopover.vue
      CalendarCurrentTimeLine.vue
      CalendarTimeGutter.vue
  composables/
    calendar/
      useCalendarGrid.ts
      useCalendarEvents.ts
      useEventLayout.ts
      useEventDrag.ts
      useEventResize.ts
  types/
    calendar.ts
  utils/
    calendar.ts
server/
  api/
    events/
      index.get.ts
      index.post.ts
      [id].patch.ts
      [id].delete.ts
```

---

## 6. Technical Constraints & Decisions

1. **No external calendar libraries** (FullCalendar, vue-cal, etc.) — pure Nuxt + shadcn-vue
2. **Grid layout:** CSS Grid for positioning, or absolute positioning within scrollable container
3. **Date handling:** `@internationalized/date` for grid generation (timezone-safe), `date-fns` for formatting and API boundary conversions
4. **State management:** Local composable reactive state, or Pinia if centralization needed across multiple pages
5. **Pointer events:** Native `pointerdown/pointermove/pointerup`, not HTML5 Drag & Drop API
6. **Responsiveness:** `useElementSize` from `@vueuse/core` for dynamic column widths
7. **Accessibility:** Tab navigation to events, Enter to open details, Escape to close, ARIA labels

---

## 7. Success Criteria

- [ ] Week view renders correctly with 30-min timeslots
- [ ] Events positioned correctly without overlap issues
- [ ] Drag-to-move works with 15-min snap
- [ ] Resize works with 15-min snap
- [ ] Overlap column-packing algorithm tested (2+, 3+ chain, edge cases)
- [ ] Month view compact display with "+N more" badge
- [ ] Full CRUD (create, read, update, delete) works
- [ ] Light/dark theme fully supported
- [ ] Current-time indicator updates every 60s
- [ ] Component can be extracted to library package
- [ ] All views responsive on mobile (single-column stacking)

---

## Notes

- This design prioritizes **modularity and reusability** over tight coupling to the schedule domain.
- Each composable should have minimal dependencies and clear input/output contracts.
- Components should be stateless where possible (props-driven), with state managed by parent (CalendarRoot) or composables.
- Overlap layout must be thoroughly tested — it's the most complex algorithm.
