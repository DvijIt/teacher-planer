# API Endpoints Specification

## Overview

Більшість читання/запису йде напряму з клієнта через Supabase (RLS-захищено).
Nuxt server routes потрібні лише там, де треба service-role доступ або підписані
запити до WayForPay.

## Architecture

```mermaid
flowchart LR
    Client[Nuxt App]
    NuxtAPI[Nuxt Server API]
    Supabase[(Supabase: Postgres + Auth)]
    WayForPay[WayForPay]

    Client --> Supabase
    Client --> NuxtAPI
    NuxtAPI --> Supabase
    WayForPay --> NuxtAPI
```

Немає Supabase Edge Functions — вебхук WayForPay обробляється в
`server/api/subscriptions/webhook.post.ts` (service-role клієнт уже є в Nuxt-сервері,
Deno-рантайм більше нічого не обслуговує).

## Directory Structure

```
server/
├── api/
│   ├── subscriptions/
│   │   ├── create.post.ts    # ініціює платіж за підписку
│   │   ├── verify.post.ts    # перевірка статусу платежу
│   │   └── webhook.post.ts   # WayForPay callback
│   └── schedule/
│       └── generate.post.ts  # розкладення повторюваних lessons
├── middleware/
│   └── auth.ts
└── utils/
    ├── supabase.ts
    └── wayforpay.ts
```

## server/utils/supabase.ts

Без змін по механіці відносно попередньої версії: service-role клієнт для
Nuxt-серверу (обходить RLS) + `getServerUser(event)` для верифікації Bearer-токена.

## server/utils/wayforpay.ts

Без змін по механіці (`createWayForPaySignature`, `generateOrderReference`,
`createPaymentRequest`, `verifyWebhookSignature`) — WayForPay API однаковий
незалежно від того, хто мерчант. Різниця у виклику: тепер завжди один
`merchantAccount`/`merchantSecretKey` з `runtimeConfig` (env), а не з
`teachers.wayforpay_merchant_*`.

## Endpoints

### POST /api/subscriptions/create

```typescript
import type { CreateSubscriptionPaymentPayload } from '~/types'

export default defineEventHandler(async (event) => {
  const user = await getServerUser(event)
  if (!user) throw createError({ statusCode: 401, message: 'Unauthorized' })

  const { plan } = await readBody<CreateSubscriptionPaymentPayload>(event)
  const config = useRuntimeConfig()
  const supabase = useServerSupabase(event)

  const { data: subscription } = await supabase
    .from('subscriptions')
    .select('id')
    .eq('teacher_id', user.id)
    .single()

  if (!subscription) throw createError({ statusCode: 404, message: 'Subscription not found' })

  const amount = plan === 'yearly'
    ? Number(config.subscriptionPriceYearly)
    : Number(config.subscriptionPriceMonthly)

  const orderReference = generateOrderReference()

  const { data: payment, error } = await supabase
    .from('subscription_payments')
    .insert({
      teacher_id: user.id,
      subscription_id: subscription.id,
      plan,
      amount,
      wayforpay_order_reference: orderReference,
      status: 'pending',
    })
    .select()
    .single()

  if (error) throw createError({ statusCode: 500, message: 'Failed to create payment' })

  const paymentRequest = createPaymentRequest(
    {
      merchantAccount: config.wayforpayMerchantAccount,
      merchantSecretKey: config.wayforpaySecretKey,
      merchantDomainName: config.public.appUrl,
    },
    {
      orderReference,
      amount,
      productName: plan === 'yearly' ? 'Підписка Teacher Planner (рік)' : 'Підписка Teacher Planner (місяць)',
      clientEmail: user.email,
      returnUrl: `${config.public.appUrl}/billing/result`,
      serviceUrl: `${config.public.appUrl}/api/subscriptions/webhook`,
    }
  )

  return { payment_id: payment.id, wayforpay_data: paymentRequest }
})
```

### POST /api/subscriptions/webhook

```typescript
export default defineEventHandler(async (event) => {
  const payload = await readBody(event)
  const supabase = useServerSupabase(event)
  const config = useRuntimeConfig()

  const { data: payment, error: paymentError } = await supabase
    .from('subscription_payments')
    .select('*')
    .eq('wayforpay_order_reference', payload.orderReference)
    .single()

  if (paymentError || !payment) {
    throw createError({ statusCode: 404, message: 'Payment not found' })
  }

  const isValid = verifyWebhookSignature(payload, config.wayforpaySecretKey)
  if (!isValid) throw createError({ statusCode: 400, message: 'Invalid signature' })

  const status = payload.transactionStatus === 'Approved' ? 'completed' : 'failed'

  await supabase
    .from('subscription_payments')
    .update({
      status,
      wayforpay_transaction_status: payload.transactionStatus,
      wayforpay_response: payload,
      paid_at: status === 'completed' ? new Date().toISOString() : null,
    })
    .eq('id', payment.id)

  if (status === 'completed') {
    const now = new Date()
    const periodMonths = payment.plan === 'yearly' ? 12 : 1
    const periodEnd = new Date(now)
    periodEnd.setMonth(periodEnd.getMonth() + periodMonths)

    await supabase
      .from('subscriptions')
      .update({
        status: 'active',
        plan: payment.plan,
        current_period_start: now.toISOString(),
        current_period_end: periodEnd.toISOString(),
        wayforpay_order_reference: payload.orderReference,
      })
      .eq('id', payment.subscription_id)
  }

  // WayForPay вимагає підписану accept-відповідь
  return createWebhookAcceptResponse(payload.orderReference, config.wayforpaySecretKey)
})
```

### POST /api/subscriptions/verify

```typescript
export default defineEventHandler(async (event) => {
  const user = await getServerUser(event)
  if (!user) throw createError({ statusCode: 401, message: 'Unauthorized' })

  const { order_reference } = await readBody<{ order_reference: string }>(event)
  const supabase = useServerSupabase(event)

  const { data: payment, error } = await supabase
    .from('subscription_payments')
    .select('status, paid_at')
    .eq('wayforpay_order_reference', order_reference)
    .eq('teacher_id', user.id)
    .single()

  if (error || !payment) throw createError({ statusCode: 404, message: 'Payment not found' })

  return { status: payment.status, paid_at: payment.paid_at }
})
```

### POST /api/schedule/generate

Логіка розкладення `recurrence` (`daily`/`weekly`/`biweekly`/`monthly`) у серію
`lessons` з `parent_lesson_id` — без змін по алгоритму відносно попередньої версії
(`getNextOccurrence`, цикл до `recurrence_end_date`), лише поля перейменовані
(`schedule_id` → `lesson_id`, працює з таблицею `lessons` замість `schedules`).

## API Response Format

Без змін: `{ data, error: null }` / `{ data: null, error: { code, message, details? } }`,
пагінація `{ data: [...], pagination: {...} }`.

## Error Codes

| Code | Опис |
|------|------|
| `UNAUTHORIZED` | Відсутній/невалідний токен |
| `FORBIDDEN` | Немає прав (чужий teacher_id) |
| `NOT_FOUND` | Ресурс не знайдено |
| `VALIDATION_ERROR` | Невалідні дані |
| `SUBSCRIPTION_INACTIVE` | Підписка неактивна — доступ заблоковано |
| `PAYMENT_FAILED` | Платіж не пройшов |
| `INTERNAL_ERROR` | Помилка сервера |

Прибрано з попередньої версії: усі endpoints `notifications/*`, `telegram/*`,
`admin/*` (немає адмін-панелі в MVP), а також маркетплейс-специфічні поля в payload'ах
(package_id, group pricing тощо).
