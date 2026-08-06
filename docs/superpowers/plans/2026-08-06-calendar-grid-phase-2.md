# Calendar Grid Phase 2: Event Rendering Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Render mock events in the calendar grid with 15-minute time slot granularity, positioned correctly by time without overlap handling.

**Architecture:** Composable-based event state management (`useCalendarEvents`) feeding into a grid component (`CalendarTimeGrid`) that calculates and renders event cards (`CalendarEventCard`) at their correct grid positions using hybrid CSS Grid (rows) + absolute positioning (columns).

**Tech Stack:** Vue 3 composables, CSS Grid, date-fns, @internationalized/date, Vitest (tests)

## Global Constraints

- **Slot granularity:** 15 minutes by default, configurable via `slotDurationMinutes` prop (supports 15, 30, 60, etc.)
- **Grid dimensions:** 7 columns (Mon–Sun) × 96 rows (24 hours ÷ 15 min, with 40px per slot)
- **Mock data:** 5 hardcoded events (no API calls in Phase 2)
- **Positioning:** Hybrid — grid-row for time (vertical), absolute left/width for overlap prep (horizontal)
- **No CRUD:** Event cards are display-only; forms/mutations come Phase 5
- **No overlap handling:** Events render at 100% width; column-packing comes Phase 3
- **Types:** Use existing `CalendarEvent`, `PositionedEvent`, `DayColumn`, `TimeSlot` from Phase 1
- **Testing:** All positioning logic unit-tested, integration tests verify event rendering

---

## Task 1: Add Positioning Utilities with Tests

**Files:**
- Create: `tests/unit/utils/calendar.spec.ts`
- Modify: `app/utils/calendar.ts`

**Interfaces:**
- Consumes: `CalendarEvent` (from `types/calendar`), `DayColumn`, `TimeSlot` (from `types/calendar`), `getDateString`, `isEventInSlot` utils
- Produces: `getGridRowStart(event, columns, slotDuration)` → number; `getGridRowSpan(event, slotDuration)` → number

**Context:** These utility functions calculate which CSS Grid row an event starts in and how many rows it spans. They're the foundation for positioning logic.

- [ ] **Step 1: Write failing tests for `getGridRowStart`**

Create `tests/unit/utils/calendar.spec.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import type { CalendarEvent, DayColumn } from '~/types/calendar'
import { getGridRowStart, getGridRowSpan } from '~/utils/calendar'

describe('getGridRowStart', () => {
  it('returns correct row for event at 09:00 with 15-min slots', () => {
    const event: CalendarEvent = {
      id: '1',
      title: 'Test Event',
      start: '2026-08-06T09:00:00Z',
      end: '2026-08-06T10:00:00Z',
      color: 'blue',
    }
    
    // Mock columns: Wed Aug 6 with slots starting at 00:00
    const mockColumns: DayColumn[] = [
      {
        date: new Date('2026-08-03'),
        label: 'Mon 3 Aug',
        dayOfWeek: 1,
        isToday: false,
        slots: generateMockSlots('2026-08-03'),
      },
      {
        date: new Date('2026-08-04'),
        label: 'Tue 4 Aug',
        dayOfWeek: 2,
        isToday: false,
        slots: generateMockSlots('2026-08-04'),
      },
      {
        date: new Date('2026-08-05'),
        label: 'Wed 5 Aug',
        dayOfWeek: 3,
        isToday: false,
        slots: generateMockSlots('2026-08-05'),
      },
      {
        date: new Date('2026-08-06'),
        label: 'Thu 6 Aug',
        dayOfWeek: 4,
        isToday: false,
        slots: generateMockSlots('2026-08-06'),
      },
      {
        date: new Date('2026-08-07'),
        label: 'Fri 7 Aug',
        dayOfWeek: 5,
        isToday: false,
        slots: generateMockSlots('2026-08-07'),
      },
      {
        date: new Date('2026-08-08'),
        label: 'Sat 8 Aug',
        dayOfWeek: 6,
        isToday: false,
        slots: generateMockSlots('2026-08-08'),
      },
      {
        date: new Date('2026-08-09'),
        label: 'Sun 9 Aug',
        dayOfWeek: 0,
        isToday: false,
        slots: generateMockSlots('2026-08-09'),
      },
    ]
    
    const row = getGridRowStart(event, mockColumns, 15)
    // 09:00 = 9 * 60 / 15 = 36 slots from midnight (0-indexed)
    // Grid rows are 1-indexed, so 36 + 1 = 37
    expect(row).toBe(37)
  })

  it('returns correct row for event at 00:00 (midnight)', () => {
    const event: CalendarEvent = {
      id: '2',
      title: 'Night Event',
      start: '2026-08-06T00:00:00Z',
      end: '2026-08-06T01:00:00Z',
      color: 'green',
    }
    
    const mockColumns = [
      ...mockColumnsForWeek('2026-08-06'),
    ]
    
    const row = getGridRowStart(event, mockColumns, 15)
    expect(row).toBe(1) // Midnight = first slot
  })

  it('returns 1 if event date not found in columns', () => {
    const event: CalendarEvent = {
      id: '3',
      title: 'Unknown Date Event',
      start: '2999-01-01T09:00:00Z',
      end: '2999-01-01T10:00:00Z',
      color: 'red',
    }
    
    const mockColumns = [
      ...mockColumnsForWeek('2026-08-06'),
    ]
    
    const row = getGridRowStart(event, mockColumns, 15)
    expect(row).toBe(1)
  })

  it('handles partial-slot starts (e.g., 09:15)', () => {
    const event: CalendarEvent = {
      id: '4',
      title: 'Mid-Slot Event',
      start: '2026-08-06T09:15:00Z',
      end: '2026-08-06T10:15:00Z',
      color: 'amber',
    }
    
    const mockColumns = [
      ...mockColumnsForWeek('2026-08-06'),
    ]
    
    const row = getGridRowStart(event, mockColumns, 15)
    // 09:15 falls in slot that starts at 09:15, which is (9*4 + 1) = slot 37
    expect(row).toBe(38) // 1-indexed
  })
})

function generateMockSlots(dateString: string) {
  const slots = []
  for (let hour = 0; hour < 24; hour++) {
    for (let minute = 0; minute < 60; minute += 15) {
      slots.push({
        hour,
        minute,
        time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
        dateString,
        isWorkHour: hour >= 0 && hour < 24,
      })
    }
  }
  return slots
}

function mockColumnsForWeek(startDateStr: string) {
  const start = new Date(startDateStr)
  const columns = []
  for (let i = 0; i < 7; i++) {
    const date = new Date(start)
    date.setDate(date.getDate() + (i - new Date(start).getDay() + 1))
    columns.push({
      date,
      label: `Day ${i}`,
      dayOfWeek: i,
      isToday: false,
      slots: generateMockSlots(date.toISOString().split('T')[0]),
    })
  }
  return columns
}
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm run test -- tests/unit/utils/calendar.spec.ts
```

Expected: FAIL — `getGridRowStart` not defined

- [ ] **Step 3: Implement `getGridRowStart` in utils**

Add to `app/utils/calendar.ts`:

```typescript
import type { CalendarEvent, DayColumn } from '~/types/calendar'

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

  const dayColumn = columns.find(col => col.slots[0]?.dateString === eventDateStr)
  if (!dayColumn) return 1

  const slotIndex = dayColumn.slots.findIndex(slot => {
    const slotStart = new Date(`${slot.dateString}T${slot.time}:00`)
    const slotEnd = new Date(slotStart.getTime() + slotDurationMinutes * 60 * 1000)
    return eventStart >= slotStart && eventStart < slotEnd
  })

  return slotIndex !== -1 ? slotIndex + 1 : 1
}
```

- [ ] **Step 4: Write failing tests for `getGridRowSpan`**

Add to `tests/unit/utils/calendar.spec.ts`:

```typescript
describe('getGridRowSpan', () => {
  it('returns 4 for 60-minute event with 15-min slots', () => {
    const event: CalendarEvent = {
      id: '1',
      title: 'One Hour',
      start: '2026-08-06T09:00:00Z',
      end: '2026-08-06T10:00:00Z',
      color: 'blue',
    }
    
    const span = getGridRowSpan(event, 15)
    expect(span).toBe(4) // 60 ÷ 15 = 4
  })

  it('returns 5 for 75-minute event with 15-min slots', () => {
    const event: CalendarEvent = {
      id: '2',
      title: 'One Hour Fifteen',
      start: '2026-08-06T09:00:00Z',
      end: '2026-08-06T10:15:00Z',
      color: 'green',
    }
    
    const span = getGridRowSpan(event, 15)
    expect(span).toBe(5) // ceil(75 ÷ 15) = 5
  })

  it('returns 2 for 60-minute event with 30-min slots', () => {
    const event: CalendarEvent = {
      id: '3',
      title: 'One Hour (30-min slots)',
      start: '2026-08-06T09:00:00Z',
      end: '2026-08-06T10:00:00Z',
      color: 'amber',
    }
    
    const span = getGridRowSpan(event, 30)
    expect(span).toBe(2) // 60 ÷ 30 = 2
  })

  it('returns 1 for 15-minute event with 15-min slots', () => {
    const event: CalendarEvent = {
      id: '4',
      title: 'Fifteen Minutes',
      start: '2026-08-06T09:00:00Z',
      end: '2026-08-06T09:15:00Z',
      color: 'violet',
    }
    
    const span = getGridRowSpan(event, 15)
    expect(span).toBe(1)
  })

  it('rounds up partial slots (e.g., 46 min with 15-min slots = 4)', () => {
    const event: CalendarEvent = {
      id: '5',
      title: 'Partial',
      start: '2026-08-06T09:00:00Z',
      end: '2026-08-06T09:46:00Z',
      color: 'slate',
    }
    
    const span = getGridRowSpan(event, 15)
    expect(span).toBe(4) // ceil(46 ÷ 15) = ceil(3.07) = 4
  })
})
```

- [ ] **Step 5: Implement `getGridRowSpan`**

Add to `app/utils/calendar.ts`:

```typescript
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

- [ ] **Step 6: Run all positioning tests to verify they pass**

```bash
npm run test -- tests/unit/utils/calendar.spec.ts
```

Expected: PASS (all tests)

- [ ] **Step 7: Commit**

```bash
git add app/utils/calendar.ts tests/unit/utils/calendar.spec.ts
git commit -m "feat(calendar): add positioning utilities getGridRowStart and getGridRowSpan"
```

---

## Task 2: Update useCalendarGrid to Support Configurable Slot Duration

**Files:**
- Modify: `app/composables/calendar/useCalendarGrid.ts`
- Modify: `app/types/calendar.ts` (if CalendarGridConfig needs update)

**Interfaces:**
- Consumes: `CalendarGridConfig` (from types), date utilities
- Produces: Updated `useCalendarGrid` returns `{ weekStart, weekEnd, columns, allSlots, slotDuration }`

**Context:** Phase 1's useCalendarGrid hardcoded 30-minute slots. Phase 2 makes this configurable.

- [ ] **Step 1: Update CalendarGridConfig type**

Modify `app/types/calendar.ts`:

Find the `CalendarGridConfig` interface (added in Phase 1). Update it:

```typescript
export interface CalendarGridConfig {
  weekStartDate: Date
  workHoursStart?: number
  workHoursEnd?: number
  timeZone?: string
  slotDurationMinutes?: number // NEW: default 15
}
```

- [ ] **Step 2: Update useCalendarGrid to use slotDurationMinutes**

Modify `app/composables/calendar/useCalendarGrid.ts`:

Replace the slot-generation loop:

```typescript
// OLD CODE (find this):
// for (let hour = 0; hour < 24; hour++) {
//   for (const minute of [0, 30]) {

// NEW CODE (replace with):
for (let hour = 0; hour < 24; hour++) {
  const slotDuration = toValue(config).slotDurationMinutes ?? 15
  for (let minute = 0; minute < 60; minute += slotDuration) {
    // ... rest of slot creation
  }
}
```

Actually, this is inefficient (recalculating `slotDuration` in inner loop). Better approach:

```typescript
export function useCalendarGrid(config: MaybeRefOrGetter<CalendarGridConfig>) {
  const weekStart = computed(() => {
    const cfg = toValue(config)
    return getWeekStart(cfg.weekStartDate, cfg.timeZone)
  })

  const weekEnd = computed(() => addDays(weekStart.value, 6))

  const slotDuration = computed(() => toValue(config).slotDurationMinutes ?? 15)

  const columns = computed<DayColumn[]>(() => {
    const cfg = toValue(config)
    const cols: DayColumn[] = []
    const start = weekStart.value
    const duration = slotDuration.value // Get once per compute cycle

    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const date = addDays(start, dayOffset)
      const slots: TimeSlot[] = []

      // Generate slots based on duration
      for (let hour = 0; hour < 24; hour++) {
        for (let minute = 0; minute < 60; minute += duration) {
          const isWorkHour
            = hour >= cfg.workHoursStart && hour < cfg.workHoursEnd
          slots.push({
            hour,
            minute,
            time: formatTime(hour, minute),
            dateString: getDateString(date),
            isWorkHour,
          })
        }
      }

      cols.push({
        date,
        label: format(date, 'EEE d MMM'),
        dayOfWeek: getDay(date),
        isToday: isToday(date),
        slots,
      })
    }

    return cols
  })

  const allSlots = computed<TimeSlot[]>(() => {
    return columns.value.flatMap(col => col.slots)
  })

  return {
    weekStart,
    weekEnd,
    columns,
    allSlots,
    slotDuration, // NEW: expose for consumers
  }
}
```

- [ ] **Step 3: Run existing grid tests to verify no regression**

```bash
npm run test -- tests/unit/composables/calendar/useCalendarGrid.spec.ts
```

Expected: PASS (all Phase 1 tests still work with default 15-min slot)

- [ ] **Step 4: Write test for configurable slot duration**

Add to `tests/unit/composables/calendar/useCalendarGrid.spec.ts`:

```typescript
it('supports custom slot duration', () => {
  const { columns } = useCalendarGrid({
    weekStartDate: new Date('2026-08-06'),
    slotDurationMinutes: 30,
  })
  
  // 24 hours × 2 slots per hour (30-min) = 48 slots per day
  expect(columns[0].slots).toHaveLength(48)
})

it('defaults to 15-minute slots', () => {
  const { columns } = useCalendarGrid({
    weekStartDate: new Date('2026-08-06'),
  })
  
  // 24 hours × 4 slots per hour (15-min) = 96 slots per day
  expect(columns[0].slots).toHaveLength(96)
})

it('exposes slotDuration in return value', () => {
  const { slotDuration } = useCalendarGrid({
    weekStartDate: new Date('2026-08-06'),
    slotDurationMinutes: 30,
  })
  
  expect(slotDuration.value).toBe(30)
})
```

- [ ] **Step 5: Run all grid tests**

```bash
npm run test -- tests/unit/composables/calendar/useCalendarGrid.spec.ts
```

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add app/composables/calendar/useCalendarGrid.ts app/types/calendar.ts tests/unit/composables/calendar/useCalendarGrid.spec.ts
git commit -m "feat(calendar): make slot duration configurable in useCalendarGrid (default 15 min)"
```

---

## Task 3: Create useCalendarEvents Composable with Mock Data

**Files:**
- Create: `app/composables/calendar/useCalendarEvents.ts`
- Create: `tests/unit/composables/calendar/useCalendarEvents.spec.ts`

**Interfaces:**
- Consumes: `CalendarEvent` type (from types)
- Produces: `useCalendarEvents()` → `{ events: Ref<CalendarEvent[]>, isLoading, error }`

**Context:** Central event state. Mock data embedded for Phase 2; Phase 7 will replace with API calls.

- [ ] **Step 1: Write failing tests**

Create `tests/unit/composables/calendar/useCalendarEvents.spec.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { useCalendarEvents } from '~/composables/calendar/useCalendarEvents'

describe('useCalendarEvents', () => {
  it('returns 5 mock events', () => {
    const { events } = useCalendarEvents()
    expect(events.value).toHaveLength(5)
  })

  it('all events are valid CalendarEvent objects', () => {
    const { events } = useCalendarEvents()
    events.value.forEach(event => {
      expect(event.id).toBeDefined()
      expect(event.title).toBeDefined()
      expect(event.start).toBeDefined()
      expect(event.end).toBeDefined()
      expect(event.color).toBeDefined()
    })
  })

  it('all events have valid ISO date strings', () => {
    const { events } = useCalendarEvents()
    events.value.forEach(event => {
      expect(() => new Date(event.start)).not.toThrow()
      expect(() => new Date(event.end)).not.toThrow()
      expect(new Date(event.start).getTime()).toBeLessThan(new Date(event.end).getTime())
    })
  })

  it('events span multiple days for testing', () => {
    const { events } = useCalendarEvents()
    const dates = new Set(
      events.value.map(e => new Date(e.start).toISOString().split('T')[0])
    )
    expect(dates.size).toBeGreaterThan(1) // At least 2 different days
  })

  it('includes overlapping events for phase 3 testing', () => {
    const { events } = useCalendarEvents()
    // Events 3 and 4 should overlap (14:30–15:30 and 15:00–16:00)
    const event3 = events.value.find(e => e.id === 'event-3')
    const event4 = events.value.find(e => e.id === 'event-4')
    
    if (event3 && event4) {
      const e3Start = new Date(event3.start).getTime()
      const e3End = new Date(event3.end).getTime()
      const e4Start = new Date(event4.start).getTime()
      const e4End = new Date(event4.end).getTime()
      
      const overlap = e3Start < e4End && e3End > e4Start
      expect(overlap).toBe(true)
    }
  })

  it('isLoading is false on mount', () => {
    const { isLoading } = useCalendarEvents()
    expect(isLoading.value).toBe(false)
  })

  it('error is null on mount', () => {
    const { error } = useCalendarEvents()
    expect(error.value).toBeNull()
  })

  it('events is reactive (ref)', () => {
    const { events } = useCalendarEvents()
    expect(Array.isArray(events.value)).toBe(true)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm run test -- tests/unit/composables/calendar/useCalendarEvents.spec.ts
```

Expected: FAIL — module not found or function not defined

- [ ] **Step 3: Implement useCalendarEvents**

Create `app/composables/calendar/useCalendarEvents.ts`:

```typescript
import { ref, type Ref } from 'vue'
import type { CalendarEvent } from '~/types/calendar'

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

/**
 * Central event state management.
 * Phase 2: Mock data only. Phase 5+: CRUD. Phase 7: API integration.
 */
export function useCalendarEvents() {
  const events: Ref<CalendarEvent[]> = ref([...mockEvents])
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  return {
    events,
    isLoading,
    error,
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm run test -- tests/unit/composables/calendar/useCalendarEvents.spec.ts
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app/composables/calendar/useCalendarEvents.ts tests/unit/composables/calendar/useCalendarEvents.spec.ts
git commit -m "feat(calendar): add useCalendarEvents composable with mock data"
```

---

## Task 4: Create CalendarEventCard Component with Tests

**Files:**
- Create: `app/components/calendar/CalendarEventCard.vue`
- Create: `tests/unit/components/calendar/CalendarEventCard.spec.ts`

**Interfaces:**
- Consumes: `PositionedEvent` (from types), `formatEventTime` util
- Produces: Vue component accepting `event`, `gridRowStart`, `gridRowSpan` props

**Context:** Displays a single event card in the grid. Renders title, time, location with color styling.

- [ ] **Step 1: Write failing test**

Create `tests/unit/components/calendar/CalendarEventCard.spec.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CalendarEventCard from '~/components/calendar/CalendarEventCard.vue'
import type { PositionedEvent } from '~/types/calendar'

describe('CalendarEventCard.vue', () => {
  const mockEvent: PositionedEvent = {
    id: 'event-1',
    title: 'English Lesson',
    start: '2026-08-06T09:00:00Z',
    end: '2026-08-06T10:00:00Z',
    color: 'blue',
    location: 'Room 101',
    column: 0,
    totalColumns: 1,
    top: 0,
    height: 0,
    left: 0,
    width: 100,
  }

  it('renders event title', () => {
    const wrapper = mount(CalendarEventCard, {
      props: {
        event: mockEvent,
        gridRowStart: 37,
        gridRowSpan: 4,
      },
    })
    expect(wrapper.text()).toContain('English Lesson')
  })

  it('renders event time range', () => {
    const wrapper = mount(CalendarEventCard, {
      props: {
        event: mockEvent,
        gridRowStart: 37,
        gridRowSpan: 4,
      },
    })
    expect(wrapper.text()).toContain('09:00–10:00')
  })

  it('renders event location when provided', () => {
    const wrapper = mount(CalendarEventCard, {
      props: {
        event: mockEvent,
        gridRowStart: 37,
        gridRowSpan: 4,
      },
    })
    expect(wrapper.text()).toContain('Room 101')
  })

  it('applies correct grid row styling', () => {
    const wrapper = mount(CalendarEventCard, {
      props: {
        event: mockEvent,
        gridRowStart: 37,
        gridRowSpan: 4,
      },
    })
    const card = wrapper.find('.event-card')
    const style = card.attributes('style')
    expect(style).toContain('grid-row: 37 / span 4')
  })

  it('applies data-color attribute for color styling', () => {
    const wrapper = mount(CalendarEventCard, {
      props: {
        event: mockEvent,
        gridRowStart: 37,
        gridRowSpan: 4,
      },
    })
    const card = wrapper.find('.event-card')
    expect(card.attributes('data-color')).toBe('blue')
  })

  it('applies left and width for horizontal positioning', () => {
    const eventWithPosition = {
      ...mockEvent,
      left: 25,
      width: 50,
    }
    const wrapper = mount(CalendarEventCard, {
      props: {
        event: eventWithPosition,
        gridRowStart: 37,
        gridRowSpan: 4,
      },
    })
    const card = wrapper.find('.event-card')
    const style = card.attributes('style')
    expect(style).toContain('left: 25%')
    expect(style).toContain('width: 50%')
  })

  it('does not render location if not provided', () => {
    const eventNoLocation = {
      ...mockEvent,
      location: undefined,
    }
    const wrapper = mount(CalendarEventCard, {
      props: {
        event: eventNoLocation,
        gridRowStart: 37,
        gridRowSpan: 4,
      },
    })
    expect(wrapper.find('.event-location').exists()).toBe(false)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm run test -- tests/unit/components/calendar/CalendarEventCard.spec.ts
```

Expected: FAIL — component not found

- [ ] **Step 3: Implement CalendarEventCard component**

Create `app/components/calendar/CalendarEventCard.vue`:

```vue
<template>
  <div
    class="event-card"
    :style="{
      gridRow: `${gridRowStart} / span ${gridRowSpan}`,
      left: `${event.left}%`,
      width: `${event.width}%`,
    }"
    :data-color="event.color"
  >
    <div class="event-title">{{ event.title }}</div>
    <div class="event-time">{{ formatEventTime(event.start, event.end) }}</div>
    <div v-if="event.location" class="event-location">
      📍 {{ event.location }}
    </div>
  </div>
</template>

<script setup lang="ts">
import type { PositionedEvent } from '~/types/calendar'
import { formatEventTime } from '~/utils/calendar'

interface Props {
  event: PositionedEvent
  gridRowStart: number
  gridRowSpan: number
}

defineProps<Props>()
</script>

<style scoped>
.event-card {
  position: absolute;
  top: 0;
  background: var(--event-bg, #f3f4f6);
  border-left: 3px solid var(--event-border, #6b7280);
  border-radius: 4px;
  padding: 6px 8px;
  font-size: 12px;
  line-height: 1.4;
  cursor: pointer;
  overflow: hidden;
  transition: box-shadow 0.2s;
}

.event-card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
}

.event-card[data-color='blue'] {
  --event-bg: rgba(59, 130, 246, 0.1);
  --event-border: rgb(59, 130, 246);
  color: rgb(30, 58, 138);
}

.event-card[data-color='green'] {
  --event-bg: rgba(34, 197, 94, 0.1);
  --event-border: rgb(34, 197, 94);
  color: rgb(20, 83, 45);
}

.event-card[data-color='amber'] {
  --event-bg: rgba(245, 158, 11, 0.1);
  --event-border: rgb(245, 158, 11);
  color: rgb(120, 53, 15);
}

.event-card[data-color='violet'] {
  --event-bg: rgba(139, 92, 246, 0.1);
  --event-border: rgb(139, 92, 246);
  color: rgb(55, 48, 163);
}

.event-card[data-color='slate'] {
  --event-bg: rgba(148, 163, 184, 0.1);
  --event-border: rgb(148, 163, 184);
  color: rgb(51, 65, 85);
}

/* Dark mode adjustments */
@media (prefers-color-scheme: dark) {
  .event-card {
    background: var(--event-bg-dark, #374151);
  }

  .event-card[data-color='blue'] {
    --event-bg-dark: rgba(59, 130, 246, 0.2);
    color: rgb(191, 219, 254);
  }

  .event-card[data-color='green'] {
    --event-bg-dark: rgba(34, 197, 94, 0.2);
    color: rgb(187, 247, 208);
  }

  .event-card[data-color='amber'] {
    --event-bg-dark: rgba(245, 158, 11, 0.2);
    color: rgb(254, 243, 199);
  }

  .event-card[data-color='violet'] {
    --event-bg-dark: rgba(139, 92, 246, 0.2);
    color: rgb(243, 232, 255);
  }

  .event-card[data-color='slate'] {
    --event-bg-dark: rgba(148, 163, 184, 0.2);
    color: rgb(226, 232, 240);
  }
}

.event-title {
  font-weight: 600;
  margin-bottom: 2px;
}

.event-time {
  font-size: 11px;
  opacity: 0.7;
}

.event-location {
  font-size: 10px;
  margin-top: 2px;
  opacity: 0.6;
}
</style>
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm run test -- tests/unit/components/calendar/CalendarEventCard.spec.ts
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app/components/calendar/CalendarEventCard.vue tests/unit/components/calendar/CalendarEventCard.spec.ts
git commit -m "feat(calendar): add CalendarEventCard component for displaying events"
```

---

## Task 5: Update CalendarTimeGrid to Render Events with Integration Tests

**Files:**
- Modify: `app/components/calendar/CalendarTimeGrid.vue`
- Create: `tests/unit/components/calendar/CalendarTimeGrid.spec.ts` (Phase 2 tests)

**Interfaces:**
- Consumes: `useCalendarGrid`, `useCalendarEvents`, `getGridRowStart`, `getGridRowSpan`, `CalendarEventCard`
- Produces: Updated grid component that renders events

**Context:** CalendarTimeGrid already renders an empty grid (Phase 1). Phase 2 adds event rendering.

- [ ] **Step 1: Write failing integration tests**

Create/update `tests/unit/components/calendar/CalendarTimeGrid.spec.ts`:

Add Phase 2 tests (keep Phase 1 tests):

```typescript
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CalendarTimeGrid from '~/components/calendar/CalendarTimeGrid.vue'
import CalendarEventCard from '~/components/calendar/CalendarEventCard.vue'

describe('CalendarTimeGrid.vue (Phase 2: Event Rendering)', () => {
  it('renders grid with 7 columns and 96 rows (15-min slots by default)', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: {
        weekStartDate: new Date('2026-08-03'),
      },
    })
    const cells = wrapper.findAll('.grid-cell')
    expect(cells).toHaveLength(7 * 96) // 672 total cells
  })

  it('renders 5 mock event cards', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: {
        weekStartDate: new Date('2026-08-03'),
      },
    })
    const cards = wrapper.findAllComponents(CalendarEventCard)
    expect(cards).toHaveLength(5)
  })

  it('supports custom slot duration (30-min)', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: {
        weekStartDate: new Date('2026-08-03'),
        slotDurationMinutes: 30,
      },
    })
    const cells = wrapper.findAll('.grid-cell')
    expect(cells).toHaveLength(7 * 48) // 30-min slots = 48 per day
  })

  it('positions first event (English Lesson 09:00) at grid row 37', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: {
        weekStartDate: new Date('2026-08-06'),
      },
    })
    const cards = wrapper.findAllComponents(CalendarEventCard)
    const englishLessonCard = cards.find(card => 
      card.props('event').id === 'event-1'
    )
    expect(englishLessonCard?.props('gridRowStart')).toBe(37)
    expect(englishLessonCard?.props('gridRowSpan')).toBe(4)
  })

  it('positions second event (Math Class 10:15) at grid row 41', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: {
        weekStartDate: new Date('2026-08-06'),
      },
    })
    const cards = wrapper.findAllComponents(CalendarEventCard)
    const mathCard = cards.find(card => 
      card.props('event').id === 'event-2'
    )
    // 10:15 = (10*4 + 1) = slot 41 (0-indexed), grid row 42 (1-indexed)
    expect(mathCard?.props('gridRowStart')).toBe(42)
  })

  it('all event cards have left: 0, width: 100 (no overlap handling yet)', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: {
        weekStartDate: new Date('2026-08-06'),
      },
    })
    const cards = wrapper.findAllComponents(CalendarEventCard)
    cards.forEach(card => {
      expect(card.props('event').left).toBe(0)
      expect(card.props('event').width).toBe(100)
    })
  })

  it('all event cards have valid gridRowStart and gridRowSpan', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: {
        weekStartDate: new Date('2026-08-06'),
      },
    })
    const cards = wrapper.findAllComponents(CalendarEventCard)
    cards.forEach(card => {
      expect(card.props('gridRowStart')).toBeGreaterThan(0)
      expect(card.props('gridRowSpan')).toBeGreaterThan(0)
    })
  })

  it('renders overlapping events (event-3 and event-4 both visible)', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: {
        weekStartDate: new Date('2026-08-06'),
      },
    })
    const cards = wrapper.findAllComponents(CalendarEventCard)
    const event3 = cards.find(c => c.props('event').id === 'event-3')
    const event4 = cards.find(c => c.props('event').id === 'event-4')
    expect(event3).toBeDefined()
    expect(event4).toBeDefined()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm run test -- tests/unit/components/calendar/CalendarTimeGrid.spec.ts
```

Expected: FAIL — CalendarEventCard rendering not yet implemented

- [ ] **Step 3: Update CalendarTimeGrid component**

Modify `app/components/calendar/CalendarTimeGrid.vue`:

Find the template and update it to render events:

```vue
<template>
  <div class="time-grid-wrapper">
    <!-- Sticky time gutter (from Phase 1) -->
    <CalendarTimeGutter />
    
    <!-- Scrollable grid with events -->
    <div class="grid-scroll-container">
      <div
        class="time-grid"
        :style="gridStyle"
      >
        <!-- Grid cells (background) -->
        <div
          v-for="slot in allSlots"
          :key="`slot-${slot.dateString}-${slot.time}`"
          class="grid-cell"
        />
        
        <!-- Event cards (overlay) -->
        <CalendarEventCard
          v-for="posEvent in positionedEvents"
          :key="posEvent.id"
          :event="posEvent"
          :grid-row-start="getGridRowStart(posEvent, columns, slotDuration)"
          :grid-row-span="getGridRowSpan(posEvent, slotDuration)"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useCalendarGrid } from '~/composables/calendar/useCalendarGrid'
import { useCalendarEvents } from '~/composables/calendar/useCalendarEvents'
import { getGridRowStart, getGridRowSpan } from '~/utils/calendar'
import CalendarTimeGutter from './CalendarTimeGutter.vue'
import CalendarEventCard from './CalendarEventCard.vue'

interface Props {
  weekStartDate: Date
  slotDurationMinutes?: number
}

const props = withDefaults(defineProps<Props>(), {
  slotDurationMinutes: 15,
})

const config = computed(() => ({
  weekStartDate: props.weekStartDate,
  workHoursStart: 0,
  workHoursEnd: 24,
  slotDurationMinutes: props.slotDurationMinutes,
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
</script>

<style scoped>
.time-grid-wrapper {
  display: flex;
  height: 100%;
}

.grid-scroll-container {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  max-height: 600px;
}

.time-grid {
  position: relative;
}

.grid-cell {
  border-right: 1px solid var(--border-color, #e5e7eb);
  border-bottom: 1px solid var(--border-color, #e5e7eb);
}

@media (prefers-color-scheme: dark) {
  .grid-cell {
    --border-color: #374151;
  }
}
</style>
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm run test -- tests/unit/components/calendar/CalendarTimeGrid.spec.ts
```

Expected: PASS (all tests)

- [ ] **Step 5: Run full test suite to verify no regressions**

```bash
npm run test
```

Expected: All tests PASS (45 from Phase 1 + new Phase 2 tests)

- [ ] **Step 6: Commit**

```bash
git add app/components/calendar/CalendarTimeGrid.vue tests/unit/components/calendar/CalendarTimeGrid.spec.ts
git commit -m "feat(calendar): integrate event rendering into CalendarTimeGrid component"
```

---

## Final Verification

- [ ] **Step 1: Run full test suite**

```bash
npm run test
```

Expected: All tests PASS (~70+ tests: 45 Phase 1 + 25+ Phase 2)

- [ ] **Step 2: Build to verify no TS errors**

```bash
npm run build
```

Expected: SUCCESS, no TypeScript errors

- [ ] **Step 3: Verify git history**

```bash
git log --oneline -5
```

Expected: 5 commits (one per task)

---

## Success Criteria (Phase 2 Complete)

- ✅ `useCalendarEvents.ts` composable created with 5 mock events
- ✅ `CalendarEventCard.vue` component renders title, time, location, color
- ✅ `CalendarTimeGrid.vue` updated to render 5 event cards in grid
- ✅ Positioning utilities (`getGridRowStart`, `getGridRowSpan`) calculate correct grid rows
- ✅ Grid renders 96 rows (15-min slots) by default, configurable via prop
- ✅ All mock events render in correct grid positions
- ✅ Overlapping events (3 & 4) both visible (Phase 3 will handle overlap layout)
- ✅ Color palette applied correctly
- ✅ Light/dark theme support via CSS variables
- ✅ All tests PASS (no regressions from Phase 1)
- ✅ No TypeScript errors

---

## What's Next (Phase 3)

Phase 3 will implement the overlap column-packing algorithm in `useEventLayout.ts`. The Phase 2 events at `left: 0%, width: 100%` will shift to share horizontal space when overlaps exist. No component changes required—just the layout values update.

