import { describe, it, expect } from 'vitest'
import { useCalendarGrid } from '~/composables/calendar/useCalendarGrid'

describe('useCalendarGrid', () => {
  describe('slot duration configuration', () => {
    it('supports custom slot duration', () => {
      const { columns } = useCalendarGrid({
        weekStartDate: new Date('2026-08-03'),
        slotDurationMinutes: 30,
      })
      // 24 hours × 2 slots per hour (30-min) = 48 slots per day
      expect(columns.value[0].slots).toHaveLength(48)
    })

    it('defaults to 15-minute slots', () => {
      const { columns } = useCalendarGrid({
        weekStartDate: new Date('2026-08-03'),
      })
      // 24 hours × 4 slots per hour (15-min) = 96 slots per day
      expect(columns.value[0].slots).toHaveLength(96)
    })

    it('exposes slotDuration in return value', () => {
      const { slotDuration } = useCalendarGrid({
        weekStartDate: new Date('2026-08-03'),
        slotDurationMinutes: 30,
      })
      expect(slotDuration.value).toBe(30)
    })

    it('exposes default slotDuration of 15 when not specified', () => {
      const { slotDuration } = useCalendarGrid({
        weekStartDate: new Date('2026-08-03'),
      })
      expect(slotDuration.value).toBe(15)
    })

    it('generates correct time slots for 15-min duration', () => {
      const { columns } = useCalendarGrid({
        weekStartDate: new Date('2026-08-03'),
        slotDurationMinutes: 15,
      })
      const firstDaySlots = columns.value[0].slots

      // Check first few slots
      expect(firstDaySlots[0]).toMatchObject({
        hour: 0,
        minute: 0,
        time: '00:00',
      })
      expect(firstDaySlots[1]).toMatchObject({
        hour: 0,
        minute: 15,
        time: '00:15',
      })
      expect(firstDaySlots[2]).toMatchObject({
        hour: 0,
        minute: 30,
        time: '00:30',
      })
      expect(firstDaySlots[3]).toMatchObject({
        hour: 0,
        minute: 45,
        time: '00:45',
      })
      expect(firstDaySlots[4]).toMatchObject({
        hour: 1,
        minute: 0,
        time: '01:00',
      })
    })

    it('generates correct time slots for 30-min duration', () => {
      const { columns } = useCalendarGrid({
        weekStartDate: new Date('2026-08-03'),
        slotDurationMinutes: 30,
      })
      const firstDaySlots = columns.value[0].slots

      // Check first few slots
      expect(firstDaySlots[0]).toMatchObject({
        hour: 0,
        minute: 0,
        time: '00:00',
      })
      expect(firstDaySlots[1]).toMatchObject({
        hour: 0,
        minute: 30,
        time: '00:30',
      })
      expect(firstDaySlots[2]).toMatchObject({
        hour: 1,
        minute: 0,
        time: '01:00',
      })
      expect(firstDaySlots[3]).toMatchObject({
        hour: 1,
        minute: 30,
        time: '01:30',
      })
    })

    it('generates correct time slots for 60-min duration', () => {
      const { columns } = useCalendarGrid({
        weekStartDate: new Date('2026-08-03'),
        slotDurationMinutes: 60,
      })
      // 24 hours × 1 slot per hour (60-min) = 24 slots per day
      expect(columns.value[0].slots).toHaveLength(24)

      const firstDaySlots = columns.value[0].slots

      // Check first few slots
      expect(firstDaySlots[0]).toMatchObject({
        hour: 0,
        minute: 0,
        time: '00:00',
      })
      expect(firstDaySlots[1]).toMatchObject({
        hour: 1,
        minute: 0,
        time: '01:00',
      })
      expect(firstDaySlots[2]).toMatchObject({
        hour: 2,
        minute: 0,
        time: '02:00',
      })
    })
  })

  describe('grid structure', () => {
    it('returns 7 columns for a week', () => {
      const { columns } = useCalendarGrid({
        weekStartDate: new Date('2026-08-03'),
      })
      expect(columns.value).toHaveLength(7)
    })

    it('each column has correct date', () => {
      const { columns } = useCalendarGrid({
        weekStartDate: new Date('2026-08-03'),
      })
      expect(columns.value[0].date).toEqual(new Date('2026-08-03'))
      expect(columns.value[1].date).toEqual(new Date('2026-08-04'))
      expect(columns.value[6].date).toEqual(new Date('2026-08-09'))
    })

    it('respects workHours when generating slots', () => {
      const { columns } = useCalendarGrid({
        weekStartDate: new Date('2026-08-03'),
        workHoursStart: 9,
        workHoursEnd: 17,
        slotDurationMinutes: 60,
      })
      const firstDaySlots = columns.value[0].slots

      // Check work hours marking
      expect(firstDaySlots[0].isWorkHour).toBe(false) // 00:00
      expect(firstDaySlots[9].isWorkHour).toBe(true) // 09:00
      expect(firstDaySlots[16].isWorkHour).toBe(true) // 16:00
      expect(firstDaySlots[17].isWorkHour).toBe(false) // 17:00
    })

    it('returns allSlots computed property', () => {
      const { allSlots } = useCalendarGrid({
        weekStartDate: new Date('2026-08-03'),
        slotDurationMinutes: 15,
      })
      // 7 days × 96 slots per day (24h / 15min)
      expect(allSlots.value).toHaveLength(7 * 96)
    })

    it('returns weekStart and weekEnd', () => {
      const { weekStart, weekEnd } = useCalendarGrid({
        weekStartDate: new Date('2026-08-03'),
      })
      expect(weekStart.value).toEqual(new Date('2026-08-03'))
      expect(weekEnd.value).toEqual(new Date('2026-08-09'))
    })
  })
})
