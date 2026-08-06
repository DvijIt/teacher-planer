import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { addDays, format, getDay } from 'date-fns'
import type { CalendarGridConfig, DayColumn, TimeSlot } from '~/types/calendar'
import {
  getWeekStart,
  isToday,
  getDateString,
  formatTime,
} from '~/utils/calendar'

/**
 * Generate a calendar grid for a given week.
 *
 * @param config - Calendar grid configuration (accepts plain object, ref, or getter)
 * @returns Grid state with columns, slots, and week boundaries
 *
 * @example
 * const { columns, allSlots } = useCalendarGrid({
 *   weekStartDate: new Date(),
 *   workHoursStart: 8,
 *   workHoursEnd: 18,
 * })
 */
export function useCalendarGrid(config: MaybeRefOrGetter<CalendarGridConfig>) {
  const weekStart = computed(() => {
    const cfg = toValue(config)
    return getWeekStart(cfg.weekStartDate, cfg.timeZone)
  })

  const weekEnd = computed(() => addDays(weekStart.value, 6))

  const columns = computed<DayColumn[]>(() => {
    const cfg = toValue(config)
    const cols: DayColumn[] = []
    const start = weekStart.value

    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const date = addDays(start, dayOffset)
      const slots: TimeSlot[] = []

      // Generate 30-min slots for entire day (0:00–23:30)
      for (let hour = 0; hour < 24; hour++) {
        for (const minute of [0, 30]) {
          const isWorkHour
            = hour >= cfg.workHoursStart && hour < cfg.workHoursEnd
          slots.push({
            hour,
            minute,
            time: formatTime(hour, minute),
            dateString: getDateString(date),
            isWorkHour,
          })
        }
      }

      cols.push({
        date,
        label: format(date, 'EEE d MMM'), // "Mon 3 Aug"
        dayOfWeek: getDay(date),
        isToday: isToday(date),
        slots,
      })
    }

    return cols
  })

  const allSlots = computed<TimeSlot[]>(() => {
    return columns.value.flatMap(col => col.slots)
  })

  return {
    weekStart,
    weekEnd,
    columns,
    allSlots,
  }
}
