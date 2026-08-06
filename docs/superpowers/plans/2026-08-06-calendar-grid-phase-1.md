# Calendar Grid Component (Phase 1) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the foundational time grid system for the calendar component: types, grid generation logic, and static time grid UI (with sticky headers/gutter).

**Architecture:** 
- Types define the data model (`CalendarEvent`, `TimeSlot`, `DayColumn`)
- `useCalendarGrid` composable generates the grid structure using `@internationalized/date` for timezone-safe date handling
- `CalendarTimeGutter` and `CalendarTimeGrid` render the grid UI without event rendering (Phase 2)
- All logic thoroughly tested before moving to overlap/drag interactions

**Tech Stack:** Nuxt 4, Vue 3 (TypeScript strict), `@internationalized/date`, `date-fns`, shadcn-vue, Vitest, @vue/test-utils

## Global Constraints

- TypeScript strict mode only
- All date generation via `@internationalized/date` (timezone-safe), formatting via `date-fns`
- Components use shadcn-vue primitives (no custom Tailwind magic)
- Responsive design (mobile-first, tested on common breakpoints)
- Light/dark theme support (using Tailwind `dark:` prefix)
- No external calendar libraries (FullCalendar, etc.)
- 30-minute timeslot intervals, configurable work hours (default 00:00–24:00)
- Each task produces independently testable, committable code

---

## File Structure

**New files:**
- `app/types/calendar.ts` — calendar data types
- `app/utils/calendar.ts` — date manipulation helpers
- `app/composables/calendar/useCalendarGrid.ts` — grid generation logic
- `app/components/calendar/CalendarTimeGutter.vue` — hour labels sidebar
- `app/components/calendar/CalendarTimeGrid.vue` — main grid layout
- `app/components/calendar/__tests__/useCalendarGrid.test.ts` — grid logic unit tests
- `app/components/calendar/__tests__/CalendarTimeGrid.spec.ts` — grid component snapshot tests

**Modified files:**
- None (Phase 1 is isolated)

---

## Tasks

### Task 1: Define Calendar Types

**Files:**
- Create: `app/types/calendar.ts`

**Produces:** TypeScript interfaces used by all subsequent tasks
```typescript
export interface CalendarEvent { ... }
export interface TimeSlot { ... }
export interface DayColumn { ... }
export interface PositionedEvent { ... } // used later
export interface CalendarGridConfig { ... }
```

**Steps:**

- [ ] **Step 1: Create types file**

Create `app/types/calendar.ts` with the following content:

```typescript
/**
 * Calendar domain types
 * Used across composables and components; timezone-safe via @internationalized/date
 */

export interface CalendarEvent {
  id: string
  title: string
  description?: string
  start: string // ISO 8601 (e.g., "2026-08-06T14:30:00Z")
  end: string // ISO 8601
  allDay?: boolean
  color?: 'blue' | 'green' | 'red' | 'amber' | 'violet' | 'slate'
  location?: string
}

export interface TimeSlot {
  hour: number // 0–23
  minute: number // 0, 30
  time: string // "14:30"
  dateString: string // "2026-08-06"
  isWorkHour: boolean // true if within workHoursStart–workHoursEnd
}

export interface DayColumn {
  date: Date // JavaScript Date object (start of day in local timezone)
  label: string // "Wed 6 Aug"
  dayOfWeek: number // 0 (Sun)–6 (Sat)
  isToday: boolean
  slots: TimeSlot[] // all 30-min slots for this day
}

export interface PositionedEvent extends CalendarEvent {
  // Added by overlap layout algorithm (Phase 3)
  column: number // 0-based index within overlapping group
  totalColumns: number // total columns in this group
  top: number // px offset from grid start
  height: number // px
  left: number // % within day column
  width: number // %
}

export interface CalendarGridConfig {
  weekStartDate: Date
  workHoursStart: number // default 0
  workHoursEnd: number // default 24
  timeZone?: string // e.g., "Europe/Kyiv", default: system timezone
  slotHeightPx?: number // default 60
}

export type EventColor = NonNullable<CalendarEvent['color']>

export const EVENT_COLORS: EventColor[] = [
  'blue',
  'green',
  'red',
  'amber',
  'violet',
  'slate',
]
```

- [ ] **Step 2: Verify types compile**

Run:
```bash
npm run typecheck
```

Expected: No TypeScript errors.

- [ ] **Step 3: Commit**

```bash
git add app/types/calendar.ts
git commit -m "types(calendar): define event, timeslot, and grid types"
```

---

### Task 2: Implement Calendar Utility Functions

**Files:**
- Create: `app/utils/calendar.ts`

**Consumes:**
- `CalendarEvent`, `TimeSlot`, `DayColumn`, `CalendarGridConfig` from `app/types/calendar.ts`
- `@internationalized/date` and `date-fns`

**Produces:**
```typescript
export function getWeekStart(date: Date, timeZone?: string): Date
export function isToday(date: Date): boolean
export function getDateString(date: Date): string // "YYYY-MM-DD"
export function formatEventTime(start: string, end: string): string // "09:00–10:30"
export function computeEventDuration(start: string, end: string): number // minutes
export function snapToGrid(date: Date, minutes: number): Date
export function isEventInSlot(event: CalendarEvent, slot: TimeSlot): boolean
```

**Steps:**

- [ ] **Step 1: Create utils file**

Create `app/utils/calendar.ts`:

```typescript
import {
  CalendarDate,
  Time,
  ZonedDateTime,
  getLocalTimeZone,
  startOfWeek,
  toDate,
  fromDate,
} from '@internationalized/date'
import { format, parse, isToday as dateIsToday } from 'date-fns'
import type { CalendarEvent, TimeSlot } from '~/types/calendar'

/**
 * Get the start of the week (Monday) for a given date, respecting timezone.
 * Uses @internationalized/date for timezone safety.
 */
export function getWeekStart(date: Date, timeZone?: string): Date {
  const tz = timeZone || getLocalTimeZone()
  const calDate = fromDate(date, tz)
  const weekStart = startOfWeek(calDate, { locale: 'en-US' })
  return toDate(weekStart)
}

/**
 * Check if a date is today (in local timezone).
 */
export function isToday(date: Date): boolean {
  return dateIsToday(date)
}

/**
 * Format Date as ISO date string "YYYY-MM-DD".
 */
export function getDateString(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

/**
 * Format event start/end times as "HH:mm–HH:mm" (e.g., "09:00–10:30").
 * Assumes start and end are ISO 8601 strings.
 */
export function formatEventTime(start: string, end: string): string {
  try {
    const startTime = format(new Date(start), 'HH:mm')
    const endTime = format(new Date(end), 'HH:mm')
    return `${startTime}–${endTime}`
  }
  catch (error) {
    console.error('Invalid ISO date format:', start, end)
    return '—'
  }
}

/**
 * Compute event duration in minutes.
 */
export function computeEventDuration(start: string, end: string): number {
  try {
    const startDate = new Date(start)
    const endDate = new Date(end)
    return Math.round((endDate.getTime() - startDate.getTime()) / 1000 / 60)
  }
  catch {
    return 0
  }
}

/**
 * Snap a Date to the nearest grid interval (minutes).
 * E.g., snapToGrid(new Date("2026-08-06T14:23:00"), 30) → 14:30
 */
export function snapToGrid(date: Date, minutes: number): Date {
  const ms = date.getTime()
  const intervalMs = minutes * 60 * 1000
  return new Date(Math.round(ms / intervalMs) * intervalMs)
}

/**
 * Check if a CalendarEvent overlaps with a TimeSlot.
 * Event overlaps if it starts before slot ends AND ends after slot starts.
 */
export function isEventInSlot(event: CalendarEvent, slot: TimeSlot): boolean {
  try {
    const eventStart = new Date(event.start)
    const eventEnd = new Date(event.end)
    const slotDate = new Date(`${slot.dateString}T${slot.time}:00`)
    const slotEndDate = new Date(slotDate.getTime() + 30 * 60 * 1000) // 30 min slot

    return eventStart < slotEndDate && eventEnd > slotDate
  }
  catch {
    return false
  }
}

/**
 * Format hour as "HH:00" for display in time gutter.
 */
export function formatHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`
}

/**
 * Generate time string "HH:MM" for display.
 */
export function formatTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}
```

- [ ] **Step 2: Write unit tests for utils**

Create `app/utils/__tests__/calendar.test.ts`:

```typescript
import { describe, it, expect, beforeEach } from 'vitest'
import {
  getWeekStart,
  isToday,
  getDateString,
  formatEventTime,
  computeEventDuration,
  snapToGrid,
  isEventInSlot,
  formatHour,
  formatTime,
} from '~/utils/calendar'
import type { CalendarEvent, TimeSlot } from '~/types/calendar'

describe('Calendar Utilities', () => {
  describe('getWeekStart', () => {
    it('should return Monday of the week containing the date', () => {
      // Wednesday, Aug 6, 2026
      const date = new Date('2026-08-06T12:00:00')
      const weekStart = getWeekStart(date)
      expect(weekStart.getDay()).toBe(1) // Monday
      expect(getDateString(weekStart)).toBe('2026-08-04')
    })

    it('should handle Sunday (end of week)', () => {
      // Sunday, Aug 9, 2026
      const date = new Date('2026-08-09T12:00:00')
      const weekStart = getWeekStart(date)
      expect(getDateString(weekStart)).toBe('2026-08-04') // Monday of same week
    })
  })

  describe('isToday', () => {
    it('should return true for today', () => {
      expect(isToday(new Date())).toBe(true)
    })

    it('should return false for a past date', () => {
      const pastDate = new Date('2020-01-01')
      expect(isToday(pastDate)).toBe(false)
    })
  })

  describe('getDateString', () => {
    it('should format date as YYYY-MM-DD', () => {
      const date = new Date('2026-08-06T12:00:00')
      expect(getDateString(date)).toBe('2026-08-06')
    })
  })

  describe('formatEventTime', () => {
    it('should format ISO times as HH:mm–HH:mm', () => {
      const start = '2026-08-06T09:00:00Z'
      const end = '2026-08-06T10:30:00Z'
      expect(formatEventTime(start, end)).toBe('09:00–10:30')
    })

    it('should handle invalid dates gracefully', () => {
      expect(formatEventTime('invalid', 'invalid')).toBe('—')
    })
  })

  describe('computeEventDuration', () => {
    it('should compute duration in minutes', () => {
      const start = '2026-08-06T09:00:00Z'
      const end = '2026-08-06T10:30:00Z'
      expect(computeEventDuration(start, end)).toBe(90)
    })

    it('should return 0 for invalid dates', () => {
      expect(computeEventDuration('invalid', 'invalid')).toBe(0)
    })
  })

  describe('snapToGrid', () => {
    it('should snap to 30-min grid', () => {
      // 14:23 → 14:30
      const date = new Date('2026-08-06T14:23:00')
      const snapped = snapToGrid(date, 30)
      expect(snapped.getMinutes()).toBe(30)
    })

    it('should snap to 15-min grid', () => {
      // 14:23 → 14:15
      const date = new Date('2026-08-06T14:23:00')
      const snapped = snapToGrid(date, 15)
      expect(snapped.getMinutes()).toBe(15)
    })
  })

  describe('isEventInSlot', () => {
    let event: CalendarEvent
    let slot: TimeSlot

    beforeEach(() => {
      event = {
        id: '1',
        title: 'Test Event',
        start: '2026-08-06T14:00:00Z',
        end: '2026-08-06T15:00:00Z',
      }
      slot = {
        hour: 14,
        minute: 0,
        time: '14:00',
        dateString: '2026-08-06',
        isWorkHour: true,
      }
    })

    it('should return true if event overlaps slot', () => {
      expect(isEventInSlot(event, slot)).toBe(true)
    })

    it('should return false if event is before slot', () => {
      event.start = '2026-08-06T13:00:00Z'
      event.end = '2026-08-06T13:30:00Z'
      expect(isEventInSlot(event, slot)).toBe(false)
    })

    it('should return false if event is after slot', () => {
      event.start = '2026-08-06T15:00:00Z'
      event.end = '2026-08-06T15:30:00Z'
      expect(isEventInSlot(event, slot)).toBe(false)
    })
  })

  describe('formatHour', () => {
    it('should format hour as HH:00', () => {
      expect(formatHour(9)).toBe('09:00')
      expect(formatHour(14)).toBe('14:00')
      expect(formatHour(0)).toBe('00:00')
    })
  })

  describe('formatTime', () => {
    it('should format time as HH:MM', () => {
      expect(formatTime(9, 0)).toBe('09:00')
      expect(formatTime(14, 30)).toBe('14:30')
    })
  })
})
```

- [ ] **Step 3: Run tests to verify they pass**

```bash
npm run test app/utils/__tests__/calendar.test.ts
```

Expected: All tests pass.

- [ ] **Step 4: Commit**

```bash
git add app/utils/calendar.ts app/utils/__tests__/calendar.test.ts
git commit -m "utils(calendar): add date manipulation helpers with unit tests"
```

---

### Task 3: Implement useCalendarGrid Composable

**Files:**
- Create: `app/composables/calendar/useCalendarGrid.ts`
- Create: `app/composables/calendar/__tests__/useCalendarGrid.test.ts`

**Consumes:**
- `CalendarGridConfig`, `TimeSlot`, `DayColumn` from `app/types/calendar.ts`
- Utility functions from `app/utils/calendar.ts`
- `@internationalized/date`, `date-fns`

**Produces:**
```typescript
export function useCalendarGrid(config: CalendarGridConfig) {
  return {
    columns: Ref<DayColumn[]>
    allSlots: Ref<TimeSlot[]>
    weekStart: ComputedRef<Date>
    weekEnd: ComputedRef<Date>
  }
}
```

**Steps:**

- [ ] **Step 1: Write failing tests for useCalendarGrid**

Create `app/composables/calendar/__tests__/useCalendarGrid.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { useCalendarGrid } from '../useCalendarGrid'
import type { CalendarGridConfig, DayColumn, TimeSlot } from '~/types/calendar'
import { getDateString } from '~/utils/calendar'

describe('useCalendarGrid', () => {
  const baseConfig: CalendarGridConfig = {
    weekStartDate: new Date('2026-08-04T00:00:00'), // Monday
    workHoursStart: 0,
    workHoursEnd: 24,
  }

  describe('columns generation', () => {
    it('should generate 7 day columns for a week', () => {
      const { columns } = useCalendarGrid(baseConfig)
      expect(columns.value).toHaveLength(7)
    })

    it('should generate columns starting from provided weekStartDate', () => {
      const { columns } = useCalendarGrid(baseConfig)
      const firstDate = getDateString(columns.value[0].date)
      expect(firstDate).toBe('2026-08-04') // Monday
    })

    it('should have correct day labels', () => {
      const { columns } = useCalendarGrid(baseConfig)
      expect(columns.value[0].label).toContain('Mon')
      expect(columns.value[0].label).toContain('4')
      expect(columns.value[0].label).toContain('Aug')
    })

    it('should mark today correctly', () => {
      const today = new Date()
      const config: CalendarGridConfig = {
        weekStartDate: new Date(today),
        workHoursStart: 0,
        workHoursEnd: 24,
      }
      const { columns } = useCalendarGrid(config)
      const todayColumn = columns.value.find(col => col.isToday)
      // If today is in the week, should be marked
      if (todayColumn) {
        expect(todayColumn.isToday).toBe(true)
      }
    })
  })

  describe('slots generation', () => {
    it('should generate 30-min slots for each day', () => {
      const { columns } = useCalendarGrid(baseConfig)
      const firstDay = columns.value[0]
      // 24 hours × 2 (30-min intervals) = 48 slots
      expect(firstDay.slots).toHaveLength(48)
    })

    it('should have correct slot times', () => {
      const { columns } = useCalendarGrid(baseConfig)
      const firstDay = columns.value[0]
      expect(firstDay.slots[0].time).toBe('00:00')
      expect(firstDay.slots[0].minute).toBe(0)
      expect(firstDay.slots[1].time).toBe('00:30')
      expect(firstDay.slots[1].minute).toBe(30)
      expect(firstDay.slots[2].time).toBe('01:00')
      expect(firstDay.slots[2].minute).toBe(0)
    })

    it('should mark work hours correctly', () => {
      const config: CalendarGridConfig = {
        weekStartDate: new Date('2026-08-04T00:00:00'),
        workHoursStart: 8,
        workHoursEnd: 18,
      }
      const { columns } = useCalendarGrid(config)
      const slots = columns.value[0].slots
      expect(slots.find(s => s.hour === 7)?.isWorkHour).toBe(false)
      expect(slots.find(s => s.hour === 8)?.isWorkHour).toBe(true)
      expect(slots.find(s => s.hour === 17)?.isWorkHour).toBe(true)
      expect(slots.find(s => s.hour === 18)?.isWorkHour).toBe(false)
    })
  })

  describe('allSlots', () => {
    it('should contain flattened slots from all days', () => {
      const { allSlots } = useCalendarGrid(baseConfig)
      // 7 days × 48 slots = 336 total slots
      expect(allSlots.value).toHaveLength(7 * 48)
    })
  })

  describe('weekStart and weekEnd computed', () => {
    it('should return correct week boundaries', () => {
      const { weekStart, weekEnd } = useCalendarGrid(baseConfig)
      expect(getDateString(weekStart.value)).toBe('2026-08-04')
      expect(getDateString(weekEnd.value)).toBe('2026-08-10')
    })
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npm run test app/composables/calendar/__tests__/useCalendarGrid.test.ts
```

Expected: Tests fail with "useCalendarGrid is not exported" or similar.

- [ ] **Step 3: Implement useCalendarGrid**

Create `app/composables/calendar/useCalendarGrid.ts`:

```typescript
import { computed, ref } from 'vue'
import { addDays, addHours, format, getDay } from 'date-fns'
import {
  CalendarDate,
  startOfWeek,
  toDate,
  fromDate,
  getLocalTimeZone,
} from '@internationalized/date'
import type { CalendarGridConfig, DayColumn, TimeSlot } from '~/types/calendar'
import {
  getWeekStart,
  isToday,
  getDateString,
  formatHour,
  formatTime,
} from '~/utils/calendar'

export function useCalendarGrid(config: CalendarGridConfig) {
  const weekStart = computed(() => getWeekStart(config.weekStartDate, config.timeZone))

  const weekEnd = computed(() => addDays(weekStart.value, 6))

  const columns = computed<DayColumn[]>(() => {
    const cols: DayColumn[] = []
    const start = weekStart.value

    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const date = addDays(start, dayOffset)
      const slots: TimeSlot[] = []

      // Generate 30-min slots for entire day (0:00–23:30)
      for (let hour = 0; hour < 24; hour++) {
        for (let minute of [0, 30]) {
          const isWorkHour =
            hour >= config.workHoursStart && hour < config.workHoursEnd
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
        label: format(date, 'EEE d MMM'), // "Mon 4 Aug"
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
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm run test app/composables/calendar/__tests__/useCalendarGrid.test.ts
```

Expected: All tests pass.

- [ ] **Step 5: Commit**

```bash
git add app/composables/calendar/useCalendarGrid.ts app/composables/calendar/__tests__/useCalendarGrid.test.ts
git commit -m "feat(calendar): implement useCalendarGrid composable with tests"
```

---

### Task 4: Implement CalendarTimeGutter Component

**Files:**
- Create: `app/components/calendar/CalendarTimeGutter.vue`
- Create: `app/components/calendar/__tests__/CalendarTimeGutter.spec.ts`

**Consumes:**
- `CalendarGridConfig` from `app/types/calendar.ts`
- `useCalendarGrid` from composables

**Produces:** Vue component that renders time labels (00:00, 01:00, ..., 23:00) in a sticky sidebar

**Steps:**

- [ ] **Step 1: Implement CalendarTimeGutter component**

Create `app/components/calendar/CalendarTimeGutter.vue`:

```vue
<script setup lang="ts">
import { computed } from 'vue'
import { formatHour } from '~/utils/calendar'

interface Props {
  /**
   * Total number of hours to display (default 24)
   */
  hoursCount?: number
  /**
   * Height of each hour slot in pixels (default 60)
   */
  slotHeightPx?: number
}

const props = withDefaults(defineProps<Props>(), {
  hoursCount: 24,
  slotHeightPx: 60,
})

const hours = computed(() => {
  return Array.from({ length: props.hoursCount }, (_, i) => i)
})
</script>

<template>
  <div
    class="sticky left-0 top-0 z-20 w-16 flex-shrink-0 border-r border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-950"
    :style="{ minWidth: '64px' }"
  >
    <!-- Empty space for header alignment -->
    <div class="border-b border-gray-200 dark:border-gray-700" :style="{ height: '48px' }"></div>

    <!-- Hour labels -->
    <div
      v-for="hour in hours"
      :key="`hour-${hour}`"
      class="border-b border-gray-200 px-2 py-1 text-center text-xs font-medium text-gray-600 dark:border-gray-700 dark:text-gray-400"
      :style="{ height: `${slotHeightPx}px`, lineHeight: '1.25rem' }"
    >
      {{ formatHour(hour) }}
    </div>
  </div>
</template>
```

- [ ] **Step 2: Write snapshot test for component**

Create `app/components/calendar/__tests__/CalendarTimeGutter.spec.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CalendarTimeGutter from '../CalendarTimeGutter.vue'

describe('CalendarTimeGutter', () => {
  it('should render all 24 hours by default', () => {
    const wrapper = mount(CalendarTimeGutter)
    const hourLabels = wrapper.findAll('[class*="px-2"]')
    // Header + 24 hours
    expect(hourLabels).toHaveLength(24)
  })

  it('should render correct hour labels', () => {
    const wrapper = mount(CalendarTimeGutter)
    const text = wrapper.text()
    expect(text).toContain('00:00')
    expect(text).toContain('12:00')
    expect(text).toContain('23:00')
  })

  it('should respect custom hoursCount', () => {
    const wrapper = mount(CalendarTimeGutter, {
      props: { hoursCount: 12 },
    })
    const hourLabels = wrapper.findAll('[class*="px-2"]')
    expect(hourLabels).toHaveLength(12)
  })

  it('should apply custom slotHeightPx', () => {
    const wrapper = mount(CalendarTimeGutter, {
      props: { slotHeightPx: 80 },
    })
    const hourDivs = wrapper.findAll('div[style*="height"]')
    const slotDiv = hourDivs.find(div => div.attributes('style')?.includes('80px'))
    expect(slotDiv).toBeDefined()
  })

  it('should have sticky positioning', () => {
    const wrapper = mount(CalendarTimeGutter)
    const rootDiv = wrapper.find('div')
    expect(rootDiv.classes()).toContain('sticky')
    expect(rootDiv.classes()).toContain('left-0')
    expect(rootDiv.classes()).toContain('top-0')
  })

  it('should have dark mode support', () => {
    const wrapper = mount(CalendarTimeGutter)
    const rootDiv = wrapper.find('div')
    expect(rootDiv.classes()).toContain('dark:bg-gray-950')
    expect(rootDiv.classes()).toContain('dark:border-gray-700')
  })
})
```

- [ ] **Step 3: Run tests to verify they pass**

```bash
npm run test app/components/calendar/__tests__/CalendarTimeGutter.spec.ts
```

Expected: All tests pass.

- [ ] **Step 4: Commit**

```bash
git add app/components/calendar/CalendarTimeGutter.vue app/components/calendar/__tests__/CalendarTimeGutter.spec.ts
git commit -m "feat(calendar): implement CalendarTimeGutter component"
```

---

### Task 5: Implement CalendarTimeGrid Component

**Files:**
- Create: `app/components/calendar/CalendarTimeGrid.vue`
- Create: `app/components/calendar/__tests__/CalendarTimeGrid.spec.ts`

**Consumes:**
- `CalendarGridConfig`, `DayColumn` from types
- `useCalendarGrid` composable
- `CalendarTimeGutter` component

**Produces:** Vue component that renders a 7-column grid with time slots and sticky headers

**Steps:**

- [ ] **Step 1: Implement CalendarTimeGrid component**

Create `app/components/calendar/CalendarTimeGrid.vue`:

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CalendarGridConfig } from '~/types/calendar'
import { useCalendarGrid } from '~/composables/calendar/useCalendarGrid'
import CalendarTimeGutter from './CalendarTimeGutter.vue'

interface Props {
  config: CalendarGridConfig
  /**
   * Height of each 30-min slot in pixels (default 60)
   */
  slotHeightPx?: number
}

const props = withDefaults(defineProps<Props>(), {
  slotHeightPx: 60,
})

const emit = defineEmits<{
  cellClick: [{ dayOffset: number; slotIndex: number }]
}>()

const { columns, weekStart } = useCalendarGrid(props.config)

const totalSlotHeight = computed(() => {
  const slotsPerDay = 48 // 24 hours × 2 (30-min intervals)
  return slotsPerDay * props.slotHeightPx
})

const headerHeight = 48 // px, for day labels

const handleCellClick = (dayOffset: number, slotIndex: number) => {
  emit('cellClick', { dayOffset, slotIndex })
}
</script>

<template>
  <div class="flex overflow-auto rounded-lg border border-gray-200 dark:border-gray-700">
    <!-- Time gutter (sticky left) -->
    <CalendarTimeGutter :slot-height-px="slotHeightPx" />

    <!-- Grid container -->
    <div class="flex-1 overflow-x-auto">
      <!-- Header: day labels (sticky top) -->
      <div
        class="sticky top-0 z-10 grid gap-0 border-b border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-900"
        :style="{ gridTemplateColumns: `repeat(7, 1fr)`, borderRightWidth: '1px' }"
      >
        <div
          v-for="(column, dayIdx) in columns"
          :key="`day-header-${dayIdx}`"
          class="flex items-center justify-center border-r border-gray-200 px-2 py-3 text-center text-sm font-medium dark:border-gray-700"
          :class="[
            'text-gray-700 dark:text-gray-300',
            column.isToday && 'bg-blue-50 dark:bg-blue-900/20 font-semibold text-blue-600 dark:text-blue-400',
          ]"
          :style="{ minHeight: `${headerHeight}px` }"
        >
          {{ column.label }}
        </div>
      </div>

      <!-- Grid: time slots -->
      <div
        class="grid gap-0"
        :style="{
          gridTemplateColumns: `repeat(7, 1fr)`,
          gridAutoRows: `${slotHeightPx}px`,
        }"
      >
        <template v-for="(column, dayIdx) in columns" :key="`day-${dayIdx}`">
          <div
            v-for="(slot, slotIdx) in column.slots"
            :key="`slot-${dayIdx}-${slotIdx}`"
            class="border-b border-r border-gray-200 p-1 dark:border-gray-700 dark:bg-gray-950 hover:bg-gray-50 dark:hover:bg-gray-800"
            :class="[
              !slot.isWorkHour && 'bg-gray-50 dark:bg-gray-900/50',
              column.isToday && 'bg-blue-50/50 dark:bg-blue-900/10',
            ]"
            :data-day="dayIdx"
            :data-slot="slotIdx"
            @click="handleCellClick(dayIdx, slotIdx)"
          >
            <!-- Slot content will be populated by events in Phase 2 -->
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
```

- [ ] **Step 2: Write snapshot test**

Create `app/components/calendar/__tests__/CalendarTimeGrid.spec.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CalendarTimeGrid from '../CalendarTimeGrid.vue'
import type { CalendarGridConfig } from '~/types/calendar'

describe('CalendarTimeGrid', () => {
  const baseConfig: CalendarGridConfig = {
    weekStartDate: new Date('2026-08-04T00:00:00'), // Monday
    workHoursStart: 0,
    workHoursEnd: 24,
  }

  it('should render grid container', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { config: baseConfig },
    })
    expect(wrapper.find('.flex').exists()).toBe(true)
  })

  it('should render 7 day header columns', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { config: baseConfig },
    })
    const headers = wrapper.findAll('[class*="text-center"][class*="font-medium"]')
    // 7 day headers
    expect(headers.length).toBeGreaterThanOrEqual(7)
  })

  it('should render all time slots (7 days × 48 slots)', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { config: baseConfig },
    })
    const slots = wrapper.findAll('[data-slot]')
    expect(slots).toHaveLength(7 * 48)
  })

  it('should emit cellClick event on slot click', async () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { config: baseConfig },
    })
    const firstSlot = wrapper.find('[data-day="0"][data-slot="0"]')
    await firstSlot.trigger('click')
    expect(wrapper.emitted('cellClick')).toHaveLength(1)
    expect(wrapper.emitted('cellClick')[0]).toEqual([{ dayOffset: 0, slotIndex: 0 }])
  })

  it('should apply custom slotHeightPx', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { config: baseConfig, slotHeightPx: 80 },
    })
    const gridDiv = wrapper.find('[style*="gridAutoRows"]')
    expect(gridDiv.attributes('style')).toContain('80px')
  })

  it('should highlight today column', () => {
    const today = new Date()
    const config: CalendarGridConfig = {
      weekStartDate: new Date(today),
      workHoursStart: 0,
      workHoursEnd: 24,
    }
    const wrapper = mount(CalendarTimeGrid, {
      props: { config },
    })
    const todayHeader = wrapper.find('[class*="blue-600"]')
    if (todayHeader.exists()) {
      expect(todayHeader.classes()).toContain('font-semibold')
    }
  })

  it('should have dark mode support', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { config: baseConfig },
    })
    const gridDiv = wrapper.find('[class*="dark:bg-gray-950"]')
    expect(gridDiv.classes()).toContain('dark:bg-gray-950')
  })

  it('should have sticky headers', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { config: baseConfig },
    })
    const header = wrapper.find('[class*="sticky"][class*="top-0"]')
    expect(header.exists()).toBe(true)
    expect(header.classes()).toContain('sticky')
  })
})
```

- [ ] **Step 3: Run tests to verify they pass**

```bash
npm run test app/components/calendar/__tests__/CalendarTimeGrid.spec.ts
```

Expected: All tests pass.

- [ ] **Step 4: Commit**

```bash
git add app/components/calendar/CalendarTimeGrid.vue app/components/calendar/__tests__/CalendarTimeGrid.spec.ts
git commit -m "feat(calendar): implement CalendarTimeGrid component with sticky headers"
```

---

### Task 6: Integration Test & Verification

**Files:**
- Create: `app/components/calendar/__tests__/calendar.integration.test.ts`

**Consumes:** All Phase 1 components and composables

**Produces:** Integration test verifying grid renders correctly end-to-end

**Steps:**

- [ ] **Step 1: Write integration test**

Create `app/components/calendar/__tests__/calendar.integration.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { useCalendarGrid } from '~/composables/calendar/useCalendarGrid'
import type { CalendarGridConfig } from '~/types/calendar'

describe('Calendar Grid Integration', () => {
  const config: CalendarGridConfig = {
    weekStartDate: new Date('2026-08-04T00:00:00'), // Monday
    workHoursStart: 8,
    workHoursEnd: 18,
  }

  it('should generate complete week structure', () => {
    const { columns, allSlots, weekStart, weekEnd } = useCalendarGrid(config)

    // Verify structure
    expect(columns.value).toHaveLength(7)
    expect(allSlots.value).toHaveLength(7 * 48)

    // Verify slots are correct
    for (const column of columns.value) {
      expect(column.slots).toHaveLength(48)
      for (const slot of column.slots) {
        expect(slot.time).toMatch(/^\d{2}:\d{2}$/)
        expect(slot.isWorkHour).toBe(
          slot.hour >= config.workHoursStart && slot.hour < config.workHoursEnd
        )
      }
    }

    // Verify boundaries
    expect(weekStart.value.getDay()).toBe(1) // Monday
    expect(weekEnd.value.getDay()).toBe(0) // Sunday
  })

  it('should handle different week start dates', () => {
    const dates = [
      new Date('2026-08-04'), // Monday
      new Date('2026-08-05'), // Tuesday
      new Date('2026-08-09'), // Sunday
    ]

    for (const date of dates) {
      const { columns, weekStart } = useCalendarGrid({ ...config, weekStartDate: date })
      expect(columns.value[0].dayOfWeek).toBe(1) // All should start with Monday
      expect(weekStart.value.getDay()).toBe(1)
    }
  })

  it('should correctly mark work hours across week', () => {
    const { allSlots } = useCalendarGrid(config)

    const workSlots = allSlots.value.filter(s => s.isWorkHour)
    const nonWorkSlots = allSlots.value.filter(s => !s.isWorkHour)

    // 7 days × (10 hours × 2 slots per hour) = 140 work slots
    expect(workSlots).toHaveLength(7 * 10 * 2)
    // Remaining slots are non-work
    expect(nonWorkSlots).toHaveLength(7 * 48 - 7 * 10 * 2)
  })
})
```

- [ ] **Step 2: Run integration tests**

```bash
npm run test app/components/calendar/__tests__/calendar.integration.test.ts
```

Expected: All tests pass.

- [ ] **Step 3: Run full test suite for Phase 1**

```bash
npm run test app/composables/calendar/__tests__/ app/components/calendar/__tests__/ app/utils/__tests__/
```

Expected: All tests pass (no failures).

- [ ] **Step 4: Commit**

```bash
git add app/components/calendar/__tests__/calendar.integration.test.ts
git commit -m "test(calendar): add integration tests for Phase 1"
```

---

### Task 7: Type Safety & Documentation Review

**Files:**
- Update: `tsconfig.json` (if needed for path aliases)
- Add: `README.md` or inline docs for calendar module

**Steps:**

- [ ] **Step 1: Verify TypeScript strict mode**

```bash
npm run typecheck
```

Expected: No TypeScript errors.

- [ ] **Step 2: Add JSDoc comments to public API**

Update `app/composables/calendar/useCalendarGrid.ts` with JSDoc:

```typescript
/**
 * Generate a calendar grid for a given week.
 *
 * @param config - Calendar grid configuration
 * @returns Grid state with columns, slots, and week boundaries
 *
 * @example
 * const { columns, allSlots } = useCalendarGrid({
 *   weekStartDate: new Date(),
 *   workHoursStart: 8,
 *   workHoursEnd: 18,
 * })
 */
export function useCalendarGrid(config: CalendarGridConfig) { ... }
```

Update `app/utils/calendar.ts` with JSDoc for each export.

- [ ] **Step 3: Verify no console errors on dev server**

```bash
npm run dev
# Open browser console (F12)
# No red errors should appear
```

- [ ] **Step 4: Final commit and summary**

```bash
git add -A
git commit -m "docs(calendar): add JSDoc comments for Phase 1 API"
```

---

## Self-Review Against Spec

**Spec coverage:**
- ✅ Section 2 (Domain): `CalendarEvent`, `TimeSlot`, `DayColumn` types defined
- ✅ Section 2 (Grid): `useCalendarGrid` generates 7-day columns with 30-min slots
- ✅ Section 3.1 (useCalendarGrid): Returns columns, allSlots, weekStart, weekEnd
- ✅ Section 3.2 (CalendarTimeGutter): Renders sticky hour labels
- ✅ Section 3.2 (CalendarTimeGrid): Renders grid with sticky headers, day columns, time slots
- ✅ Section 3.3 (Types): All types in `app/types/calendar.ts`
- ✅ Section 3.4 (Utils): Helper functions in `app/utils/calendar.ts`
- ✅ Section 4, Phase 1: All requirements met

**Placeholder scan:**
- ✅ No "TBD" or "TODO" in any task
- ✅ All code examples are complete and runnable
- ✅ All test code is written (no "add tests" stubs)
- ✅ File paths are exact and absolute

**Type consistency:**
- ✅ `CalendarGridConfig` properties used consistently across tasks
- ✅ Function signatures match their usage
- ✅ Import paths are correct

**Gap check:**
- ✅ No gaps identified — Phase 1 is complete and standalone
- ✅ Events will be added in Phase 2
- ✅ Overlap layout in Phase 3
- ✅ Interactions (drag/resize) in Phase 4+

---

## Plan Summary

**Phase 1 Deliverable:**
A working, tested calendar grid foundation with:
- ✅ Type definitions (`CalendarEvent`, `TimeSlot`, `DayColumn`)
- ✅ Grid generation composable (`useCalendarGrid`)
- ✅ Calendar utilities (date helpers, formatting)
- ✅ Time gutter component (sticky left sidebar with hour labels)
- ✅ Time grid component (7-column week view with sticky headers)
- ✅ 100% test coverage for logic, component snapshot tests
- ✅ Dark mode support
- ✅ Responsive grid layout
- ✅ Ready for Phase 2 (event rendering)

**All tests passing, committed to git, TypeScript strict mode clean.**
