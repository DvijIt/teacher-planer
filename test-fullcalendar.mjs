import fs from 'node:fs'
import { chromium } from 'playwright'

const browser = await chromium.launch()
const page = await browser.newPage()

try {
  console.log('🔍 Testing FullCalendar CSS loading...')

  // Navigate to the page with longer timeout
  console.log('📍 Loading page http://localhost:3001/calendar-full-vue...')
  await page.goto('http://localhost:3001/calendar-full-vue', {
    waitUntil: 'networkidle',
    timeout: 30000,
  })

  // Wait for Vue to render
  await page.waitForTimeout(2000)

  // Check FullCalendar structure
  const fcContainer = await page.locator('.fc').count()
  console.log(`✓ Found ${fcContainer} FullCalendar container(s)`)

  // Check for styled event cards
  const eventCards = await page.locator('.fc-event').count()
  console.log(`✓ Found ${eventCards} event card(s)`)

  // Check CSS application
  const styles = await page.evaluate(() => {
    const el = document.querySelector('.fc')
    if (!el)
      return { error: 'No .fc element found' }

    const computed = window.getComputedStyle(el)
    const parent = el.parentElement
    const parentComputed = window.getComputedStyle(parent)

    return {
      fcDisplay: computed.display,
      fcBackgroundColor: computed.backgroundColor,
      parentDisplay: parentComputed.display,
      htmlContent: el.innerHTML.substring(0, 200),
    }
  }).catch(e => ({ error: e.message }))

  console.log('📋 Computed styles:', styles)

  // Take screenshot
  await page.screenshot({
    path: './test-fullcalendar.png',
    fullPage: true,
  })
  console.log('✅ Screenshot saved to test-fullcalendar.png')

  // Check if CSS files are loaded
  const styleSheets = await page.evaluate(() => {
    return Array.from(document.styleSheets)
      .map((sheet) => {
        try {
          return sheet.href || '(inline)'
        }
        catch (e) {
          return '(restricted)'
        }
      })
      .filter(href => href.includes('fullcalendar') || href.includes('fc-'))
  })

  console.log('📚 FullCalendar stylesheets loaded:', styleSheets.length)
  styleSheets.forEach(sheet => console.log(`  - ${sheet}`))
}
catch (e) {
  console.error('❌ Error:', e.message)
}
finally {
  await browser.close()
}
