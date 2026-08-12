import { chromium } from 'playwright'
import fs from 'fs'

const browser = await chromium.launch()
const page = await browser.newPage()

try {
  await page.goto('http://localhost:3000/calendar-test', {
    wainUntil: 'networkidle'
  })

  await page.screenshot({
    path: '/tmp/calendar-screenshot.png',
    fullPage: true
  })

  console.log('✅ Screenshot saved to /tmp/calendar-screenshot.png')
  const html = await page.content()
  const eventCards = await page.locator('.event-card').count()
  console.log(`📍 Found ${eventCards} event cards`)
} catch (e) {
  throw e
} finally {
  await browser.close()
}