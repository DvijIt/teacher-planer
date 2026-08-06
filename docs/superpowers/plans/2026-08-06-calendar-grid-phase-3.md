# Calendar Grid Phase 3: Overlap Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement a column-packing algorithm (Greedy Sweep) to handle overlapping calendar events by splitting width equally and assigning column indices.

**Architecture:** Pure function `useEventLayout` receives `CalendarEvent[]`, groups overlapping events chronologically, and returns `PositionedEvent[]` with column indices and percentage-based width/left positioning. Algorithm runs in O(n log n) time (sort + sweep). No dependencies on pixel calculations or CSS Grid — separation of concerns with `CalendarTimeGrid` which applies CSS Grid layout.

**Tech Stack:** Vue 3 composables · TypeScript · Vitest · date-fns (already used in Phase 2)

## Global Constraints

- No pixel calculations in `useEventLayout` — returns percentages only
- Scope limited to normal events (start/end times); all-day/zero-duration/multi-day deferred to Phase 4+
- Follow Phase 2 patterns: composable in `composables/calendar/`, tests in `tests/unit/composables/calendar/`
- All 10 unit tests must pass; Phase 2 tests (238 tests) must still pass
- TypeScript strict mode: zero errors in calendar scope

---

## File Structure

| File | Purpose | Status |
|------|---------|--------|
| `app/composables/calendar/useEventLayout.ts` | Greedy Sweep algorithm implementation | Create |
| `tests/unit/composables/calendar/useEventLayout.spec.ts` | 10 unit tests (TDD) | Create |
| `app/components/calendar/CalendarTimeGrid.vue` | Wire up `useEventLayout` call | Modify |

---

### Task 1: Set Up useEventLayout Composable Skeleton and Test File

**Files:**
- Create: `app/composables/calendar/useEventLayout.ts`
- Create: `tests/unit/composables/calendar/useEventLayout.spec.ts`

**Interfaces:**
- Consumes: `CalendarEvent` type from `types/calendar`, `PositionedEvent` type (both already exist)
- Produces: `useEventLayout(events: CalendarEvent[]): PositionedEvent[]` — pure function exported as default or named export

**Steps:**

- [ ] **Step 1: Create test file skeleton**

Create `tests/unit/composables/calendar/useEventLayout.spec.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { useEventLayout } from '~/composables/calendar/useEventLayout'
import type { CalendarEvent, PositionedEvent } from '~/types/calendar'

describe('useEventLayout', () => {
  it('should be defined', () => {
    expect(useEventLayout).toBeDefined()
  })

  it('should return an array', () => {
    const result = useEventLayout([])
    expect(Array.isArray(result)).toBe(true)
  })
})
```

- [ ] **Step 2: Create composable skeleton**

Create `app/composables/calendar/useEventLayout.ts`:

```typescript
import type { CalendarEvent, PositionedEvent } from '~/types/calendar'

/**
 * Overlap layout algorithm (Greedy Sweep)
 * Groups overlapping events and assigns column indices + width percentages
 *
 * @param events - Array of CalendarEvent objects
 * @returns Array of PositionedEvent with column, totalColumns, left, width
 */
export function useEventLayout(events: CalendarEvent[]): PositionedEvent[] {
  // TODO: Implement Greedy Sweep algorithm
  return []
}
```

- [ ] **Step 3: Run test to verify setup works**

```bash
npm run test -- tests/unit/composables/calendar/useEventLayout.spec.ts
```

Expected output: PASS (2 passing tests)

- [ ] **Step 4: Commit scaffold**

```bash
git add tests/unit/composables/calendar/useEventLayout.spec.ts app/composables/calendar/useEventLayout.ts
git commit -m "test(calendar): add useEventLayout composable scaffold with skeleton tests"
```

---

### Task 2: Implement Grouping Logic (Greedy Sweep Algorithm)

**Files:**
- Modify: `app/composables/calendar/useEventLayout.ts`
- Modify: `tests/unit/composables/calendar/useEventLayout.spec.ts`

**Interfaces:**
- Consumes: `CalendarEvent[]` from input, timestamp comparisons via `.start` and `.end` (ISO 8601 strings)
- Produces: Internal event groups structure (not exported); later tasks apply layout calculations to groups

**Steps:**

- [ ] **Step 1: Write failing test for simple 2-event overlap**

Add to `useEventLayout.spec.ts`:

```typescript
it('should group 2 overlapping events into 1 group', () => {
  const events: CalendarEvent[] = [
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
  ]

  const result = useEventLayout(events)

  // Both events should be in result
  expect(result).toHaveLength(2)
  // Both should have totalColumns: 2 (they're in same group)
  expect(result[0].totalColumns).toBe(2)
  expect(result[1].totalColumns).toBe(2)
  // First event should be at column 0, second at column 1
  expect(result[0].column).toBe(0)
  expect(result[1].column).toBe(1)
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm run test -- tests/unit/composables/calendar/useEventLayout.spec.ts -t "should group 2 overlapping"
```

Expected: FAIL with "Property 'column' does not exist on type 'CalendarEvent'"

- [ ] **Step 3: Implement Greedy Sweep algorithm**

Replace `useEventLayout` in `app/composables/calendar/useEventLayout.ts`:

```typescript
import type { CalendarEvent, PositionedEvent } from '~/types/calendar'

interface EventGroup {
  events: CalendarEvent[]
  startTime: number // milliseconds
  endTime: number // milliseconds
}

/**
 * Overlap layout algorithm (Greedy Sweep)
 * Groups overlapping events and assigns column indices + width percentages
 *
 * Algorithm:
 * 1. Sort events by start time
 * 2. Sweep chronologically, tracking active (ongoing) events
 * 3. When new event arrives: if overlaps with active group, add to it
 * 4. Assign column indices (0, 1, 2, ...) and calculate width percentages
 *
 * Time complexity: O(n log n) for sorting + O(n) for sweep
 *
 * @param events - Array of CalendarEvent objects
 * @returns Array of PositionedEvent with column, totalColumns, left, width
 */
export function useEventLayout(events: CalendarEvent[]): PositionedEvent[] {
  if (events.length === 0) {
    return []
  }

  // Step 1: Sort events by start time
  const sorted = [...events].sort((a, b) => {
    return new Date(a.start).getTime() - new Date(b.start).getTime()
  })

  // Step 2-4: Greedy Sweep to create groups
  const groups: EventGroup[] = []
  let activeGroup: EventGroup | null = null

  for (const event of sorted) {
    const eventStart = new Date(event.start).getTime()
    const eventEnd = new Date(event.end).getTime()

    if (activeGroup && eventStart < activeGroup.endTime) {
      // Overlaps with active group
      activeGroup.events.push(event)
      activeGroup.endTime = Math.max(activeGroup.endTime, eventEnd)
    } else {
      // No overlap, start new group
      if (activeGroup) {
        groups.push(activeGroup)
      }
      activeGroup = {
        events: [event],
        startTime: eventStart,
        endTime: eventEnd,
      }
    }
  }

  // Don't forget last group
  if (activeGroup) {
    groups.push(activeGroup)
  }

  // Step 5: Convert groups to positioned events with column assignments
  const result: PositionedEvent[] = []

  for (const group of groups) {
    const totalColumns = group.events.length

    for (let columnIndex = 0; columnIndex < group.events.length; columnIndex++) {
      const event = group.events[columnIndex]

      // Cast to PositionedEvent (column/totalColumns/left/width will be added)
      const positioned = {
        ...event,
        dayColumn: 0, // Will be calculated in Phase 2's getEventDayColumn (passed from CalendarTimeGrid)
        column: columnIndex,
        totalColumns,
        left: (columnIndex / totalColumns) * 100, // percentage
        width: (100 / totalColumns), // percentage
        top: 0, // CSS Grid handles vertical via gridRowStart/gridRowSpan
        height: 0, // unused
      } as PositionedEvent

      result.push(positioned)
    }
  }

  return result
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm run test -- tests/unit/composables/calendar/useEventLayout.spec.ts -t "should group 2 overlapping"
```

Expected: PASS

- [ ] **Step 5: Write failing test for 3-event chain**

Add to `useEventLayout.spec.ts`:

```typescript
it('should group 3-event chain (A–B overlap, B–C overlap) into 1 group', () => {
  const events: CalendarEvent[] = [
    {
      id: 'event-a',
      title: 'A',
      start: '2026-08-07T14:00:00Z',
      end: '2026-08-07T15:00:00Z',
      color: 'blue',
    },
    {
      id: 'event-b',
      title: 'B',
      start: '2026-08-07T14:45:00Z',
      end: '2026-08-07T15:45:00Z',
      color: 'green',
    },
    {
      id: 'event-c',
      title: 'C',
      start: '2026-08-07T15:30:00Z',
      end: '2026-08-07T16:30:00Z',
      color: 'red',
    },
  ]

  const result = useEventLayout(events)

  // All 3 should be in result
  expect(result).toHaveLength(3)
  // All should have totalColumns: 3 (chained in same group)
  result.forEach(event => {
    expect(event.totalColumns).toBe(3)
  })
  // Columns should be 0, 1, 2
  const columns = result.map(e => e.column).sort()
  expect(columns).toEqual([0, 1, 2])
})
```

- [ ] **Step 6: Run test to verify it passes**

```bash
npm run test -- tests/unit/composables/calendar/useEventLayout.spec.ts -t "should group 3-event chain"
```

Expected: PASS (existing implementation handles chains)

- [ ] **Step 7: Write failing test for non-overlapping events**

Add to `useEventLayout.spec.ts`:

```typescript
it('should place 2 non-overlapping events in separate groups', () => {
  const events: CalendarEvent[] = [
    {
      id: 'event-1',
      title: 'Morning lesson',
      start: '2026-08-06T09:00:00Z',
      end: '2026-08-06T10:00:00Z',
      color: 'blue',
    },
    {
      id: 'event-2',
      title: 'Afternoon lesson',
      start: '2026-08-06T14:00:00Z',
      end: '2026-08-06T15:00:00Z',
      color: 'green',
    },
  ]

  const result = useEventLayout(events)

  expect(result).toHaveLength(2)
  // Each should be alone in its group
  expect(result[0].totalColumns).toBe(1)
  expect(result[1].totalColumns).toBe(1)
  // Each should have width: 100%
  expect(result[0].width).toBe(100)
  expect(result[1].width).toBe(100)
  // Each should be at column 0 (alone)
  expect(result[0].column).toBe(0)
  expect(result[1].column).toBe(0)
})
```

- [ ] **Step 8: Run test to verify it passes**

```bash
npm run test -- tests/unit/composables/calendar/useEventLayout.spec.ts -t "should place 2 non-overlapping"
```

Expected: PASS

- [ ] **Step 9: Run all grouping tests together**

```bash
npm run test -- tests/unit/composables/calendar/useEventLayout.spec.ts -t "group"
```

Expected: PASS (3 grouping tests + 2 setup tests = 5 passing)

- [ ] **Step 10: Commit grouping logic**

```bash
git add tests/unit/composables/calendar/useEventLayout.spec.ts app/composables/calendar/useEventLayout.ts
git commit -m "feat(calendar): implement Greedy Sweep grouping algorithm with 3 grouping tests"
```

---

### Task 3: Implement Column Layout Calculation (Edge Cases)

**Files:**
- Modify: `app/composables/calendar/useEventLayout.ts` (no changes, already complete)
- Modify: `tests/unit/composables/calendar/useEventLayout.spec.ts`

**Interfaces:**
- Consumes: Output from Task 2 (grouping logic already working)
- Produces: Same as Task 2; layout calculations already in place; edge case tests verify correctness

**Steps:**

- [ ] **Step 1: Write failing test for touching events (contact boundary)**

Add to `useEventLayout.spec.ts`:

```typescript
it('should treat touching events (end1 === start2) as separate groups', () => {
  const events: CalendarEvent[] = [
    {
      id: 'event-1',
      title: 'First',
      start: '2026-08-07T14:00:00Z',
      end: '2026-08-07T15:00:00Z',
      color: 'blue',
    },
    {
      id: 'event-2',
      title: 'Second',
      start: '2026-08-07T15:00:00Z',
      end: '2026-08-07T16:00:00Z',
      color: 'green',
    },
  ]

  const result = useEventLayout(events)

  expect(result).toHaveLength(2)
  // Each should have totalColumns: 1 (separate groups)
  expect(result[0].totalColumns).toBe(1)
  expect(result[1].totalColumns).toBe(1)
  // Each at 100% width
  expect(result[0].width).toBe(100)
  expect(result[1].width).toBe(100)
})
```

- [ ] **Step 2: Run test to verify it passes**

```bash
npm run test -- tests/unit/composables/calendar/useEventLayout.spec.ts -t "touching events"
```

Expected: PASS (algorithm uses `<`, not `<=`, so touching is separate)

- [ ] **Step 3: Write failing test for 4+ events in one group**

Add to `useEventLayout.spec.ts`:

```typescript
it('should split 4 overlapping events: width 25% each', () => {
  const events: CalendarEvent[] = [
    {
      id: 'e1',
      title: 'Event 1',
      start: '2026-08-07T14:00:00Z',
      end: '2026-08-07T16:00:00Z',
      color: 'blue',
    },
    {
      id: 'e2',
      title: 'Event 2',
      start: '2026-08-07T14:15:00Z',
      end: '2026-08-07T16:15:00Z',
      color: 'green',
    },
    {
      id: 'e3',
      title: 'Event 3',
      start: '2026-08-07T14:30:00Z',
      end: '2026-08-07T16:30:00Z',
      color: 'red',
    },
    {
      id: 'e4',
      title: 'Event 4',
      start: '2026-08-07T14:45:00Z',
      end: '2026-08-07T16:45:00Z',
      color: 'amber',
    },
  ]

  const result = useEventLayout(events)

  expect(result).toHaveLength(4)
  result.forEach(event => {
    expect(event.totalColumns).toBe(4)
    expect(event.width).toBe(25) // 100 / 4
  })
  // Columns should be 0, 1, 2, 3
  const columns = result.map(e => e.column)
  expect(columns).toEqual([0, 1, 2, 3])
  // Left percentages should be 0, 25, 50, 75
  const lefts = result.map(e => e.left)
  expect(lefts).toEqual([0, 25, 50, 75])
})
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm run test -- tests/unit/composables/calendar/useEventLayout.spec.ts -t "split 4 overlapping"
```

Expected: PASS

- [ ] **Step 5: Write failing test for empty array**

Add to `useEventLayout.spec.ts`:

```typescript
it('should return empty array for empty input', () => {
  const result = useEventLayout([])
  expect(result).toEqual([])
})
```

- [ ] **Step 6: Run test to verify it passes**

```bash
npm run test -- tests/unit/composables/calendar/useEventLayout.spec.ts -t "empty array"
```

Expected: PASS (handled in first line of function)

- [ ] **Step 7: Write failing test for single event**

Add to `useEventLayout.spec.ts`:

```typescript
it('should handle single event: column 0, totalColumns 1, width 100', () => {
  const events: CalendarEvent[] = [
    {
      id: 'event-1',
      title: 'Solo event',
      start: '2026-08-07T14:00:00Z',
      end: '2026-08-07T15:00:00Z',
      color: 'blue',
    },
  ]

  const result = useEventLayout(events)

  expect(result).toHaveLength(1)
  expect(result[0].column).toBe(0)
  expect(result[0].totalColumns).toBe(1)
  expect(result[0].width).toBe(100)
  expect(result[0].left).toBe(0)
})
```

- [ ] **Step 8: Run test to verify it passes**

```bash
npm run test -- tests/unit/composables/calendar/useEventLayout.spec.ts -t "single event"
```

Expected: PASS

- [ ] **Step 9: Write failing test for events ending at same time**

Add to `useEventLayout.spec.ts`:

```typescript
it('should group events ending at exact same time into same group', () => {
  const events: CalendarEvent[] = [
    {
      id: 'e1',
      title: 'Event 1',
      start: '2026-08-07T14:00:00Z',
      end: '2026-08-07T15:30:00Z',
      color: 'blue',
    },
    {
      id: 'e2',
      title: 'Event 2',
      start: '2026-08-07T14:15:00Z',
      end: '2026-08-07T15:30:00Z',
      color: 'green',
    },
  ]

  const result = useEventLayout(events)

  expect(result).toHaveLength(2)
  expect(result[0].totalColumns).toBe(2)
  expect(result[1].totalColumns).toBe(2)
  // Both at 50% width
  expect(result[0].width).toBe(50)
  expect(result[1].width).toBe(50)
})
```

- [ ] **Step 10: Run test to verify it passes**

```bash
npm run test -- tests/unit/composables/calendar/useEventLayout.spec.ts -t "ending at same time"
```

Expected: PASS

- [ ] **Step 11: Run all tests (grouping + edge cases)**

```bash
npm run test -- tests/unit/composables/calendar/useEventLayout.spec.ts
```

Expected: All 10 tests passing (setup tests + 3 grouping + 5 edge cases)

- [ ] **Step 12: Commit edge case tests**

```bash
git add tests/unit/composables/calendar/useEventLayout.spec.ts
git commit -m "test(calendar): add 5 edge case tests for useEventLayout (contact, 4+ events, empty, single, same end time)"
```

---

### Task 4: Add Mock Data Integration Tests

**Files:**
- Modify: `tests/unit/composables/calendar/useEventLayout.spec.ts`

**Interfaces:**
- Consumes: Mock events from `useCalendarEvents` composable
- Produces: Verified layout for Events 3 & 4 overlap and non-overlapping events

**Steps:**

- [ ] **Step 1: Write failing test for mock data — overlapping events 3 & 4**

Add to `useEventLayout.spec.ts`:

```typescript
import { useCalendarEvents } from '~/composables/calendar/useCalendarEvents'

describe('useEventLayout — integration with mock data', () => {
  it('should handle mock events 3 & 4 overlap (14:30–15:30 and 15:00–16:00 UTC)', () => {
    const { events } = useCalendarEvents()
    const result = useEventLayout(events.value)

    // Find events 3 and 4 in result
    const event3 = result.find(e => e.id === 'event-3')
    const event4 = result.find(e => e.id === 'event-4')

    expect(event3).toBeDefined()
    expect(event4).toBeDefined()

    // Both should be in a 2-column group
    expect(event3!.totalColumns).toBe(2)
    expect(event4!.totalColumns).toBe(2)

    // They should be at columns 0 and 1
    expect([event3!.column, event4!.column].sort()).toEqual([0, 1])

    // Each should be 50% wide
    expect(event3!.width).toBe(50)
    expect(event4!.width).toBe(50)

    // Left positions should be 0% and 50%
    const lefts = [event3!.left, event4!.left].sort()
    expect(lefts).toEqual([0, 50])
  })
})
```

- [ ] **Step 2: Run test to verify it passes**

```bash
npm run test -- tests/unit/composables/calendar/useEventLayout.spec.ts -t "mock events 3 & 4"
```

Expected: PASS

- [ ] **Step 3: Write failing test for non-overlapping mock events**

Add to `useEventLayout.spec.ts`:

```typescript
it('should handle mock events 1, 2, 5 as non-overlapping (100% width each)', () => {
  const { events } = useCalendarEvents()
  const result = useEventLayout(events.value)

  // Find non-overlapping events
  const event1 = result.find(e => e.id === 'event-1')
  const event2 = result.find(e => e.id === 'event-2')
  const event5 = result.find(e => e.id === 'event-5')

  expect(event1).toBeDefined()
  expect(event2).toBeDefined()
  expect(event5).toBeDefined()

  // Each should be alone in its group
  expect(event1!.totalColumns).toBe(1)
  expect(event2!.totalColumns).toBe(1)
  expect(event5!.totalColumns).toBe(1)

  // Each should be 100% wide
  expect(event1!.width).toBe(100)
  expect(event2!.width).toBe(100)
  expect(event5!.width).toBe(100)

  // Each should be at column 0 (alone)
  expect(event1!.column).toBe(0)
  expect(event2!.column).toBe(0)
  expect(event5!.column).toBe(0)
})
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm run test -- tests/unit/composables/calendar/useEventLayout.spec.ts -t "mock events 1, 2, 5"
```

Expected: PASS

- [ ] **Step 5: Run all tests (all 10 + 2 integration)**

```bash
npm run test -- tests/unit/composables/calendar/useEventLayout.spec.ts
```

Expected: All 12 tests passing

- [ ] **Step 6: Commit integration tests**

```bash
git add tests/unit/composables/calendar/useEventLayout.spec.ts
git commit -m "test(calendar): add 2 integration tests for mock data (events 3 & 4 overlap, events 1/2/5 non-overlapping)"
```

---

### Task 5: Integrate useEventLayout into CalendarTimeGrid

**Files:**
- Modify: `app/components/calendar/CalendarTimeGrid.vue`
- Modify: `tests/unit/composables/calendar/useEventLayout.spec.ts` (verify Phase 2 regression tests)

**Interfaces:**
- Consumes: `useCalendarEvents()` → `events.value`, `useEventLayout(events)` → `positionedEvents`
- Produces: Updated `CalendarTimeGrid` template rendering `positionedEvents` instead of raw events

**Steps:**

- [ ] **Step 1: Review current CalendarTimeGrid implementation**

Read `app/components/calendar/CalendarTimeGrid.vue` to find where events are mapped/rendered:

```bash
grep -n "useCalendarEvents\|CalendarEventCard" app/components/calendar/CalendarTimeGrid.vue
```

Expected output shows event iteration/mapping section.

- [ ] **Step 2: Update CalendarTimeGrid to call useEventLayout**

Modify `app/components/calendar/CalendarTimeGrid.vue`. Find the section where `useCalendarEvents` is called and events are processed, and add `useEventLayout`:

```typescript
// In <script setup>:
const { events } = useCalendarEvents()

// ADD THIS LINE:
const positionedEvents = computed(() => useEventLayout(events.value))
```

Or, if using separate const (not computed):

```typescript
const { events } = useCalendarEvents()
const positionedEvents = computed(() => {
  return useEventLayout(events.value)
})
```

- [ ] **Step 3: Update template to render positionedEvents**

Find the loop that renders `CalendarEventCard` (likely `v-for="event in events"`) and change to:

```vue
<!-- BEFORE: -->
<!-- v-for="event in events" -->

<!-- AFTER: -->
v-for="event in positionedEvents"
```

Ensure the card still receives all props (no other changes to props):

```vue
<CalendarEventCard
  :key="event.id"
  :event="event"
  :grid-row-start="getGridRowStart(event, columns, slotDuration)"
  :grid-row-span="getGridRowSpan(event, slotDuration)"
/>
```

- [ ] **Step 4: Add import for useEventLayout (if not auto-imported)**

At top of `<script setup>`:

```typescript
import { useEventLayout } from '~/composables/calendar/useEventLayout'
```

- [ ] **Step 5: Run Phase 2 tests to check for regressions**

```bash
npm run test -- tests/unit/components/calendar/CalendarTimeGrid.spec.ts
```

Expected: All Phase 2 tests still passing (should be ~30-40 tests)

- [ ] **Step 6: Run all calendar tests to verify no breakage**

```bash
npm run test -- tests/unit/composables/calendar/ tests/unit/components/calendar/
```

Expected: All tests passing (Phase 2 + Phase 3 = ~240+ tests)

- [ ] **Step 7: Type check calendar scope**

```bash
npx tsc --noEmit --project tsconfig.json | grep -i calendar
```

Expected: Zero TypeScript errors in calendar scope (may have unrelated errors elsewhere)

- [ ] **Step 8: Commit integration**

```bash
git add app/components/calendar/CalendarTimeGrid.vue
git commit -m "feat(calendar): integrate useEventLayout into CalendarTimeGrid for event positioning"
```

---

## Success Criteria

After all tasks complete:

- [ ] `useEventLayout.ts` implemented (Greedy Sweep, O(n log n))
- [ ] All 12 unit + integration tests passing (10 specified + 2 mock data)
- [ ] Phase 2 tests passing (no regressions)
- [ ] `CalendarTimeGrid` wired to call `useEventLayout`
- [ ] TypeScript strict: zero errors in calendar scope
- [ ] Git history: 5 clean commits (scaffold, grouping, edge cases, integration tests, integration)
- [ ] Mock data events 3 & 4 render at 50% width each
- [ ] Events 1, 2, 5 render at 100% width (unchanged)
- [ ] Low coupling verified: `useEventLayout` has no pixel/Grid dependencies
