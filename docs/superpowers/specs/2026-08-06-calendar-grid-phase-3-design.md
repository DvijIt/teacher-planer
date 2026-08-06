# Calendar Grid Component — Phase 3: Overlap Layout

**Date:** 2026-08-06  
**Author:** Claude Code  
**Status:** Design Approved  
**Scope:** Overlap column-packing algorithm for concurrent events

---

## 1. Overview

Phase 3 builds on Phase 2's event rendering by implementing a **column-packing algorithm** to handle overlapping events. Events that occur at the same time will split the day column width equally and be positioned side-by-side.

**Strategy:** Chain-Aware Grouping with Greedy Sweep algorithm

**Key properties:**
- ✅ O(n log n) time complexity (sort + sweep)
- ✅ Low coupling (no pixel/CSS Grid dependencies)
- ✅ High cohesion (single responsibility: group + position)
- ✅ Natural UX (Google Calendar, Apple Calendar, Outlook use this approach)
- ✅ Handles event chains (A–B overlap, B–C overlap → all in one group)

---

## 2. Architecture

### 2.1 Algorithm: Greedy Sweep

**What it does:**
1. Sort events by start time
2. Sweep through chronologically, tracking "active" (ongoing) events
3. When new event arrives: if it overlaps with active events, add to their group
4. When event ends, remove from active tracking
5. Assign column indices (0, 1, 2, ...) and calculate width percentages

**Time complexity:** O(n log n) for sorting + O(n) for sweep = **O(n log n)**

**Pseudocode:**
```
1. Sort events by start time ascending
2. activeGroup = null
3. groups = []

for each event:
  if activeGroup exists AND event.start < activeGroup.endTime:
    // Overlaps with active group
    activeGroup.events.push(event)
    activeGroup.endTime = max(activeGroup.endTime, event.end)
  else:
    // No overlap, start new group
    if activeGroup exists:
      groups.push(activeGroup)
    activeGroup = new Group([event], event.start, event.end)

if activeGroup exists:
  groups.push(activeGroup)
```

### 2.2 Layout Calculation

**For each group:**

```typescript
interface EventGroup {
  events: CalendarEvent[]
  startTime: number  // milliseconds
  endTime: number    // milliseconds
}

for (const group of groups) {
  const totalColumns = group.events.length
  
  for (let columnIndex = 0; columnIndex < group.events.length; columnIndex++) {
    const event = group.events[columnIndex]
    
    const positioned: PositionedEvent = {
      ...event,
      dayColumn: getEventDayColumn(event, columns),  // 0–6 (Mon–Sun)
      column: columnIndex,                           // 0-based index in group
      totalColumns: totalColumns,                    // total events in this group
      left: (columnIndex / totalColumns) * 100,     // % offset: 0, 50, 33.3, etc.
      width: (100 / totalColumns),                  // % width: 100, 50, 33.3, etc.
      top: 0,                                       // unused (CSS Grid handles)
      height: 0                                     // unused (CSS Grid handles)
    }
    
    result.push(positioned)
  }
}
```

**Example with mock data (events 3 & 4):**

```
Event 3: 14:30–15:30 UTC (Friday)
Event 4: 15:00–16:00 UTC (Friday)

1. Sorted: [Event 3, Event 4]
2. Sweep:
   - Event 3 → activeGroup = {[3], start: 14:30, end: 15:30}
   - Event 4 → 15:00 < 15:30 ✓ overlaps
     → activeGroup.events = [3, 4]
     → activeGroup.endTime = 16:00
3. Layout:
   - Event 3: column: 0, totalColumns: 2, left: 0%, width: 50%
   - Event 4: column: 1, totalColumns: 2, left: 50%, width: 50%
```

---

## 3. Data Flow

**Integration with Phase 2 and existing utilities:**

```
CalendarTimeGrid.vue
  ├─ useCalendarGrid(config) → columns, slotDuration
  │   (unchanged from Phase 2)
  │
  ├─ useCalendarEvents() → events: CalendarEvent[]
  │   (unchanged from Phase 2)
  │
  ├─ useEventLayout(events) → positionedEvents: PositionedEvent[]
  │   (NEW Phase 3)
  │   (input: CalendarEvent[], output: PositionedEvent with column/left/width)
  │
  ├─ for each positionedEvent:
  │   ├─ getGridRowStart(posEvent, columns, slotDuration) → gridRowStart
  │   │   (unchanged, already exists from Phase 2)
  │   ├─ getGridRowSpan(posEvent, slotDuration) → gridRowSpan
  │   │   (unchanged, already exists from Phase 2)
  │   └─ render CalendarEventCard with all props
  │       (unchanged from Phase 2)
```

**Property flow to CalendarEventCard:**
```typescript
CalendarEventCard receives:
  event: PositionedEvent {
    ...CalendarEvent
    dayColumn,        // from Phase 2 fix
    column,           // from useEventLayout (NEW)
    totalColumns,     // from useEventLayout (NEW)
    left,             // from useEventLayout (NEW, %)
    width,            // from useEventLayout (NEW, %)
    top: 0,           // unused
    height: 0         // unused
  }
  gridRowStart,       // from getGridRowStart utility
  gridRowSpan         // from getGridRowSpan utility
```

---

## 4. Composable: `useEventLayout.ts`

**Signature:**
```typescript
export function useEventLayout(events: CalendarEvent[]): PositionedEvent[]
```

**Input:** Array of `CalendarEvent` (from `useCalendarEvents`)

**Output:** Array of `PositionedEvent` with:
- `column: number` — 0-based index within group
- `totalColumns: number` — group size
- `left: number` — % offset (0, 33.3, 50, etc.)
- `width: number` — % width (100, 50, 33.3, etc.)
- `top: 0` — not used
- `height: 0` — not used

**Dependencies:**
- `CalendarEvent` type (from `types/calendar`)
- `PositionedEvent` type (from `types/calendar`)
- No external dependencies (pure algorithm)

**Testing:** Pure function → easy to unit test, no mocks needed

---

## 5. Scope & Constraints

### In scope for Phase 3:
- ✅ Normal events (with specific start/end times)
- ✅ Overlapping events (2+, any depth)
- ✅ Event chains (A–B overlap, B–C overlap → all in one group)
- ✅ Non-overlapping events (separate groups)
- ✅ All 5 mock events from Phase 2

### Out of scope (Phase 4+):
- ❌ All-day events (separate rendering needed)
- ❌ Zero-duration events (special handling)
- ❌ Multi-day events (cross-day logic)

### Integration points:
- ✅ Works with Phase 2's `CalendarTimeGrid.vue`
- ✅ Works with Phase 2's `useCalendarEvents.ts`
- ✅ Works with existing `getGridRowStart`/`getGridRowSpan` utilities
- ✅ No breaking changes to Phase 2 components

---

## 6. Files & Changes

### New Files:
- **Create:** `app/composables/calendar/useEventLayout.ts` (~80 lines)
- **Create:** `tests/unit/composables/calendar/useEventLayout.spec.ts` (~200 lines, TDD)

### Modified Files:
- **Update:** `app/components/calendar/CalendarTimeGrid.vue`
  - Add `const positionedEvents = useEventLayout(events.value)`
  - Pass `positionedEvents` instead of basic mapping
  - ~5 lines changed

### Unchanged:
- `CalendarEventCard.vue` — already accepts all props
- `useCalendarGrid.ts` — no changes
- `useCalendarEvents.ts` — no changes
- All utilities in `utils/calendar.ts` — no changes

---

## 7. Test Coverage Strategy

### Unit Tests (`useEventLayout.spec.ts`)

**Grouping logic (3 tests):**
- 2 overlapping events → 1 group, 2 columns
- 3-event chain (A–B, B–C) → 1 group, 3 columns
- 2 non-overlapping events → 2 groups, each 1 column

**Edge cases (5 tests):**
- Contact events (end1 === start2) → separate groups
- 4+ events in one group → correct width split (25%, 25%, 25%, 25%)
- Empty array → return []
- Single event → column: 0, totalColumns: 1, width: 100
- Events ending at exact same time → all in same group

**Integration with mock data (2 tests):**
- Events 3 & 4 (mock overlap) → totalColumns: 2 each
- Events 1, 2, 5 (no overlap) → totalColumns: 1 each (width: 100%)

**Total:** 10 unit tests, all deterministic, no mocks needed

### Integration Tests:
- Verify `CalendarTimeGrid` renders overlapping events side-by-side
- Verify layout doesn't break Phase 2 non-overlapping events

---

## 8. Success Criteria

- [ ] `useEventLayout.ts` implemented (Greedy Sweep algorithm)
- [ ] All 10 unit tests passing
- [ ] Phase 2 tests still passing (no regressions)
- [ ] Mock data events 3 & 4 render at 50% width each
- [ ] Events 1, 2, 5 render at 100% width (unchanged)
- [ ] TypeScript strict mode: zero errors (calendar scope)
- [ ] Algorithm complexity: O(n log n) verified
- [ ] Low coupling verified: useEventLayout has no pixel/Grid dependencies
- [ ] Integration with CalendarTimeGrid works seamlessly

---

## 9. Design Decisions

### Why Greedy Sweep over Union-Find?
- **Speed:** O(n log n) vs O(n²) for pair checking
- **Simplicity:** Natural chronological sweep, easier to understand
- **Natural:** How humans think about time

### Why `left` & `width` are percentages?
- **Flexible:** Works with any column width (responsive design)
- **Reusable:** Can work in other contexts (mobile, different viewport)
- **Clean separation:** Layout algorithm doesn't know about pixels

### Why `top` & `height` remain 0?
- **Separation of concerns:** CSS Grid (via `gridRowStart`/`gridRowSpan`) handles vertical
- **Low coupling:** Overlap algorithm doesn't depend on pixel calculations
- **Maintainability:** Easy to change vertical layout without touching overlap logic

---

## 10. Notes

- **Visual verification deferred:** No page mounts `CalendarTimeGrid` yet (see Phase 2 note). Visual testing happens when `/schedule` wires it up.
- **Overlaps fully visible now:** Phase 2 fix placed events in day columns; Phase 3 makes overlaps obvious by width-splitting.
- **Ready for Phase 4:** Drag/resize will work naturally with column assignments.
- **Timezone safe:** Algorithm works with any timezone (only compares millisecond timestamps).

---

## Transition to Phase 4

**Phase 4 (Drag & Resize) will:**
- Add `useEventDrag.ts` for drag-to-move interactions
- Add `useEventResize.ts` for drag-to-resize
- Use column assignments from Phase 3 to maintain layout during drag

**No Phase 3 work needs revision for Phase 4.**
