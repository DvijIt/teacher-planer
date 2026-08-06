import { ref, type Ref } from 'vue'
import type { CalendarEvent } from '~/types/calendar'

/**
 * Mock events data for calendar development and testing (Phase 2)
 */
const mockEvents: CalendarEvent[] = [
  {
    id: 'event-1',
    title: 'English Lesson A1',
    start: '2026-08-06T09:00:00Z',
    end: '2026-08-06T10:00:00Z',
    color: 'blue',
    location: 'Room 101',
  },
  {
    id: 'event-2',
    title: 'Math Class',
    start: '2026-08-06T10:15:00Z',
    end: '2026-08-06T11:30:00Z',
    color: 'green',
  },
  {
    id: 'event-3',
    title: 'French Conversation',
    start: '2026-08-07T14:30:00Z',
    end: '2026-08-07T15:30:00Z',
    color: 'amber',
  },
  {
    id: 'event-4',
    title: 'Speaking Practice',
    start: '2026-08-07T15:00:00Z',
    end: '2026-08-07T16:00:00Z',
    color: 'violet',
  },
  {
    id: 'event-5',
    title: 'Independent Study',
    start: '2026-08-08T11:00:00Z',
    end: '2026-08-08T12:00:00Z',
    color: 'slate',
  },
]

export interface UseCalendarEventsReturn {
  events: Ref<CalendarEvent[]>
  isLoading: Ref<boolean>
  error: Ref<string | null>
}

/**
 * Composable providing mock calendar events for the calendar grid component (Phase 2)
 *
 * Returns reactive refs for events, loading state, and error handling.
 * Events are initialized with a spread copy of mockEvents to prevent mutations.
 *
 * @returns Object with events, isLoading, and error refs
 *
 * @example
 * const { events, isLoading, error } = useCalendarEvents()
 */
export function useCalendarEvents(): UseCalendarEventsReturn {
  const events = ref<CalendarEvent[]>([...mockEvents])
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  return {
    events,
    isLoading,
    error,
  }
}
