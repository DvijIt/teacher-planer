import { test as base, expect } from '@playwright/test'

interface AuthFixture {
  authenticatedPage: typeof base
}

/**
 * Fixture that provides an authenticated page context.
 * The test user is pre-created in local Supabase with:
 * - Email: test@example.com
 * - Password: Test123!@#
 *
 * If using remote Supabase, ensure the test user exists.
 */
export const test = base.extend<AuthFixture>({
  authenticatedPage: async ({ page }, use) => {
    // Navigate to login page
    await page.goto('/auth/login')

    // Wait for login form to be visible
    await page.waitForLoadState('networkidle')

    // Check if already logged in (redirects to dashboard)
    const url = page.url()
    if (url.includes('/dashboard') || url.includes('/groups')) {
      // Already authenticated
      await use(page)
      return
    }

    // Perform login
    const emailInput = page.locator('input[type="email"]')
    const passwordInput = page.locator('input[type="password"]')
    const submitButton = page.locator('button[type="submit"]')

    // Use test credentials
    await emailInput.fill('test@example.com')
    await passwordInput.fill('Test123!@#')
    await submitButton.click()

    // Wait for navigation to complete
    await page.waitForURL(/\/(dashboard|groups|students)/, { timeout: 10000 })
    await page.waitForLoadState('networkidle')

    await use(page)
  },
})

export { expect }
