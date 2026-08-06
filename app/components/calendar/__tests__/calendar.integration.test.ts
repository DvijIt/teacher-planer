import { describe, it, expect } from 'vitest'
import { useCalendarGrid } from '~/composables/calendar/useCalendarGrid'
import type { CalendarGridConfig } from '~/types/calendar'

describe('Calendar Grid Integration', () => {
  const config: CalendarGridConfig = {
    weekStartDate: new Date('2026-08-03T00:00:00'), // Monday
    workHoursStart: 8,
    workHoursEnd: 18,
    slotDurationMinutes: 30,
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
      new Date('2026-08-03'), // Monday
      new Date('2026-08-04'), // Tuesday
      new Date('2026-08-09'), // Sunday
    ]

    for (const date of dates) {
      const { columns, weekStart } = useCalendarGrid({ ...config, weekStartDate: date })
      expect(columns.value[0]).toBeDefined()
      expect(columns.value[0]!.dayOfWeek).toBe(1) // All should start with Monday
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
