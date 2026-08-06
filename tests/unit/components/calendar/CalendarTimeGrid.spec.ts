import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import CalendarTimeGrid from '~/components/calendar/CalendarTimeGrid.vue'
import CalendarEventCard from '~/components/calendar/CalendarEventCard.vue'
import type { PositionedEvent } from '~/types/calendar'

// Mock CalendarEventCard to simplify testing
vi.mock('~/components/calendar/CalendarEventCard.vue', () => ({
  default: {
    name: 'CalendarEventCard',
    template: '<div class="mock-event-card" :data-event-id="event.id"></div>',
    props: ['event', 'gridRowStart', 'gridRowSpan'],
  },
}))

describe('CalendarTimeGrid - Phase 2 (Event Integration)', () => {
  let weekStartDate: Date

  beforeEach(() => {
    // Week starting Monday 2026-08-03
    weekStartDate = new Date('2026-08-03')
  })

  describe('grid dimensions with slot duration', () => {
    it('renders 96 rows for 15-minute slots (default)', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      const gridDiv = wrapper.find('.relative.grid')
      const style = gridDiv.element.getAttribute('style')

      // 24 hours × 4 slots per hour (15-min) = 96 rows
      expect(style).toContain('repeat(96')
    })

    it('renders 48 rows for 30-minute slots', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 30,
        },
      })

      const gridDiv = wrapper.find('.relative.grid')
      const style = gridDiv.element.getAttribute('style')

      // 24 hours × 2 slots per hour (30-min) = 48 rows
      expect(style).toContain('repeat(48')
    })

    it('renders 24 rows for 60-minute slots', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 60,
        },
      })

      const gridDiv = wrapper.find('.relative.grid')
      const style = gridDiv.element.getAttribute('style')

      // 24 hours × 1 slot per hour (60-min) = 24 rows
      expect(style).toContain('repeat(24')
    })

    it('uses default slotDurationMinutes of 15 when not specified', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
        },
      })

      const gridDiv = wrapper.find('.relative.grid')
      const style = gridDiv.element.getAttribute('style')

      // Default 15-min slots = 96 rows
      expect(style).toContain('repeat(96')
    })
  })

  describe('event rendering', () => {
    it('renders 5 event cards for mock events', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      const eventCards = wrapper.findAllComponents({ name: 'CalendarEventCard' })
      expect(eventCards).toHaveLength(5)
    })

    it('renders event cards with correct keys', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      const eventCards = wrapper.findAllComponents({ name: 'CalendarEventCard' })
      const eventIds = eventCards.map(card => card.props('event').id)

      expect(eventIds).toContain('event-1')
      expect(eventIds).toContain('event-2')
      expect(eventIds).toContain('event-3')
      expect(eventIds).toContain('event-4')
      expect(eventIds).toContain('event-5')
    })

    it('passes correct props to each event card', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      const eventCards = wrapper.findAllComponents({ name: 'CalendarEventCard' })

      eventCards.forEach((card) => {
        expect(card.props('event')).toBeDefined()
        expect(card.props('gridRowStart')).toBeGreaterThanOrEqual(1)
        expect(card.props('gridRowSpan')).toBeGreaterThanOrEqual(0)
      })
    })

    it('event cards have left 0 and width 100 (no overlaps yet)', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      const eventCards = wrapper.findAllComponents({ name: 'CalendarEventCard' })

      eventCards.forEach((card) => {
        const event = card.props('event') as PositionedEvent
        expect(event.left).toBe(0)
        expect(event.width).toBe(100)
      })
    })
  })

  describe('event positioning (grid rows)', () => {
    it('event-1 (09:00-10:00) at row 37 with span 4 for 15-min slots', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      const eventCards = wrapper.findAllComponents({ name: 'CalendarEventCard' })
      const event1Card = eventCards.find(card => card.props('event').id === 'event-1')

      expect(event1Card).toBeDefined()
      expect(event1Card!.props('gridRowStart')).toBe(37)
      expect(event1Card!.props('gridRowSpan')).toBe(4)
    })

    it('event-2 (10:15-11:30) at row 42 with span 5 for 15-min slots', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      const eventCards = wrapper.findAllComponents({ name: 'CalendarEventCard' })
      const event2Card = eventCards.find(card => card.props('event').id === 'event-2')

      // 10:15 = 615 minutes from midnight = 41 slots (0-indexed) = row 42 (1-indexed)
      // Duration: 10:15-11:30 = 75 minutes = 5 slots (15-min)
      expect(event2Card).toBeDefined()
      expect(event2Card!.props('gridRowStart')).toBe(42)
      expect(event2Card!.props('gridRowSpan')).toBe(5)
    })

    it('event-3 (14:30-15:30) positioned correctly for 15-min slots', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      const eventCards = wrapper.findAllComponents({ name: 'CalendarEventCard' })
      const event3Card = eventCards.find(card => card.props('event').id === 'event-3')

      // 14:30 = 870 minutes from midnight = 58 slots (0-indexed) = row 59 (1-indexed)
      // Duration: 14:30-15:30 = 60 minutes = 4 slots (15-min)
      expect(event3Card).toBeDefined()
      expect(event3Card!.props('gridRowStart')).toBe(59)
      expect(event3Card!.props('gridRowSpan')).toBe(4)
    })

    it('event-4 (15:00-16:00) positioned correctly for 15-min slots', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      const eventCards = wrapper.findAllComponents({ name: 'CalendarEventCard' })
      const event4Card = eventCards.find(card => card.props('event').id === 'event-4')

      // 15:00 = 900 minutes from midnight = 60 slots (0-indexed) = row 61 (1-indexed)
      // Duration: 15:00-16:00 = 60 minutes = 4 slots (15-min)
      expect(event4Card).toBeDefined()
      expect(event4Card!.props('gridRowStart')).toBe(61)
      expect(event4Card!.props('gridRowSpan')).toBe(4)
    })

    it('event-5 (11:00-12:00) positioned correctly for 15-min slots', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      const eventCards = wrapper.findAllComponents({ name: 'CalendarEventCard' })
      const event5Card = eventCards.find(card => card.props('event').id === 'event-5')

      // 11:00 = 660 minutes from midnight = 44 slots (0-indexed) = row 45 (1-indexed)
      // Duration: 11:00-12:00 = 60 minutes = 4 slots (15-min)
      expect(event5Card).toBeDefined()
      expect(event5Card!.props('gridRowStart')).toBe(45)
      expect(event5Card!.props('gridRowSpan')).toBe(4)
    })
  })

  describe('overlapping events', () => {
    it('both event-3 and event-4 are visible (overlapping events)', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      const eventCards = wrapper.findAllComponents({ name: 'CalendarEventCard' })
      const eventIds = eventCards.map(card => card.props('event').id)

      // Event 3: 14:30–15:30
      // Event 4: 15:00–16:00
      // They overlap from 15:00–15:30
      expect(eventIds).toContain('event-3')
      expect(eventIds).toContain('event-4')
    })
  })

  describe('cell click handling', () => {
    it('emits cellClick event when slot is clicked', async () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      const slotCell = wrapper.find('[data-day="2"][data-slot="10"]')
      await slotCell.trigger('click')

      expect(wrapper.emitted('cellClick')).toBeTruthy()
      expect(wrapper.emitted('cellClick')?.[0]).toEqual([
        { dayOffset: 2, slotIndex: 10 },
      ])
    })

    it('emits cellClick with correct dayOffset and slotIndex', async () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      const slotCell = wrapper.find('[data-day="5"][data-slot="25"]')
      await slotCell.trigger('click')

      expect(wrapper.emitted('cellClick')?.[0]).toEqual([
        { dayOffset: 5, slotIndex: 25 },
      ])
    })
  })

  describe('component structure', () => {
    it('renders with grid gap-0 class', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      const gridDiv = wrapper.find('.grid')
      expect(gridDiv.classes()).toContain('gap-0')
    })

    it('renders 7 columns (one per day of week)', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      const gridDiv = wrapper.find('.grid')
      const style = gridDiv.element.getAttribute('style')

      expect(style).toContain('repeat(7, 1fr)')
    })

    it('grid has relative positioning for event cards', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      const gridDiv = wrapper.find('.relative.grid')
      expect(gridDiv.classes()).toContain('relative')
    })
  })

  describe('slot height computation', () => {
    it('calculates correct total height for 15-min slots', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
          slotHeightPx: 60,
        },
      })

      const vm = wrapper.vm as any
      // 96 slots × 60px = 5760px
      expect(vm.totalSlotHeight).toBe(5760)
    })

    it('calculates correct total height for 30-min slots', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 30,
          slotHeightPx: 60,
        },
      })

      const vm = wrapper.vm as any
      // 48 slots × 60px = 2880px
      expect(vm.totalSlotHeight).toBe(2880)
    })

    it('calculates correct total height with custom slotHeightPx', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
          slotHeightPx: 40,
        },
      })

      const vm = wrapper.vm as any
      // 96 slots × 40px = 3840px
      expect(vm.totalSlotHeight).toBe(3840)
    })
  })

  describe('event positioning with different slot durations', () => {
    it('event-1 positioned correctly with 30-min slots', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 30,
        },
      })

      const eventCards = wrapper.findAllComponents({ name: 'CalendarEventCard' })
      const event1Card = eventCards.find(card => card.props('event').id === 'event-1')

      // 09:00 = 540 minutes from midnight = 18 slots (30-min) = row 19 (1-indexed)
      // Duration: 09:00-10:00 = 60 minutes = 2 slots (30-min)
      expect(event1Card!.props('gridRowStart')).toBe(19)
      expect(event1Card!.props('gridRowSpan')).toBe(2)
    })

    it('event-1 positioned correctly with 60-min slots', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 60,
        },
      })

      const eventCards = wrapper.findAllComponents({ name: 'CalendarEventCard' })
      const event1Card = eventCards.find(card => card.props('event').id === 'event-1')

      // 09:00 = 540 minutes from midnight = 9 slots (60-min) = row 10 (1-indexed)
      // Duration: 09:00-10:00 = 60 minutes = 1 slot (60-min)
      expect(event1Card!.props('gridRowStart')).toBe(10)
      expect(event1Card!.props('gridRowSpan')).toBe(1)
    })
  })

  describe('header and layout structure', () => {
    it('renders TimeGutter component', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      expect(wrapper.findComponent({ name: 'CalendarTimeGutter' }).exists()).toBe(true)
    })

    it('renders day header with 7 columns', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      // Find the header container (sticky grid that comes right after flex-1)
      const headerContainer = wrapper.find('.sticky.top-0.z-10.grid')
      const headers = headerContainer.findAll(':scope > div')
      expect(headers).toHaveLength(7)
    })

    it('renders correct number of slot cells (7 days × 96 slots for 15-min)', () => {
      const wrapper = mount(CalendarTimeGrid, {
        props: {
          weekStartDate,
          slotDurationMinutes: 15,
        },
      })

      const slotCells = wrapper.findAll('[data-day]')
      // 7 days × 96 slots per day = 672 cells
      expect(slotCells).toHaveLength(672)
    })
  })
})
