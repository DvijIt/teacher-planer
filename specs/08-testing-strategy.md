# Testing Strategy Specification

## Overview

Vitest (unit/composables), Vue Test Utils (компоненти), Playwright (e2e), MSW
(мокінг). Стек тестування без змін — змінюється лише домен фікстур і сценаріїв
(один тип користувача — вчитель, без student e2e).

## Test Structure

```
tests/
├── unit/
│   └── composables/
│       ├── useAuth.test.ts
│       ├── queries/useGroupsQuery.test.ts
│       └── mutations/useCreateGroupMutation.test.ts
├── components/
│   ├── GroupCard.test.ts
│   ├── StudentBalanceEditor.test.ts
│   └── HomeworkStatusMatrix.test.ts
├── e2e/
│   ├── auth.spec.ts
│   ├── groups.spec.ts
│   ├── students.spec.ts
│   ├── schedule.spec.ts
│   ├── homework.spec.ts
│   └── billing.spec.ts
├── fixtures/
│   ├── teachers.ts
│   ├── students.ts
│   ├── groups.ts
│   └── subscriptions.ts
├── mocks/
│   ├── handlers.ts
│   └── server.ts
└── setup/
    ├── vitest.setup.ts
    └── playwright.setup.ts
```

## Setup

Конфігурація Vitest (`vitest.config.ts`, `environment: 'nuxt'`) і Playwright
(`playwright.config.ts`) — без змін відносно попередньої версії.

## Fixtures (нова доменна модель)

```typescript
// tests/fixtures/teachers.ts
import type { Teacher, Subscription } from '~/types'

export const teacher: Teacher = {
  id: 'teacher-1',
  email: 'teacher@example.com',
  first_name: 'Марія',
  last_name: 'Вчитель',
  phone: '+380991234568',
  timezone: 'Europe/Kyiv',
  locale: 'uk',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
}

export const activeSubscription: Subscription = {
  id: 'sub-1',
  teacher_id: 'teacher-1',
  plan: 'monthly',
  status: 'active',
  current_period_start: '2024-01-01T00:00:00Z',
  current_period_end: '2099-01-01T00:00:00Z',
  wayforpay_order_reference: 'ORDER-1',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
}

// tests/fixtures/students.ts
import type { Student } from '~/types'

export const students: Student[] = [
  {
    id: 'student-1',
    teacher_id: 'teacher-1',
    first_name: 'Іван',
    last_name: 'Учень',
    phone: '+380991234567',
    email: null,
    parent_contact: null,
    notes: null,
    individual_lessons_balance: 0,
    is_archived: false,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
]

// tests/fixtures/groups.ts
import type { Group } from '~/types'

export const groups: Group[] = [
  {
    id: 'group-1',
    teacher_id: 'teacher-1',
    name: 'Математика 10 клас',
    subject: 'Математика',
    description: 'Підготовка до ЗНО',
    color: '#6366F1',
    is_archived: false,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
]
```

## MSW Handlers (приклад)

```typescript
// tests/mocks/handlers.ts
import { http, HttpResponse } from 'msw'
import { groups } from '../fixtures/groups'
import { students } from '../fixtures/students'

export const handlers = [
  http.post('*/auth/v1/token', () => HttpResponse.json({ access_token: 'test-token' })),

  http.get('*/rest/v1/groups*', () => HttpResponse.json(groups)),
  http.post('*/rest/v1/groups', async ({ request }) => {
    const body = await request.json()
    return HttpResponse.json({ id: 'new-group-id', ...body })
  }),

  http.get('*/rest/v1/students*', () => HttpResponse.json(students)),

  http.post('/api/subscriptions/create', async ({ request }) => {
    const body = await request.json()
    return HttpResponse.json({
      payment_id: 'test-payment-id',
      wayforpay_data: { orderReference: 'TEST-123', amount: body.plan === 'yearly' ? 2990 : 299 },
    })
  }),
]
```

## Unit Test Example

```typescript
// tests/unit/composables/queries/useGroupsQuery.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { useGroupsQuery } from '~/composables/queries/useGroupsQuery'
import { server } from '../../../mocks/server'

describe('useGroupsQuery', () => {
  beforeEach(() => server.listen())
  afterEach(() => server.resetHandlers())

  it('should fetch groups', async () => {
    const { data, isLoading } = useGroupsQuery()
    expect(isLoading.value).toBe(true)
    await flushPromises()
    expect(isLoading.value).toBe(false)
    expect(data.value?.[0].name).toBe('Математика 10 клас')
  })
})
```

## E2E Tests (сценарії)

```typescript
// tests/e2e/auth.spec.ts
test('should register, land on /billing with inactive subscription', async ({ page }) => {
  await page.goto('/auth/register')
  await page.fill('input[name="first_name"]', 'New')
  await page.fill('input[name="last_name"]', 'Teacher')
  await page.fill('input[name="email"]', `teacher-${Date.now()}@example.com`)
  await page.fill('input[name="password"]', 'password123')
  await page.fill('input[name="confirm_password"]', 'password123')
  await page.click('button[type="submit"]')
  await expect(page).toHaveURL('/auth/check-email')
})

// tests/e2e/groups.spec.ts
test('should create group and add student', async ({ page }) => {
  // login as teacher with active subscription (seeded)
  await page.goto('/groups')
  await page.click('button:has-text("Створити групу")')
  await page.fill('input[name="name"]', 'Test Group')
  await page.click('button[type="submit"]')
  await expect(page.locator('[role="status"]')).toContainText('Групу створено')
})

// tests/e2e/homework.spec.ts
test('should update homework status for a student', async ({ page }) => {
  await page.goto('/homework/hw-1')
  await page.click('[data-testid="status-select-student-1"]')
  await page.click('text=Виконано')
  await expect(page.locator('[data-testid="status-student-1"]')).toContainText('Виконано')
})

// tests/e2e/billing.spec.ts
test('should block access to /groups when subscription inactive', async ({ page }) => {
  // login as teacher with status = 'expired' (seeded)
  await page.goto('/groups')
  await expect(page).toHaveURL('/billing')
})
```

Прибрано повністю: `tests/e2e/student/*` (dashboard, homework submission),
`teacher/payments.spec.ts` у старому сенсі (заміна на `billing.spec.ts`),
матеріали/сповіщення e2e.

## CI Integration

`.github/workflows/test.yml` — без змін по структурі (unit + coverage,
e2e з `playwright install --with-deps`).
