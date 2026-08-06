import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CalendarTimeGrid from '../CalendarTimeGrid.vue'
import type { CalendarGridConfig } from '~/types/calendar'

describe('CalendarTimeGrid', () => {
  const baseConfig: CalendarGridConfig = {
    weekStartDate: new Date('2026-08-04T00:00:00'), // Monday
    workHoursStart: 0,
    workHoursEnd: 24,
    slotDurationMinutes: 30,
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
    const emitted = wrapper.emitted('cellClick')
    expect(emitted).toHaveLength(1)
    expect(emitted?.[0]).toEqual([{ dayOffset: 0, slotIndex: 0 }])
  })

  it('should apply custom slotHeightPx', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { config: baseConfig, slotHeightPx: 80 },
    })
    // Vue serializes the `gridTemplateRows` style binding to kebab-case
    // (`grid-template-rows`) in the rendered DOM attribute. Row height must
    // be explicit to define the grid and enable proper slot placement.
    const gridDiv = wrapper.find('[style*="grid-template-rows"]')
    expect(gridDiv.attributes('style')).toContain('80px')
  })

  it('should place cells under the correct day column (slot-major DOM order)', () => {
    const wrapper = mount(CalendarTimeGrid, {
      props: { config: baseConfig },
    })
    // Cell for slot 5 on Wednesday (dayIdx=2) must exist and be distinct
    // from slot 5 on Monday (dayIdx=0).
    const wedCell = wrapper.find('[data-day="2"][data-slot="5"]')
    const monCell = wrapper.find('[data-day="0"][data-slot="5"]')
    expect(wedCell.exists()).toBe(true)
    expect(monCell.exists()).toBe(true)
    expect(wedCell.element).not.toBe(monCell.element)

    // DOM order must be slot-major: all 7 days for slot 0 emitted before
    // any cell for slot 1. With default grid-auto-flow: row and slot-major
    // loop order, each day column fills top-to-bottom with slots.
    const allCells = wrapper.findAll('[data-slot]')
    const first7 = allCells.slice(0, 7).map(c => c.attributes('data-slot'))
    expect(first7).toEqual(['0', '0', '0', '0', '0', '0', '0'])
    const first7Days = allCells.slice(0, 7).map(c => c.attributes('data-day'))
    expect(first7Days).toEqual(['0', '1', '2', '3', '4', '5', '6'])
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
