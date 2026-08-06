import { describe, it, expect } from 'vitest'
import { useEventLayout } from '~/composables/calendar/useEventLayout'
import type { CalendarEvent, PositionedEvent } from '~/types/calendar'

describe('useEventLayout', () => {
  it('should be defined', () => {
    expect(useEventLayout).toBeDefined()
  })

  it('should return an array', () => {
    const result = useEventLayout([])
    expect(Array.isArray(result)).toBe(true)
  })
})