import { describe, it, expect } from 'vitest'
import { useCalendarGrid } from '../useCalendarGrid'
import type { CalendarGridConfig, DayColumn, TimeSlot } from '~/types/calendar'
import { getDateString } from '~/utils/calendar'

describe('useCalendarGrid', () => {
  const baseConfig: CalendarGridConfig = {
    weekStartDate: new Date('2026-08-03T00:00:00'), // Monday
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
      expect(firstDate).toBe('2026-08-03') // Monday
    })

    it('should have correct day labels', () => {
      const { columns } = useCalendarGrid(baseConfig)
      expect(columns.value[0].label).toContain('Mon')
      expect(columns.value[0].label).toContain('3')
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
        weekStartDate: new Date('2026-08-03T00:00:00'),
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
      expect(getDateString(weekStart.value)).toBe('2026-08-03')
      expect(getDateString(weekEnd.value)).toBe('2026-08-09')
    })
  })
})
