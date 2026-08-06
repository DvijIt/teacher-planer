# Calendar Grid Component — Phase 2: Event Rendering

**Date:** 2026-08-06  
**Author:** Claude Code  
**Status:** Design Approved  
**Scope:** Event display with mock data, no CRUD, no overlap handling

---

## 1. Overview

Phase 2 builds on Phase 1's grid infrastructure (types, `useCalendarGrid`, empty grid rendering). This phase adds **event rendering** to the calendar grid using:

- **Mock data:** 5 hardcoded sample events (no API integration)
- **Event display:** `CalendarEventCard` component for visual rendering
- **Hybrid positioning:** CSS Grid rows (time) + absolute positioning (horizontal placement)
- **15-minute granularity (configurable):** Fine-grained time slots, adjustable via props

**Phase 2 does NOT include:**
- CRUD forms (saved for Phase 5)
- Overlap column-packing algorithm (Phase 3)
- Drag/resize interactions (Phase 4)
- API integration (Phase 7)

---

## 2. Architecture

### 2.1 Core Components & Composables

#### `useCalendarEvents.ts` (New Composable)

Central event state management with mock data.

**Signature:**
```typescript
export function useCalendarEvents() {
  const events: Ref<CalendarEvent[]>
  const isLoading: Ref<boolean>
  const error: Ref<string | null>
  
  return { events, isLoading, error }
}
```

**Behavior:**
- Returns ref to mock event array (5 hardcoded events)
- No methods yet (CRUD comes Phase 5)
- Read-only access for Phase 2

**Mock Events:**
```typescript
const mockEvents: CalendarEvent[] = [
  {
    id: 'event-1',
    title: 'English Lesson A1',
    start: '2026-08-06T09:00:00Z',
    end: '2026-08-06T10:00:00Z',
    color: 'blue',
    location: 'Room 101',
  },
  {
    id: 'event-2',
    title: 'Math Class',
    start: '2026-08-06T10:15:00Z',
    end: '2026-08-06T11:30:00Z',
    color: 'green',
  },
  {
    id: 'event-3',
    title: 'French Conversation',
    start: '2026-08-07T14:30:00Z',
    end: '2026-08-07T15:30:00Z',
    color: 'amber',
  },
  {
    id: 'event-4',
    title: 'Speaking Practice',
    start: '2026-08-07T15:00:00Z',
    end: '2026-08-07T16:00:00Z',
    color: 'violet',
  },
  {
    id: 'event-5',
    title: 'Independent Study',
    start: '2026-08-08T11:00:00Z',
    end: '2026-08-08T12:00:00Z',
    color: 'slate',
  },
]
```

---

#### `CalendarEventCard.vue` (New Component)

Displays a single event in the grid with styling and time display.

**Props:**
```typescript
interface Props {
  event: PositionedEvent
  gridRowStart: number        // Grid row where event starts (1-indexed)
  gridRowSpan: number         // How many rows event spans (duration ÷ slot duration)
}
```

**Features:**
- Colored left border (via `data-color` attribute)
- Title display
- Time range: "HH:mm–HH:mm" format (e.g., "09:00–10:30")
- Optional location badge
- Hover state (shadow lift)
- No drag/resize handlers (Phase 4)
- No click handlers (Phase 5 forms)

**Styling:**
- `position: absolute` to layer over grid
- `left` and `width` from `PositionedEvent` (0% left, 100% width for no overlaps)
- `grid-row` for vertical positioning
- Color palette: blue, green, amber, violet, slate
- Light/dark theme support via CSS variables

---

#### `CalendarTimeGrid.vue` (Updated from Phase 1)

**Phase 1 state:** Rendered empty grid with time gutter.

**Phase 2 additions:**
- Fetch events from `useCalendarEvents`
- Compute `PositionedEvent` for each event
- Calculate `gridRowStart` and `gridRowSpan` for each event
- Render `CalendarEventCard` components overlaying the grid
- Accept configurable `slotDurationMinutes` prop

**Props (updated):**
```typescript
interface Props {
  weekStartDate: Date
  slotDurationMinutes?: number  // NEW: default 15, can be 15|30|60
}
```

**Computed Properties:**
```typescript
const config = computed(() => ({
  weekStartDate: props.weekStartDate,
  workHoursStart: 0,
  workHoursEnd: 24,
  slotDurationMinutes: props.slotDurationMinutes ?? 15,
}))

const { columns, allSlots, slotDuration } = useCalendarGrid(config)
const { events } = useCalendarEvents()

const positionedEvents = computed(() => {
  return events.value.map(event => ({
    ...event,
    column: 0,
    totalColumns: 1,
    top: 0,
    height: 0,
    left: 0,
    width: 100,
  }))
})

const gridStyle = computed(() => {
  const totalSlots = allSlots.value.length / 7 // slots per day
  return {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, 1fr)',
    gridTemplateRows: `repeat(${totalSlots}, 40px)`,
    gap: '1px',
    position: 'relative',
  }
})
```

**Rendering:**
- Grid cells (background)
- Event cards (overlay, positioned via grid-row and absolute left/width)

---

### 2.2 Updated Composables

#### `useCalendarGrid.ts` (Updated from Phase 1)

**New configuration property:**
```typescript
interface CalendarGridConfig {
  weekStartDate: Date
  workHoursStart?: number
  workHoursEnd?: number
  timeZone?: string
  slotDurationMinutes?: number  // NEW: default 15
}
```

**New return value:**
```typescript
return {
  weekStart,
  weekEnd,
  columns,
  allSlots,
  slotDuration,  // NEW: expose for consumers
}
```

**Slot generation logic (updated):**
- Iterate minutes: `0` to `60` by `slotDuration` (15-min default)
- Example: 24 hours × 4 slots per hour = **96 slots per day** (vs 48 with 30-min)
- Each slot has `time: "HH:MM"` (e.g., "09:00", "09:15", "09:30", etc.)

---

### 2.3 Utility Functions (Updated `utils/calendar.ts`)

Two new utility functions for event positioning:

```typescript
/**
 * Calculate which grid row an event starts in.
 * @param event - The event to position
 * @param columns - Day columns (to find the matching day)
 * @param slotDurationMinutes - Duration of each slot (default 15)
 * @returns 1-indexed grid row number
 */
export function getGridRowStart(
  event: CalendarEvent,
  columns: DayColumn[],
  slotDurationMinutes: number = 15,
): number {
  const eventStart = new Date(event.start)
  const eventDateStr = getDateString(eventStart)

  const dayColumn = columns.find(col => col.slots[0].dateString === eventDateStr)
  if (!dayColumn) return 1

  const slotIndex = dayColumn.slots.findIndex(slot => {
    const slotStart = new Date(`${slot.dateString}T${slot.time}:00`)
    const slotEnd = new Date(slotStart.getTime() + slotDurationMinutes * 60 * 1000)
    return eventStart >= slotStart && eventStart < slotEnd
  })

  return slotIndex + 1
}

/**
 * Calculate how many grid rows an event spans.
 * @param event - The event to measure
 * @param slotDurationMinutes - Duration of each slot (default 15)
 * @returns Number of rows to span
 */
export function getGridRowSpan(
  event: CalendarEvent,
  slotDurationMinutes: number = 15,
): number {
  const start = new Date(event.start)
  const end = new Date(event.end)
  const minutes = (end.getTime() - start.getTime()) / 1000 / 60
  return Math.ceil(minutes / slotDurationMinutes)
}
```

---

## 3. Time Slot Granularity

### Default: 15-Minute Slots

**Rationale:**
- Industry standard (Google Calendar, Outlook use 15-min default)
- Fine-grained enough for precise scheduling
- 96 slots per day (24 hours × 4 slots/hour)
- Each slot ~40px height in CSS Grid (comfortable to see)

**Grid dimensions:**
- Columns: 7 (Mon–Sun)
- Rows: 96 (one per 15-min slot)
- Total cells: 672

### Configurable via Props

**Example usage:**
```vue
<CalendarTimeGrid 
  :weekStartDate="new Date()"
  :slotDurationMinutes="30"  <!-- Use 30-min slots instead -->
/>
```

**Supported durations:** 15 (default), 30, 60 (any multiple of 15 is viable)

---

## 4. Data Flow

```
useCalendarGrid(config)
  ├─ config.slotDurationMinutes = 15 (default)
  └─ generates columns with 96 slots each

useCalendarEvents()
  └─ returns mockEvents ref (5 events)

CalendarTimeGrid.vue
  ├─ receives weekStartDate, slotDurationMinutes props
  ├─ calls useCalendarGrid, useCalendarEvents
  ├─ computes positionedEvents (add layout values)
  ├─ for each event:
  │  ├─ getGridRowStart(event, columns, slotDuration) → row
  │  └─ getGridRowSpan(event, slotDuration) → span
  ├─ renders grid cells (background)
  └─ renders CalendarEventCard for each event (overlay)

CalendarEventCard.vue
  ├─ receives: event, gridRowStart, gridRowSpan
  └─ renders in CSS Grid:
     └─ style: { gridRow: "rowStart / span rowSpan", left, width }
```

---

## 5. Positioning: Hybrid Approach (Grid Rows + Absolute Left/Width)

### Why Hybrid?

**Grid rows (vertical time positioning):**
- Automatic, semantic CSS Grid layout
- Events snap to 15-min slots
- Discrete, testable (which slot?), no pixel math

**Absolute left/width (horizontal placement):**
- Prepares for Phase 3 overlap algorithm
- When overlaps exist, `left` and `width` adjust; `gridRow` stays same
- Cleaner separation: time (discrete) vs overlap (continuous)

### CSS Grid Setup

```css
.time-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);  /* 7 day columns */
  grid-template-rows: repeat(96, 40px);   /* 96 slots × 40px each */
  gap: 1px;
  position: relative;
}

.event-card {
  position: absolute;
  top: 0;
  /* Positioned via gridRow + left/width */
  grid-row: var(--row-start) / span var(--row-span);
}
```

### Event Positioning Example

**Event: "English Lesson" 09:00–10:00 on Wed (day 3)**
- Start time: 09:00 = 9 hours × 4 slots/hour = slot 36
- `gridRowStart` = 37 (1-indexed)
- Duration: 60 minutes = 4 slots
- `gridRowSpan` = 4
- `left` = 0% (no overlap yet)
- `width` = 100% (full column width)

**Result:** Event occupies grid rows 37–40 (4 rows), full column width.

---

## 6. Mock Data Design

### 5 Sample Events

**Purpose:** Test event rendering without API calls.

**Includes:**
1. Single 1-hour event (Mon)
2. Event with offset start time (Mon, 10:15)
3. 1-hour event (Tue)
4. Overlapping event pair (Tue, 14:30–15:30 and 15:00–16:00)
5. 1-hour event (Wed)

**Overlap test:** Events 3 & 4 overlap by 30 minutes, allowing Phase 3 to verify algorithm.

**Color variety:** blue, green, amber, violet, slate (tests color palette).

---

## 7. Testing Strategy

### Unit Tests (`useCalendarEvents.spec.ts`)

```typescript
describe('useCalendarEvents', () => {
  it('returns 5 mock events', () => {
    const { events } = useCalendarEvents()
    expect(events.value).toHaveLength(5)
  })

  it('all events have valid ISO date strings', () => {
    const { events } = useCalendarEvents()
    events.value.forEach(event => {
      expect(() => new Date(event.start)).not.toThrow()
      expect(() => new Date(event.end)).not.toThrow()
      expect(new Date(event.start) < new Date(event.end)).toBe(true)
    })
  })

  it('all events have title and color', () => {
    const { events } = useCalendarEvents()
    events.value.forEach(event => {
      expect(event.title).toBeTruthy()
      expect(['blue', 'green', 'amber', 'violet', 'slate']).toContain(event.color)
    })
  })
})
```

### Unit Tests (`utils/calendar.spec.ts`)

```typescript
describe('getGridRowStart', () => {
  it('returns correct row for event at 09:00 with 15-min slots', () => {
    const event: CalendarEvent = {
      id: '1',
      title: 'Test',
      start: '2026-08-06T09:00:00Z',
      end: '2026-08-06T10:00:00Z',
      color: 'blue',
    }
    const columns = [...] // from useCalendarGrid
    const row = getGridRowStart(event, columns, 15)
    expect(row).toBe(37) // 9:00 = 36 slots from midnight, 1-indexed = 37
  })
})

describe('getGridRowSpan', () => {
  it('returns 4 for 60-minute event with 15-min slots', () => {
    const event: CalendarEvent = {
      id: '1',
      title: 'Test',
      start: '2026-08-06T09:00:00Z',
      end: '2026-08-06T10:00:00Z',
      color: 'blue',
    }
    const span = getGridRowSpan(event, 15)
    expect(span).toBe(4) // 60 min ÷ 15 min = 4 slots
  })

  it('returns 5 for 75-minute event with 15-min slots', () => {
    const event: CalendarEvent = {
      id: '1',
      title: 'Test',
      start: '2026-08-06T09:00:00Z',
      end: '2026-08-06T10:15:00Z',
      color: 'blue',
    }
    const span = getGridRowSpan(event, 15)
    expect(span).toBe(5) // ceil(75 ÷ 15) = 5
  })

  it('supports 30-minute slots', () => {
    const event: CalendarEvent = {
      id: '1',
      title: 'Test',
      start: '2026-08-06T09:00:00Z',
      end: '2026-08-06T10:00:00Z',
      color: 'blue',
    }
    const span = getGridRowSpan(event, 30)
    expect(span).toBe(2) // 60 min ÷ 30 min = 2 slots
  })
})
```

### Component Tests (`CalendarEventCard.spec.ts`)

```typescript
describe('CalendarEventCard.vue', () => {
  it('renders event title and time', () => {
    const event = {
      id: '1',
      title: 'English Lesson',
      start: '2026-08-06T09:00:00Z',
      end: '2026-08-06T10:00:00Z',
      color: 'blue',
      column: 0,
      totalColumns: 1,
      top: 0,
      height: 0,
      left: 0,
      width: 100,
    }
    const wrapper = mount(CalendarEventCard, {
      props: { event, gridRowStart: 37, gridRowSpan: 4 },
    })
    expect(wrapper.text()).toContain('English Lesson')
    expect(wrapper.text()).toContain('09:00–10:00')
  })

  it('applies correct grid row styling', () => {
    const event = { /* ... */ }
    const wrapper = mount(CalendarEventCard, {
      props: { event, gridRowStart: 37, gridRowSpan: 4 },
    })
    const card = wrapper.find('.event-card')
    expect(card.attributes('style')).toContain('grid-row: 37 / span 4')
  })

  it('applies color class based on event.color', () => {
    const event = { /* blue event */ }
    const wrapper = mount(CalendarEventCard, {
      props: { event, gridRowStart: 1, gridRowSpan: 1 },
    })
    const card = wrapper.find('.event-card')
    expect(card.attributes('data-color')).toBe('blue')
  })
})
```

### Integration Tests (`CalendarTimeGrid.spec.ts`)

```typescript
describe('CalendarTimeGrid.vue (Phase 2)', () => {
  it('renders grid with 7 columns and 96 rows (15-min slots)', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { weekStartDate: new Date('2026-08-03') },
    })
    const cells = wrapper.findAll('.grid-cell')
    expect(cells).toHaveLength(7 * 96) // 672 total cells
  })

  it('renders 5 event cards', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { weekStartDate: new Date('2026-08-03') },
    })
    const cards = wrapper.findAllComponents(CalendarEventCard)
    expect(cards).toHaveLength(5)
  })

  it('supports custom slot duration', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: {
        weekStartDate: new Date('2026-08-03'),
        slotDurationMinutes: 30,
      },
    })
    const cells = wrapper.findAll('.grid-cell')
    expect(cells).toHaveLength(7 * 48) // 30-min slots = 48 per day
  })

  it('positions event at correct grid row', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { weekStartDate: new Date('2026-08-06') },
    })
    const firstCard = wrapper.findComponent(CalendarEventCard)
    // English Lesson event-1: 09:00 = row 37, span 4
    expect(firstCard.props('gridRowStart')).toBe(37)
    expect(firstCard.props('gridRowSpan')).toBe(4)
  })

  it('all event cards have correct positioning props', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { weekStartDate: new Date('2026-08-06') },
    })
    const cards = wrapper.findAllComponents(CalendarEventCard)
    cards.forEach(card => {
      expect(card.props('gridRowStart')).toBeGreaterThan(0)
      expect(card.props('gridRowSpan')).toBeGreaterThan(0)
      expect(card.props('event')).toBeDefined()
    })
  })
})
```

---

## 8. File Structure

**Created/Modified:**

```
app/
  composables/
    calendar/
      useCalendarEvents.ts          [NEW]
  components/
    calendar/
      CalendarEventCard.vue         [NEW]
      CalendarTimeGrid.vue          [UPDATED Phase 1]
  utils/
    calendar.ts                     [UPDATED: add getGridRowStart, getGridRowSpan]

tests/
  unit/
    composables/
      useCalendarEvents.spec.ts     [NEW]
    components/
      calendar/
        CalendarEventCard.spec.ts   [NEW]
        CalendarTimeGrid.spec.ts    [NEW: updated for Phase 2]
    utils/
      calendar.spec.ts              [NEW: tests for positioning utils]
```

---

## 9. Success Criteria

- [ ] `useCalendarEvents.ts` exports 5 mock events
- [ ] `CalendarEventCard.vue` renders with title, time, color, location
- [ ] `CalendarTimeGrid.vue` updated to accept `slotDurationMinutes` prop
- [ ] Grid renders 96 rows (15-min slots) by default
- [ ] All 5 mock events render in correct grid positions
- [ ] Grid row calculations verified: `getGridRowStart`, `getGridRowSpan` pass unit tests
- [ ] Integration test: 5 cards + 672 cells (7×96) rendered
- [ ] Overlapping events (3 & 4) both visible (Phase 3 will handle overlap)
- [ ] Color palette applied correctly (data-color attributes)
- [ ] Responsive: grid reflows on narrow viewports
- [ ] Light/dark theme: CSS variables applied

---

## 10. Notes & Constraints

1. **No CRUD:** Phase 2 does NOT include create/edit/delete forms. Events are read-only.
2. **No overlap handling:** Events render at `left: 0%, width: 100%`. Phase 3 adds column-packing.
3. **Mock data only:** No API calls. Phase 7 replaces mock data with server-fetched events.
4. **15-minute default:** Configurable via `slotDurationMinutes` prop, but 15-min is standard.
5. **Hybrid positioning is intentional:** Grid rows (time) separate from absolute left/width (overlaps). This allows Phase 3 to modify layout without touching grid structure.
6. **No drag/resize:** Phase 4 adds pointer handlers. Event cards are display-only in Phase 2.
7. **Testing:** All positioning logic is unit-tested before integration; mock data is deterministic for reproducible tests.

---

## Transition to Phase 3

**Phase 3 (Overlap Layout) will:**
- Implement `useEventLayout.ts` (column-packing algorithm)
- Update `positionedEvents` computed to populate `.left` and `.width` based on overlaps
- Add unit tests for overlap scenarios (2+, 3+ chain, edge cases)
- No component changes; layout values just shift

**Backward compatible:** Phase 2 events with no overlaps work unchanged in Phase 3.

