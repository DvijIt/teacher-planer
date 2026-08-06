import { describe, it, expect, beforeEach, afterAll } from 'vitest'
import {
  getGridRowStart,
  getGridRowSpan,
  getEventDayColumn,
  formatEventTime,
} from '~/utils/calendar'
import type { CalendarEvent, DayColumn, TimeSlot } from '~/types/calendar'

describe('Grid Positioning Utilities', () => {
  let columns: DayColumn[]
  let event: CalendarEvent

  beforeEach(() => {
    // Create 7 DayColumns for a week, starting 2026-08-03 (Monday)
    columns = []
    for (let i = 0; i < 7; i++) {
      const date = new Date('2026-08-03')
      date.setDate(date.getDate() + i)

      const slots: TimeSlot[] = []
      for (let hour = 0; hour < 24; hour++) {
        for (let minute = 0; minute < 60; minute += 30) {
          slots.push({
            hour,
            minute,
            time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
            dateString: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
            isWorkHour: hour >= 9 && hour < 18,
          })
        }
      }

      columns.push({
        date,
        label: `Day ${i}`,
        dayOfWeek: i,
        isToday: false,
        slots,
      })
    }

    // Default event: 09:00–10:00 on 2026-08-06 (Thursday)
    event = {
      id: '1',
      title: 'Test Event',
      start: '2026-08-06T09:00:00Z',
      end: '2026-08-06T10:00:00Z',
    }
  })

  describe('getGridRowStart', () => {
    it('should return correct row for event at 09:00 with 15-min slots', () => {
      // 09:00 = 540 minutes from midnight = 36 slots (15-min) = row 37 (1-indexed)
      const row = getGridRowStart(event, columns, 15)
      expect(row).toBe(37)
    })

    it('should return correct row for event at midnight with 15-min slots', () => {
      event.start = '2026-08-06T00:00:00Z'
      event.end = '2026-08-06T01:00:00Z'
      // 00:00 = 0 minutes from midnight = 0 slots = row 1 (1-indexed)
      const row = getGridRowStart(event, columns, 15)
      expect(row).toBe(1)
    })

    it('should return correct row for event at 09:15 with 15-min slots', () => {
      event.start = '2026-08-06T09:15:00Z'
      event.end = '2026-08-06T10:00:00Z'
      // 09:15 = 555 minutes from midnight = 37 slots (15-min) = row 38 (1-indexed)
      const row = getGridRowStart(event, columns, 15)
      expect(row).toBe(38)
    })

    it('should return correct row for event with 30-min slots', () => {
      event.start = '2026-08-06T09:00:00Z'
      event.end = '2026-08-06T09:30:00Z'
      // 09:00 = 540 minutes from midnight = 18 slots (30-min) = row 19 (1-indexed)
      const row = getGridRowStart(event, columns, 30)
      expect(row).toBe(19)
    })

    it('should return correct row for event with 60-min slots', () => {
      event.start = '2026-08-06T09:00:00Z'
      event.end = '2026-08-06T10:00:00Z'
      // 09:00 = 540 minutes from midnight = 9 slots (60-min) = row 10 (1-indexed)
      const row = getGridRowStart(event, columns, 60)
      expect(row).toBe(10)
    })

    it('should return 1 if event date not found in columns', () => {
      // Event on 2026-07-01, which is not in the columns
      event.start = '2026-07-01T09:00:00Z'
      event.end = '2026-07-01T10:00:00Z'
      const row = getGridRowStart(event, columns, 15)
      expect(row).toBe(1)
    })

    it('should return correct row for event at 14:30 with 15-min slots', () => {
      event.start = '2026-08-06T14:30:00Z'
      event.end = '2026-08-06T15:30:00Z'
      // 14:30 = 870 minutes from midnight = 58 slots (15-min) = row 59 (1-indexed)
      const row = getGridRowStart(event, columns, 15)
      expect(row).toBe(59)
    })

    it('should handle midnight boundary', () => {
      event.start = '2026-08-06T23:45:00Z'
      event.end = '2026-08-07T00:30:00Z'
      // 23:45 = 1425 minutes from midnight = 95 slots (15-min) = row 96 (1-indexed)
      const row = getGridRowStart(event, columns, 15)
      expect(row).toBe(96)
    })

    it('should work with events from different days in the week', () => {
      // Friday, 2026-08-07 at 10:30
      event.start = '2026-08-07T10:30:00Z'
      event.end = '2026-08-07T11:30:00Z'
      // 10:30 = 630 minutes from midnight = 42 slots (15-min) = row 43 (1-indexed)
      const row = getGridRowStart(event, columns, 15)
      expect(row).toBe(43)
    })
  })

  describe('getEventDayColumn', () => {
    it('returns the 0-based index of the matching day column', () => {
      // columns[] starts Monday 2026-08-03; the event is on Thursday 08-06.
      expect(getEventDayColumn(event, columns)).toBe(3)
    })

    it('returns -1 for an event outside the displayed week', () => {
      event.start = '2026-07-01T09:00:00Z'
      event.end = '2026-07-01T10:00:00Z'
      expect(getEventDayColumn(event, columns)).toBe(-1)
    })

    it('returns -1 for an unparseable date', () => {
      event.start = 'not-a-date'
      expect(getEventDayColumn(event, columns)).toBe(-1)
    })
  })

  describe('getGridRowSpan', () => {
    it('should return 4 for 1-hour event with 15-min slots', () => {
      event.start = '2026-08-06T09:00:00Z'
      event.end = '2026-08-06T10:00:00Z'
      // 60 minutes / 15-min slots = 4 slots
      const span = getGridRowSpan(event, 15)
      expect(span).toBe(4)
    })

    it('should return 1 for 15-min event with 15-min slots', () => {
      event.start = '2026-08-06T09:00:00Z'
      event.end = '2026-08-06T09:15:00Z'
      // 15 minutes / 15-min slots = 1 slot
      const span = getGridRowSpan(event, 15)
      expect(span).toBe(1)
    })

    it('should return 2 for 30-min event with 15-min slots', () => {
      event.start = '2026-08-06T09:00:00Z'
      event.end = '2026-08-06T09:30:00Z'
      // 30 minutes / 15-min slots = 2 slots
      const span = getGridRowSpan(event, 15)
      expect(span).toBe(2)
    })

    it('should return 1 for 30-min event with 30-min slots', () => {
      event.start = '2026-08-06T09:00:00Z'
      event.end = '2026-08-06T09:30:00Z'
      // 30 minutes / 30-min slots = 1 slot
      const span = getGridRowSpan(event, 30)
      expect(span).toBe(1)
    })

    it('should return 2 for 60-min event with 30-min slots', () => {
      event.start = '2026-08-06T09:00:00Z'
      event.end = '2026-08-06T10:00:00Z'
      // 60 minutes / 30-min slots = 2 slots
      const span = getGridRowSpan(event, 30)
      expect(span).toBe(2)
    })

    it('should return 1 for 60-min event with 60-min slots', () => {
      event.start = '2026-08-06T09:00:00Z'
      event.end = '2026-08-06T10:00:00Z'
      // 60 minutes / 60-min slots = 1 slot
      const span = getGridRowSpan(event, 60)
      expect(span).toBe(1)
    })

    it('should return 8 for 2-hour event with 15-min slots', () => {
      event.start = '2026-08-06T09:00:00Z'
      event.end = '2026-08-06T11:00:00Z'
      // 120 minutes / 15-min slots = 8 slots
      const span = getGridRowSpan(event, 15)
      expect(span).toBe(8)
    })

    it('should handle multi-day events correctly (uses only duration)', () => {
      event.start = '2026-08-06T14:00:00Z'
      event.end = '2026-08-07T16:00:00Z'
      // 26 hours = 1560 minutes / 15-min slots = 104 slots
      const span = getGridRowSpan(event, 15)
      expect(span).toBe(104)
    })

    it('should round up partial slots', () => {
      event.start = '2026-08-06T09:00:00Z'
      event.end = '2026-08-06T09:22:30Z'
      // 22.5 minutes / 15-min slots = 1.5, rounds up to 2
      const span = getGridRowSpan(event, 15)
      expect(span).toBe(2)
    })

    it('should handle 45-min event with 15-min slots', () => {
      event.start = '2026-08-06T09:00:00Z'
      event.end = '2026-08-06T09:45:00Z'
      // 45 minutes / 15-min slots = 3 slots
      const span = getGridRowSpan(event, 15)
      expect(span).toBe(3)
    })

    it('should return 0 for zero-duration event', () => {
      event.start = '2026-08-06T09:00:00Z'
      event.end = '2026-08-06T09:00:00Z'
      // 0 minutes / 15-min slots = 0
      const span = getGridRowSpan(event, 15)
      expect(span).toBe(0)
    })
  })
})

/**
 * The suite pins TZ=UTC (vitest.config.ts), which hides any UTC-vs-local
 * inconsistency: getUTCHours() and getHours() agree there. These tests flip the
 * process timezone so the day-matching (local, via getDateString), the row math
 * and the card label are forced to agree in an offset timezone too.
 */
describe('Grid positioning in a non-UTC timezone (Europe/Kyiv, UTC+3)', () => {
  const originalTZ = process.env.TZ

  const buildColumns = (): DayColumn[] => {
    const cols: DayColumn[] = []
    for (let i = 0; i < 7; i++) {
      // Local midnight, so the column's calendar date is unambiguous.
      const date = new Date(2026, 7, 3 + i, 0, 0, 0)
      cols.push({
        date,
        label: `Day ${i}`,
        dayOfWeek: i,
        isToday: false,
        slots: [],
      })
    }
    return cols
  }

  beforeEach(() => {
    process.env.TZ = 'Europe/Kyiv'
  })

  afterAll(() => {
    process.env.TZ = originalTZ
  })

  it('places a 09:00Z event in the 12:00 local row, matching its label', () => {
    const columns = buildColumns()
    const event: CalendarEvent = {
      id: '1',
      title: 'Kyiv Event',
      start: '2026-08-06T09:00:00Z', // 12:00 in Kyiv
      end: '2026-08-06T10:00:00Z', // 13:00 in Kyiv
    }

    // The label the user reads and the row the card occupies must agree.
    expect(formatEventTime(event.start, event.end)).toBe('12:00–13:00')
    // 12:00 = 720 min from midnight = 48 slots (15-min) = row 49 (1-indexed).
    expect(getGridRowStart(event, columns, 15)).toBe(49)
  })

  it('assigns the local calendar day when UTC and local dates differ', () => {
    const columns = buildColumns()
    const event: CalendarEvent = {
      id: '2',
      title: 'Late Event',
      start: '2026-08-06T22:00:00Z', // 2026-08-07 01:00 in Kyiv
      end: '2026-08-06T23:00:00Z',
    }

    // Friday 2026-08-07 is index 4 in a week starting Monday 2026-08-03.
    expect(getEventDayColumn(event, columns)).toBe(4)
    // 01:00 local = 60 min = 4 slots (15-min) = row 5.
    expect(getGridRowStart(event, columns, 15)).toBe(5)
    expect(formatEventTime(event.start, event.end)).toBe('01:00–02:00')
  })

  it('keeps row span timezone-independent (duration only)', () => {
    const event: CalendarEvent = {
      id: '3',
      title: 'Span',
      start: '2026-08-06T09:00:00Z',
      end: '2026-08-06T10:30:00Z',
    }
    expect(getGridRowSpan(event, 15)).toBe(6)
  })
})
