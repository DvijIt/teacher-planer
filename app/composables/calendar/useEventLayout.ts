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