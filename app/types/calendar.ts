/**
 * Calendar domain types
 * Used across composables and components; timezone-safe via @internationalized/date
 */

export interface CalendarEvent {
  id: string
  title: string
  description?: string
  start: string // ISO 8601 (e.g., "2026-08-06T14:30:00Z")
  end: string // ISO 8601
  allDay?: boolean
  color?: 'blue' | 'green' | 'red' | 'amber' | 'violet' | 'slate'
  location?: string
}

export interface TimeSlot {
  hour: number // 0–23
  minute: number // 0, 15, 30, 45, ... (depends on slotDurationMinutes, default 15)
  time: string // "14:30"
  dateString: string // "2026-08-06"
  isWorkHour: boolean // true if within workHoursStart–workHoursEnd
}

export interface DayColumn {
  date: Date // JavaScript Date object (start of day in local timezone)
  label: string // "Wed 6 Aug"
  dayOfWeek: number // 0 (Sun)–6 (Sat)
  isToday: boolean
  slots: TimeSlot[] // all slots for this day (configurable duration, default 15-min)
}

export interface PositionedEvent extends CalendarEvent {
  // Which day column of the week the event belongs to.
  // 0 = Monday … 6 = Sunday (grid columns are `dayColumn + 1`, 1-indexed).
  dayColumn: number
  // Added by overlap layout algorithm (Phase 3)
  column: number // 0-based index within overlapping group
  totalColumns: number // total columns in this group
  top: number // px offset from grid start
  height: number // px
  left: number // % within the day column (dayColumn), not the whole grid
  width: number // % of the day column width
}

export interface CalendarGridConfig {
  weekStartDate: Date
  workHoursStart: number // default 0
  workHoursEnd: number // default 24
  timeZone?: string // e.g., "Europe/Kyiv", default: system timezone
  slotHeightPx?: number // default 60
  slotDurationMinutes?: number // default 15
}

export type EventColor = NonNullable<CalendarEvent['color']>

export const EVENT_COLORS: EventColor[] = [
  'blue',
  'green',
  'red',
  'amber',
  'violet',
  'slate',
]
