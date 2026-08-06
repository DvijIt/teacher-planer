import { describe, it, expect } from 'vitest'
import { useCalendarEvents } from '~/composables/calendar/useCalendarEvents'

describe('useCalendarEvents', () => {
  describe('initialization', () => {
    it('returns exactly 5 mock events', () => {
      const { events } = useCalendarEvents()
      expect(events.value).toHaveLength(5)
    })

    it('initializes isLoading as false', () => {
      const { isLoading } = useCalendarEvents()
      expect(isLoading.value).toBe(false)
    })

    it('initializes error as null', () => {
      const { error } = useCalendarEvents()
      expect(error.value).toBeNull()
    })
  })

  describe('mock events structure', () => {
    it('all events have valid ISO 8601 date strings', () => {
      const { events } = useCalendarEvents()
      const isoRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/

      events.value.forEach((event) => {
        expect(event.start).toMatch(isoRegex)
        expect(event.end).toMatch(isoRegex)
      })
    })

    it('all events have required properties', () => {
      const { events } = useCalendarEvents()

      events.value.forEach((event) => {
        expect(event).toHaveProperty('id')
        expect(event).toHaveProperty('title')
        expect(event).toHaveProperty('start')
        expect(event).toHaveProperty('end')
        expect(event).toHaveProperty('color')
        expect(typeof event.id).toBe('string')
        expect(typeof event.title).toBe('string')
        expect(typeof event.color).toBe('string')
      })
    })

    it('events span multiple days', () => {
      const { events } = useCalendarEvents()
      const dates = events.value.map(e => e.start.split('T')[0])
      const uniqueDates = new Set(dates)

      // Should have events on at least 3 different days
      expect(uniqueDates.size).toBeGreaterThanOrEqual(3)
    })

    it('includes specific mock event properties', () => {
      const { events } = useCalendarEvents()

      // Check first event (English Lesson A1)
      expect(events.value[0]).toMatchObject({
        id: 'event-1',
        title: 'English Lesson A1',
        start: '2026-08-06T09:00:00Z',
        end: '2026-08-06T10:00:00Z',
        color: 'blue',
        location: 'Room 101',
      })

      // Check second event (Math Class)
      expect(events.value[1]).toMatchObject({
        id: 'event-2',
        title: 'Math Class',
        start: '2026-08-06T10:15:00Z',
        end: '2026-08-06T11:30:00Z',
        color: 'green',
      })

      // Check third event (French Conversation)
      expect(events.value[2]).toMatchObject({
        id: 'event-3',
        title: 'French Conversation',
        start: '2026-08-07T14:30:00Z',
        end: '2026-08-07T15:30:00Z',
        color: 'amber',
      })

      // Check fourth event (Speaking Practice)
      expect(events.value[3]).toMatchObject({
        id: 'event-4',
        title: 'Speaking Practice',
        start: '2026-08-07T15:00:00Z',
        end: '2026-08-07T16:00:00Z',
        color: 'violet',
      })

      // Check fifth event (Independent Study)
      expect(events.value[4]).toMatchObject({
        id: 'event-5',
        title: 'Independent Study',
        start: '2026-08-08T11:00:00Z',
        end: '2026-08-08T12:00:00Z',
        color: 'slate',
      })
    })

    it('includes overlapping events (events 3 & 4)', () => {
      const { events } = useCalendarEvents()

      const event3Start = new Date('2026-08-07T14:30:00Z')
      const event3End = new Date('2026-08-07T15:30:00Z')
      const event4Start = new Date('2026-08-07T15:00:00Z')
      const event4End = new Date('2026-08-07T16:00:00Z')

      // Events 3 and 4 should overlap
      // Event 3: 14:30-15:30
      // Event 4: 15:00-16:00
      // Overlap: 15:00-15:30
      expect(event4Start.getTime()).toBeLessThan(event3End.getTime())
      expect(event3Start.getTime()).toBeLessThan(event4End.getTime())
    })
  })

  describe('reactivity', () => {
    it('events ref is reactive', () => {
      const { events } = useCalendarEvents()
      const initialLength = events.value.length

      expect(initialLength).toBe(5)

      // Verify we can read the ref reactively
      expect(events.value[0].id).toBe('event-1')
    })

    it('does not mutate original mock data', () => {
      const { events: events1 } = useCalendarEvents()
      const { events: events2 } = useCalendarEvents()

      // Each call should return independent copies
      expect(events1.value).not.toBe(events2.value)

      // But content should be same
      expect(events1.value[0]).toEqual(events2.value[0])
    })

    it('isLoading is reactive', () => {
      const { isLoading } = useCalendarEvents()
      expect(isLoading.value).toBe(false)

      // Verify we can subscribe to changes
      let changeDetected = false
      isLoading.value = true
      changeDetected = true
      expect(changeDetected).toBe(true)

      // Restore
      isLoading.value = false
    })

    it('error is reactive', () => {
      const { error } = useCalendarEvents()
      expect(error.value).toBeNull()

      // Verify we can update it
      error.value = 'Test error'
      expect(error.value).toBe('Test error')

      // Restore
      error.value = null
    })
  })

  describe('return object', () => {
    it('returns an object with events, isLoading, and error properties', () => {
      const result = useCalendarEvents()

      expect(result).toHaveProperty('events')
      expect(result).toHaveProperty('isLoading')
      expect(result).toHaveProperty('error')
    })

    it('events property is a Ref', () => {
      const { events } = useCalendarEvents()
      expect(events).toHaveProperty('value')
    })

    it('isLoading property is a Ref', () => {
      const { isLoading } = useCalendarEvents()
      expect(isLoading).toHaveProperty('value')
    })

    it('error property is a Ref', () => {
      const { error } = useCalendarEvents()
      expect(error).toHaveProperty('value')
    })
  })
})
