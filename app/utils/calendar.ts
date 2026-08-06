import {
  getLocalTimeZone,
  startOfWeek,
  fromDate,
} from '@internationalized/date'
import { format, isToday as dateIsToday } from 'date-fns'
import type { CalendarEvent, TimeSlot } from '~/types/calendar'

/**
 * Get the start of the week (Monday) for a given date, respecting timezone.
 * Uses @internationalized/date for timezone safety.
 */
export function getWeekStart(date: Date, timeZone?: string): Date {
  const tz = timeZone || getLocalTimeZone()
  const calDate = fromDate(date, tz)
  // 'mon' pins the week to start on Monday regardless of locale default
  // (en-US would otherwise start weeks on Sunday).
  const weekStart = startOfWeek(calDate, 'en-US', 'mon')
  return weekStart.toDate()
}

/**
 * Check if a date is today (in local timezone).
 */
export function isToday(date: Date): boolean {
  return dateIsToday(date)
}

/**
 * Format Date as ISO date string "YYYY-MM-DD".
 */
export function getDateString(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

/**
 * Format event start/end times as "HH:mm–HH:mm" (e.g., "09:00–10:30").
 * Assumes start and end are ISO 8601 strings.
 *
 * Timezone: renders in the **local** timezone, matching `getDateString` and
 * `getGridRowStart` so the label on a card always agrees with the row it sits in.
 */
export function formatEventTime(start: string, end: string): string {
  try {
    const startTime = format(new Date(start), 'HH:mm')
    const endTime = format(new Date(end), 'HH:mm')
    return `${startTime}–${endTime}`
  }
  catch (error) {
    console.error('Invalid ISO date format:', start, end)
    return '—'
  }
}

/**
 * Compute event duration in minutes.
 */
export function computeEventDuration(start: string, end: string): number {
  try {
    const startDate = new Date(start)
    const endDate = new Date(end)
    const minutes = Math.round((endDate.getTime() - startDate.getTime()) / 1000 / 60)
    // new Date('invalid') doesn't throw — it yields an Invalid Date whose
    // arithmetic produces NaN, so this must be checked explicitly.
    return Number.isNaN(minutes) ? 0 : minutes
  }
  catch {
    return 0
  }
}

/**
 * Snap a Date to the nearest grid interval (minutes).
 * E.g., snapToGrid(new Date("2026-08-06T14:23:00"), 30) → 14:30
 */
export function snapToGrid(date: Date, minutes: number): Date {
  const ms = date.getTime()
  const intervalMs = minutes * 60 * 1000
  return new Date(Math.round(ms / intervalMs) * intervalMs)
}

/**
 * Check if a CalendarEvent overlaps with a TimeSlot.
 * Event overlaps if it starts before slot ends AND ends after slot starts.
 */
export function isEventInSlot(event: CalendarEvent, slot: TimeSlot): boolean {
  try {
    const eventStart = new Date(event.start)
    const eventEnd = new Date(event.end)
    const slotDate = new Date(`${slot.dateString}T${slot.time}:00`)
    const slotEndDate = new Date(slotDate.getTime() + 30 * 60 * 1000) // 30 min slot

    return eventStart < slotEndDate && eventEnd > slotDate
  }
  catch {
    return false
  }
}

/**
 * Format hour as "HH:00" for display in time gutter.
 */
export function formatHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`
}

/**
 * Generate time string "HH:MM" for display.
 */
export function formatTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

/**
 * Find the 0-based index of the day column an event belongs to.
 *
 * Timezone: the event's ISO instant is resolved to a **local** calendar date
 * (via `getDateString`) and matched against the column dates, which
 * `useCalendarGrid` also builds in local time. An event at
 * "2026-08-06T23:00:00Z" therefore lands on 2026-08-07 in Europe/Kyiv — the
 * same day the user sees on their own clock.
 *
 * @param event The calendar event
 * @param columns Array of DayColumns for the displayed week
 * @returns 0 (Monday) – 6 (Sunday), or -1 when the event is outside this week
 */
export function getEventDayColumn(
  event: CalendarEvent,
  columns: Array<{ date: Date }>,
): number {
  try {
    const eventDateString = getDateString(new Date(event.start))
    return columns.findIndex(col => getDateString(col.date) === eventDateString)
  }
  catch {
    return -1
  }
}

/**
 * Calculate the CSS Grid row where an event starts.
 * Grid rows are 1-indexed (row 1 = midnight).
 *
 * For 15-minute slots:
 * - 09:00 = 540 min from midnight = 36 slots (0-indexed) = row 37 (1-indexed)
 * - 09:15 = 555 min from midnight = 37 slots (0-indexed) = row 38 (1-indexed)
 *
 * Timezone: hours/minutes are read in the **local** timezone, consistent with
 * `getDateString` (used for day matching) and `formatEventTime` (used for the
 * card label). Reading UTC here while matching days locally would offset every
 * event by the UTC offset — invisible under the test suite's pinned `TZ=UTC`,
 * but wrong in e.g. Europe/Kyiv.
 *
 * @param event The calendar event
 * @param columns Array of DayColumns to find the event's date
 * @param slotDuration Duration of each time slot in minutes (e.g., 15, 30, 60)
 * @returns The 1-indexed grid row number where the event starts; 1 if date not found
 */
export function getGridRowStart(
  event: CalendarEvent,
  columns: Array<{ date: Date, slots: TimeSlot[] }>,
  slotDuration: number,
): number {
  try {
    const eventStartDate = new Date(event.start)

    if (getEventDayColumn(event, columns) === -1) {
      return 1
    }

    // Extract hours and minutes from event start time (local timezone)
    const hours = eventStartDate.getHours()
    const minutes = eventStartDate.getMinutes()

    // Calculate total minutes from midnight
    const minutesFromMidnight = hours * 60 + minutes

    // Calculate 0-indexed slot number
    const slotIndex = Math.floor(minutesFromMidnight / slotDuration)

    // Return 1-indexed row number
    return slotIndex + 1
  }
  catch {
    return 1
  }
}

/**
 * Calculate how many CSS Grid rows an event spans.
 * Rounds up to handle partial slots.
 *
 * For 15-minute slots:
 * - 1-hour event (60 min) = 4 rows
 * - 15-min event (15 min) = 1 row
 * - 30-min event (30 min) = 2 rows
 *
 * @param event The calendar event
 * @param slotDuration Duration of each time slot in minutes (e.g., 15, 30, 60)
 * @returns The number of rows the event spans
 */
export function getGridRowSpan(event: CalendarEvent, slotDuration: number): number {
  try {
    const eventStart = new Date(event.start)
    const eventEnd = new Date(event.end)

    // Calculate duration in milliseconds, then convert to minutes
    const durationMs = eventEnd.getTime() - eventStart.getTime()
    const durationMinutes = durationMs / 1000 / 60

    // Calculate span: round up to handle partial slots
    const span = Math.ceil(durationMinutes / slotDuration)

    return span
  }
  catch {
    return 0
  }
}
