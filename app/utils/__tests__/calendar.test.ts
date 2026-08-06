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
      // Thursday, Aug 6, 2026
      const date = new Date('2026-08-06T12:00:00')
      const weekStart = getWeekStart(date)
      expect(weekStart.getDay()).toBe(1) // Monday
      expect(getDateString(weekStart)).toBe('2026-08-03')
    })

    it('should handle Sunday (end of week)', () => {
      // Sunday, Aug 9, 2026
      const date = new Date('2026-08-09T12:00:00')
      const weekStart = getWeekStart(date)
      expect(getDateString(weekStart)).toBe('2026-08-03') // Monday of same week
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
      // 14:21 → 14:15 (21 is nearer to 15 than to 30)
      const date = new Date('2026-08-06T14:21:00')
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
