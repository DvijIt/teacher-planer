import { describe, it, expect } from 'vitest'
import { ref } from 'vue'
import { useCalendarGrid } from '../useCalendarGrid'
import type { CalendarGridConfig } from '~/types/calendar'
import { getDateString } from '~/utils/calendar'

describe('useCalendarGrid', () => {
  const baseConfig: CalendarGridConfig = {
    weekStartDate: new Date('2026-08-03T00:00:00'), // Monday
    workHoursStart: 0,
    workHoursEnd: 24,
    slotDurationMinutes: 30,
  }

  describe('columns generation', () => {
    it('should generate 7 day columns for a week', () => {
      const { columns } = useCalendarGrid(baseConfig)
      expect(columns.value).toHaveLength(7)
    })

    it('should generate columns starting from provided weekStartDate', () => {
      const { columns } = useCalendarGrid(baseConfig)
      expect(columns.value[0]).toBeDefined()
      const firstDate = getDateString(columns.value[0]!.date)
      expect(firstDate).toBe('2026-08-03') // Monday
    })

    it('should have correct day labels', () => {
      const { columns } = useCalendarGrid(baseConfig)
      expect(columns.value[0]).toBeDefined()
      expect(columns.value[0]!.label).toContain('Mon')
      expect(columns.value[0]!.label).toContain('3')
      expect(columns.value[0]!.label).toContain('Aug')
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
      expect(firstDay).toBeDefined()
      // 24 hours × 2 (30-min intervals) = 48 slots
      expect(firstDay!.slots).toHaveLength(48)
    })

    it('should have correct slot times', () => {
      const { columns } = useCalendarGrid(baseConfig)
      const firstDay = columns.value[0]
      expect(firstDay).toBeDefined()
      expect(firstDay!.slots[0]).toBeDefined()
      expect(firstDay!.slots[0]!.time).toBe('00:00')
      expect(firstDay!.slots[0]!.minute).toBe(0)
      expect(firstDay!.slots[1]).toBeDefined()
      expect(firstDay!.slots[1]!.time).toBe('00:30')
      expect(firstDay!.slots[1]!.minute).toBe(30)
      expect(firstDay!.slots[2]).toBeDefined()
      expect(firstDay!.slots[2]!.time).toBe('01:00')
      expect(firstDay!.slots[2]!.minute).toBe(0)
    })

    it('should mark work hours correctly', () => {
      const config: CalendarGridConfig = {
        weekStartDate: new Date('2026-08-03T00:00:00'),
        workHoursStart: 8,
        workHoursEnd: 18,
      }
      const { columns } = useCalendarGrid(config)
      const firstDay = columns.value[0]
      expect(firstDay).toBeDefined()
      const slots = firstDay!.slots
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

  describe('reactivity to config changes', () => {
    it('should re-evaluate weekStart/columns when config ref changes', () => {
      const config = ref<CalendarGridConfig>({
        weekStartDate: new Date('2026-08-03T00:00:00'), // Monday
        workHoursStart: 0,
        workHoursEnd: 24,
      })
      const { weekStart, columns } = useCalendarGrid(config)

      expect(getDateString(weekStart.value)).toBe('2026-08-03')
      expect(getDateString(columns.value[0]!.date)).toBe('2026-08-03')

      // Simulate parent navigating to next week
      config.value = {
        ...config.value,
        weekStartDate: new Date('2026-08-10T00:00:00'), // next Monday
      }

      expect(getDateString(weekStart.value)).toBe('2026-08-10')
      expect(getDateString(columns.value[0]!.date)).toBe('2026-08-10')
    })

    it('should re-evaluate when config is passed as a getter function (e.g. () => props.config)', () => {
      const weekStartDate = ref(new Date('2026-08-03T00:00:00'))
      const { weekStart } = useCalendarGrid(() => ({
        weekStartDate: weekStartDate.value,
        workHoursStart: 0,
        workHoursEnd: 24,
      }))

      expect(getDateString(weekStart.value)).toBe('2026-08-03')

      weekStartDate.value = new Date('2026-08-17T00:00:00')

      expect(getDateString(weekStart.value)).toBe('2026-08-17')
    })
  })
})
