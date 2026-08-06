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

  it('should return empty array for empty input', () => {
    const result = useEventLayout([])
    expect(result).toEqual([])
  })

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
})
