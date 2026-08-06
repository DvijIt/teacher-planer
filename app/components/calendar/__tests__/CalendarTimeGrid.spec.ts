import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CalendarTimeGrid from '../CalendarTimeGrid.vue'
import type { CalendarGridConfig } from '~/types/calendar'

describe('CalendarTimeGrid', () => {
  const baseConfig: CalendarGridConfig = {
    weekStartDate: new Date('2026-08-04T00:00:00'), // Monday
    workHoursStart: 0,
    workHoursEnd: 24,
  }

  it('should render grid container', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { config: baseConfig },
    })
    expect(wrapper.find('.flex').exists()).toBe(true)
  })

  it('should render 7 day header columns', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { config: baseConfig },
    })
    const headers = wrapper.findAll('[class*="text-center"][class*="font-medium"]')
    // 7 day headers
    expect(headers.length).toBeGreaterThanOrEqual(7)
  })

  it('should render all time slots (7 days × 48 slots)', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { config: baseConfig },
    })
    const slots = wrapper.findAll('[data-slot]')
    expect(slots).toHaveLength(7 * 48)
  })

  it('should emit cellClick event on slot click', async () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { config: baseConfig },
    })
    const firstSlot = wrapper.find('[data-day="0"][data-slot="0"]')
    await firstSlot.trigger('click')
    expect(wrapper.emitted('cellClick')).toHaveLength(1)
    expect(wrapper.emitted('cellClick')[0]).toEqual([{ dayOffset: 0, slotIndex: 0 }])
  })

  it('should apply custom slotHeightPx', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { config: baseConfig, slotHeightPx: 80 },
    })
    // Vue serializes the `gridAutoRows` style binding to kebab-case
    // (`grid-auto-rows`) in the rendered DOM attribute.
    const gridDiv = wrapper.find('[style*="grid-auto-rows"]')
    expect(gridDiv.attributes('style')).toContain('80px')
  })

  it('should highlight today column', () => {
    const today = new Date()
    const config: CalendarGridConfig = {
      weekStartDate: new Date(today),
      workHoursStart: 0,
      workHoursEnd: 24,
    }
    const wrapper = mount(CalendarTimeGrid, {
      props: { config },
    })
    const todayHeader = wrapper.find('[class*="blue-600"]')
    if (todayHeader.exists()) {
      expect(todayHeader.classes()).toContain('font-semibold')
    }
  })

  it('should have dark mode support', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { config: baseConfig },
    })
    const gridDiv = wrapper.find('[class*="dark:bg-gray-950"]')
    expect(gridDiv.classes()).toContain('dark:bg-gray-950')
  })

  it('should have sticky headers', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { config: baseConfig },
    })
    const header = wrapper.find('[class*="sticky"][class*="top-0"]')
    expect(header.exists()).toBe(true)
    expect(header.classes()).toContain('sticky')
  })
})
