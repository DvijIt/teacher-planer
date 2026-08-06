import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import CalendarTimeGutter from '../CalendarTimeGutter.vue'

describe('CalendarTimeGutter', () => {
  it('should render all 24 hours by default', () => {
    const wrapper = mount(CalendarTimeGutter)
    const hourLabels = wrapper.findAll('[class*="px-2"]')
    // Header + 24 hours
    expect(hourLabels).toHaveLength(24)
  })

  it('should render correct hour labels', () => {
    const wrapper = mount(CalendarTimeGutter)
    const text = wrapper.text()
    expect(text).toContain('00:00')
    expect(text).toContain('12:00')
    expect(text).toContain('23:00')
  })

  it('should respect custom hoursCount', () => {
    const wrapper = mount(CalendarTimeGutter, {
      props: { hoursCount: 12 },
    })
    const hourLabels = wrapper.findAll('[class*="px-2"]')
    expect(hourLabels).toHaveLength(12)
  })

  it('should apply custom slotHeightPx', () => {
    const wrapper = mount(CalendarTimeGutter, {
      props: { slotHeightPx: 80 },
    })
    const hourDivs = wrapper.findAll('div[style*="height"]')
    // Each hour label should be slotHeightPx * 2 (spans 2 slots of 30 minutes)
    const slotDiv = hourDivs.find(div => div.attributes('style')?.includes('160px'))
    expect(slotDiv).toBeDefined()
  })

  it('should have sticky positioning', () => {
    const wrapper = mount(CalendarTimeGutter)
    const rootDiv = wrapper.find('div')
    expect(rootDiv.classes()).toContain('sticky')
    expect(rootDiv.classes()).toContain('left-0')
    expect(rootDiv.classes()).toContain('top-0')
  })

  it('should have dark mode support', () => {
    const wrapper = mount(CalendarTimeGutter)
    const rootDiv = wrapper.find('div')
    expect(rootDiv.classes()).toContain('dark:bg-gray-950')
    expect(rootDiv.classes()).toContain('dark:border-gray-700')
  })
})
