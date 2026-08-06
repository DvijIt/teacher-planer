import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CalendarEventCard from '~/components/calendar/CalendarEventCard.vue'
import type { PositionedEvent } from '~/types/calendar'

const createMockEvent = (overrides?: Partial<PositionedEvent>): PositionedEvent => ({
  id: 'event-1',
  title: 'Math Lesson',
  start: '2026-08-06T14:00:00Z',
  end: '2026-08-06T15:00:00Z',
  color: 'blue',
  location: undefined,
  dayColumn: 3,
  column: 0,
  totalColumns: 1,
  top: 0,
  height: 60,
  left: 0,
  width: 100,
  ...overrides,
})

describe('CalendarEventCard', () => {
  it('renders event title', () => {
    const event = createMockEvent({ title: 'English Lesson' })
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 2,
      },
    })

    expect(wrapper.text()).toContain('English Lesson')
  })

  it('renders event time range (formatted)', () => {
    const event = createMockEvent({
      start: '2026-08-06T14:30:00Z',
      end: '2026-08-06T15:45:00Z',
    })
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 2,
      },
    })

    expect(wrapper.text()).toContain('14:30–15:45')
  })

  it('renders location when provided', () => {
    const event = createMockEvent({ location: 'Room 101' })
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 2,
      },
    })

    expect(wrapper.text()).toContain('Room 101')
    expect(wrapper.text()).toContain('📍')
  })

  it('does not render location if undefined', () => {
    const event = createMockEvent({ location: undefined })
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 2,
      },
    })

    expect(wrapper.text()).not.toContain('📍')
  })

  it('applies correct grid row styling', () => {
    const event = createMockEvent()
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 5,
        gridRowSpan: 3,
      },
    })

    const cardElement = wrapper.find('.event-card')
    const style = cardElement.element.getAttribute('style')

    expect(style).toContain('grid-row')
    expect(style).toContain('5')
    expect(style).toContain('span 3')
  })

  it('pins the card to a single day column via grid-column', () => {
    // Regression: without grid-column the card's containing block is the whole
    // 7-column grid, so `width: 100%` smears the event across the entire week.
    const event = createMockEvent()
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 3, // Wednesday
        gridRowStart: 5,
        gridRowSpan: 3,
      },
    })

    const cardElement = wrapper.find('.event-card')
    expect(cardElement.element.getAttribute('style')).toContain('grid-column: 3')
    expect(cardElement.attributes('data-day-column')).toBe('2')
  })

  it('applies data-color attribute for color', () => {
    const event = createMockEvent({ color: 'green' })
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 2,
      },
    })

    const cardElement = wrapper.find('.event-card')
    expect(cardElement.attributes('data-color')).toBe('green')
  })

  it('applies left and width for horizontal positioning', () => {
    const event = createMockEvent({
      left: 25,
      width: 50,
    })
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 2,
      },
    })

    const cardElement = wrapper.find('.event-card')
    const style = cardElement.element.getAttribute('style')

    expect(style).toContain('left: 25%')
    expect(style).toContain('width: 50%')
  })

  it('renders with blue color variant', () => {
    const event = createMockEvent({ color: 'blue' })
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 1,
      },
    })

    expect(wrapper.find('[data-color="blue"]').exists()).toBe(true)
  })

  it('renders with green color variant', () => {
    const event = createMockEvent({ color: 'green' })
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 1,
      },
    })

    expect(wrapper.find('[data-color="green"]').exists()).toBe(true)
  })

  it('renders with red color variant', () => {
    const event = createMockEvent({ color: 'red' })
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 1,
      },
    })

    expect(wrapper.find('[data-color="red"]').exists()).toBe(true)
  })

  it('renders with amber color variant', () => {
    const event = createMockEvent({ color: 'amber' })
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 1,
      },
    })

    expect(wrapper.find('[data-color="amber"]').exists()).toBe(true)
  })

  it('renders with violet color variant', () => {
    const event = createMockEvent({ color: 'violet' })
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 1,
      },
    })

    expect(wrapper.find('[data-color="violet"]').exists()).toBe(true)
  })

  it('renders with slate color variant', () => {
    const event = createMockEvent({ color: 'slate' })
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 1,
      },
    })

    expect(wrapper.find('[data-color="slate"]').exists()).toBe(true)
  })

  it('has event-card class', () => {
    const event = createMockEvent()
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 1,
      },
    })

    expect(wrapper.find('.event-card').exists()).toBe(true)
  })

  it('has event-title class for title element', () => {
    const event = createMockEvent()
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 1,
      },
    })

    expect(wrapper.find('.event-title').exists()).toBe(true)
  })

  it('has event-time class for time element', () => {
    const event = createMockEvent()
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 1,
      },
    })

    expect(wrapper.find('.event-time').exists()).toBe(true)
  })

  it('has event-location class for location element when location is provided', () => {
    const event = createMockEvent({ location: 'Room 101' })
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 1,
      },
    })

    expect(wrapper.find('.event-location').exists()).toBe(true)
  })

  it('handles event without location gracefully', () => {
    const event = createMockEvent({ location: undefined })
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 1,
      },
    })

    expect(wrapper.find('.event-location').exists()).toBe(false)
  })

  it('renders multiple events with different properties', () => {
    const event1 = createMockEvent({
      id: 'event-1',
      title: 'Event 1',
      left: 0,
      width: 50,
    })
    const event2 = createMockEvent({
      id: 'event-2',
      title: 'Event 2',
      left: 50,
      width: 50,
    })

    const wrapper1 = mount(CalendarEventCard, {
      props: { event: event1, gridColumn: 4, gridRowStart: 1, gridRowSpan: 1 },
    })
    const wrapper2 = mount(CalendarEventCard, {
      props: { event: event2, gridColumn: 4, gridRowStart: 1, gridRowSpan: 1 },
    })

    expect(wrapper1.text()).toContain('Event 1')
    expect(wrapper2.text()).toContain('Event 2')
    expect(wrapper1.find('.event-card').element.getAttribute('style')).toContain('left: 0%')
    expect(wrapper2.find('.event-card').element.getAttribute('style')).toContain('left: 50%')
  })

  it('handles long event titles properly', () => {
    const longTitle = 'This is a very long event title that might need truncation in the UI'
    const event = createMockEvent({ title: longTitle })
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 1,
      },
    })

    expect(wrapper.text()).toContain(longTitle)
  })

  it('handles events with optional description field', () => {
    const event = createMockEvent({
      description: 'This is a test event description',
    })
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 1,
        gridRowSpan: 1,
      },
    })

    // Component should render without errors even with description present
    expect(wrapper.find('.event-card').exists()).toBe(true)
  })

  it('properly calculates grid row span for multi-hour events', () => {
    const event = createMockEvent()
    const wrapper = mount(CalendarEventCard, {
      props: {
        event,
        gridColumn: 4,
        gridRowStart: 10,
        gridRowSpan: 8, // 4 hours with 30-min slots
      },
    })

    const cardElement = wrapper.find('.event-card')
    const style = cardElement.element.getAttribute('style')

    expect(style).toContain('span 8')
  })
})
