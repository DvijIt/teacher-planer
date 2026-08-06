import {
  CalendarDate,
  Time,
  ZonedDateTime,
  getLocalTimeZone,
  startOfWeek,
  fromDate,
} from '@internationalized/date'
import { format, parse, isToday as dateIsToday } from 'date-fns'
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
