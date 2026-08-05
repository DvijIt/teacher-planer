# Payment Integration Specification (WayForPay) — SaaS Subscription

## Overview

WayForPay використовується **тільки для одного сценарію**: вчитель платить за
підписку на платформу (місячна/річна). Це принципова відмінність від попередньої
версії, де WayForPay обробляв оплати учень→вчитель через per-teacher merchant
account.

**Облік оплат за уроки (учень→вчитель) не інтегрований з жодним платіжним
гейтвеєм** — це ручний лічильник (`group_students.lessons_balance` /
`students.individual_lessons_balance`), який вчитель редагує сам. Гроші між учнем і
вчителем система не бачить і не обробляє.

## Payment Flow

```mermaid
sequenceDiagram
    participant T as Вчитель
    participant App as Frontend
    participant API as Nuxt API
    participant DB as Supabase
    participant WFP as WayForPay

    T->>App: Обирає план (місяць/рік) на /billing
    App->>API: POST /api/subscriptions/create
    API->>DB: subscription_payments (pending)
    API-->>App: wayforpay_data (підписані параметри)
    App->>WFP: Відкриває WayForPay (widget/redirect)
    T->>WFP: Вводить дані картки
    WFP->>API: POST /api/subscriptions/webhook
    API->>DB: payment.status = completed
    API->>DB: subscriptions.status = active, current_period_end += 1міс/1рік
    API-->>WFP: підписана accept-відповідь
    WFP-->>App: Redirect на /billing/result
    App->>API: POST /api/subscriptions/verify
    App-->>T: "Підписку активовано"
```

## Merchant Configuration

**Один мерчант-акаунт платформи** (env vars, не в БД):

```env
WAYFORPAY_MERCHANT_ACCOUNT=teacher_planner
WAYFORPAY_MERCHANT_SECRET=xxx
SUBSCRIPTION_PRICE_MONTHLY=299
SUBSCRIPTION_PRICE_YEARLY=2990
```

На відміну від попередньої версії — **немає** `teachers.wayforpay_merchant_account`
/`wayforpay_merchant_secret` і сторінки "Налаштування платежів вчителя". Вчитель
нічого не налаштовує щодо прийому платежів — він тільки платить нам.

## Plans

```typescript
interface SubscriptionPlanConfig {
  monthly: { amount: number; periodMonths: 1 }
  yearly: { amount: number; periodMonths: 12 }
}
```

Один тарифний рівень (без Free/Pro-градації в MVP, див. `specs/architecture.md` §9)
— два варіанти оплати (місяць/рік) з однаковим обсягом функціоналу.

## Frontend Implementation

### composables/shared/usePayment.ts

Механіка ідентична попередній реалізації (`isWidgetAvailable`, `openWayForPayWidget`,
`redirectToWayForPay`, fallback при `POPUP_BLOCKED`) — WayForPay JS SDK не залежить
від домену продукту. Змінюється лише payload:

```typescript
import type { CreateSubscriptionPaymentPayload } from '~/types'

type PaymentMethod = 'widget' | 'redirect'

export function usePayment() {
  const toast = useToast()

  function isWidgetAvailable(): boolean {
    return typeof window !== 'undefined' && !!(window as any).Wayforpay
  }

  async function initiateSubscriptionPayment(
    payload: CreateSubscriptionPaymentPayload,
    method: PaymentMethod = 'widget'
  ) {
    try {
      const { data } = await $fetch('/api/subscriptions/create', {
        method: 'POST',
        body: payload,
      })

      if (method === 'widget' && isWidgetAvailable()) {
        openWayForPayWidget(data.wayforpay_data)
      } else {
        redirectToWayForPay(data.wayforpay_data)
      }

      return data.payment_id
    } catch (error: any) {
      toast.error(error.data?.message || 'Помилка створення платежу')
      throw error
    }
  }

  // openWayForPayWidget / redirectToWayForPay / verifyPayment —
  // без змін по реалізації відносно попередньої версії, окрім
  // invalidateQueries(['subscription', ...]) замість ['student', 'payments']

  return { initiateSubscriptionPayment, isWidgetAvailable }
}
```

### plugins/wayforpay.client.ts

Без змін — динамічно підвантажує `https://secure.wayforpay.com/server/pay-widget.js`.

### components/billing/PlanSelector.vue

```vue
<script setup lang="ts">
import type { SubscriptionPlan } from '~/types'

const { initiateSubscriptionPayment } = usePayment()
const isLoading = ref(false)

const plans: { id: SubscriptionPlan; label: string; price: number; hint?: string }[] = [
  { id: 'monthly', label: 'Місячна', price: 299 },
  { id: 'yearly', label: 'Річна', price: 2990, hint: '2 місяці безкоштовно' },
]

async function handleSelect(plan: SubscriptionPlan) {
  isLoading.value = true
  try {
    await initiateSubscriptionPayment({ plan })
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <div class="grid gap-4 md:grid-cols-2">
    <Card v-for="plan in plans" :key="plan.id">
      <CardHeader>
        <CardTitle>{{ plan.label }}</CardTitle>
        <CardDescription v-if="plan.hint">{{ plan.hint }}</CardDescription>
      </CardHeader>
      <CardContent>
        <p class="text-2xl font-bold">{{ plan.price }} ₴</p>
        <Button class="w-full mt-4" :disabled="isLoading" @click="handleSelect(plan.id)">
          Оплатити
        </Button>
      </CardContent>
    </Card>
  </div>
</template>
```

### pages/billing/index.vue

Показує: поточний статус підписки (`SubscriptionStatusCard`), `PlanSelector` (якщо
неактивна/спливає), історію платежів (`PaymentHistoryTable` — з
`useSubscriptionPaymentsQuery`).

### pages/billing/result.vue

Логіка ідентична попередній `pages/payment/result.vue` (polling статусу, стани
loading/success/pending/failed) — заміна `usePayment().verifyPayment` →
`/api/subscriptions/verify`, і фінальний CTA веде на `/dashboard` замість
`/student/dashboard`.

## Webhook Security

Без змін по механіці: HMAC-MD5 підпис запиту й accept-відповіді (`server/utils/wayforpay.ts`
— `verifyWebhookSignature`, `createWebhookAcceptResponse`), секрет тепер один
(платформовий), не по-вчителю.

## Renewal Model (MVP)

- Без авто-рекаренту. `subscriptions.current_period_end` — жорстка дата.
- Банер у кабінеті (наприклад, `SubscriptionStatusCard`) при
  `current_period_end - now < 7 днів`.
- Після спливання — `middleware/subscription.ts` блокує кабінет, редірект на
  `/billing`; дані вчителя (учні/групи/розклад) не видаляються.
- **Фаза 2**: авто-рекарент через WayForPay Regular Payments API (`regularMode`,
  збереження `recToken` при першій оплаті) + cron/scheduled job для списання перед
  `current_period_end`.

## Payment Errors

```typescript
const PAYMENT_ERRORS: Record<string, string> = {
  '1100': 'Недостатньо коштів',
  '1101': 'Картка заблокована',
  '1102': 'Невірний CVV',
  '1103': 'Картка прострочена',
  '1104': 'Перевищено ліміт',
  '4100': 'Транзакцію відхилено банком',
}
```

## Testing (WayForPay Sandbox)

| Card Number | Result |
|------------|--------|
| 4111111111111111 | Success |
| 4111111111111112 | Declined |
| 4111111111111113 | 3DS Required |

Прибрано повністю: `payment_type`/`package_id`/`lesson_id`/`group_id` у payload
платежу, `PaymentButton`/`PackageSelector` для учнів, "Teacher Payment Settings"
сторінка, `Teacher Revenue Dashboard` (агрегація доходів вчителя від учнів — немає
сенсу, бо платежі учнів не проходять через систему).
