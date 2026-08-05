# Project Structure Specification

## Overview

Повна структура файлів Teacher Planner на Nuxt 4 + Supabase + TanStack Query. Одна
роль (вчитель), без окремого кабінету учня — див. `specs/architecture.md`.

## Root Directory

```
teacher-planer/
├── .env                          # Environment variables (not in git)
├── .env.example                  # Example env file
├── .gitignore
├── nuxt.config.ts
├── package.json
├── tsconfig.json
├── components.json               # shadcn-vue config
├── CLAUDE.md
├── README.md
│
├── app/                          # Nuxt app directory
├── server/                       # Server routes & utils
├── types/                        # TypeScript types
├── public/                       # Static assets
├── specs/                        # Specification files
├── tests/                        # Tests
└── supabase/                     # Migrations (без Edge Functions)
```

## App Directory (`/app`)

```
app/
├── app.vue
├── error.vue
│
├── assets/
│   └── css/
│       └── tailwind.css
│
├── components/
│   ├── ui/                       # shadcn-vue (auto-generated)
│   │
│   ├── layout/
│   │   ├── AppHeader.vue
│   │   ├── AppSidebar.vue
│   │   └── UserMenu.vue
│   │
│   ├── auth/
│   │   ├── LoginForm.vue
│   │   └── RegisterForm.vue
│   │
│   ├── groups/
│   │   ├── GroupCard.vue
│   │   ├── GroupForm.vue         # create/edit modal
│   │   ├── GroupList.vue
│   │   └── GroupStudentsTab.vue  # список учнів групи + баланс занять
│   │
│   ├── students/
│   │   ├── StudentForm.vue       # create/edit modal
│   │   ├── StudentCard.vue
│   │   └── StudentBalanceEditor.vue  # редагування lessons_balance
│   │
│   ├── schedule/
│   │   ├── ScheduleCalendar.vue  # власний тижневий/місячний grid (date-fns + VueUse)
│   │   ├── LessonForm.vue        # create/edit модал (тема, час, повторення)
│   │   └── LessonDetailPopover.vue
│   │
│   ├── homework/
│   │   ├── HomeworkForm.vue      # create modal (група або учень)
│   │   ├── HomeworkList.vue
│   │   └── HomeworkStatusMatrix.vue  # таблиця учень × статус
│   │
│   ├── billing/
│   │   ├── PlanSelector.vue      # monthly/yearly
│   │   ├── SubscriptionStatusCard.vue
│   │   └── PaymentHistoryTable.vue
│   │
│   └── shared/
│       ├── Pagination.vue
│       ├── EmptyState.vue
│       ├── LoadingState.vue
│       ├── ErrorState.vue
│       └── ConfirmDialog.vue
│
├── composables/                  # див. specs/04-composables-structure.md
│   ├── queries/
│   ├── mutations/
│   ├── auth/
│   └── shared/
│
├── layouts/
│   ├── default.vue               # кабінет (sidebar)
│   ├── auth.vue                  # /auth/*
│   └── minimal.vue               # /billing/result
│
├── middleware/
│   ├── auth.ts                   # вимагає сесію
│   ├── subscription.ts           # вимагає активну підписку
│   └── guest.ts                  # не пускає залогінених на /auth/*
│
├── pages/
│   ├── index.vue                 # публічний лендінг
│   │
│   ├── auth/
│   │   ├── login.vue
│   │   ├── register.vue
│   │   ├── callback.vue
│   │   ├── forgot-password.vue
│   │   ├── reset-password.vue
│   │   └── check-email.vue
│   │
│   ├── dashboard.vue
│   │
│   ├── groups/
│   │   ├── index.vue
│   │   ├── new.vue
│   │   └── [id].vue              # tabs: учні, розклад, ДЗ, оплати
│   │
│   ├── students/
│   │   ├── index.vue
│   │   └── [id].vue
│   │
│   ├── schedule/
│   │   └── index.vue
│   │
│   ├── homework/
│   │   ├── index.vue
│   │   └── [id].vue              # матриця статусів
│   │
│   ├── billing/
│   │   ├── index.vue             # план, статус, історія платежів
│   │   └── result.vue            # повернення з WayForPay
│   │
│   └── settings/
│       └── index.vue             # профіль вчителя
│
├── plugins/
│   ├── 01.nuxt-query.ts
│   ├── 02.auth.ts
│   └── wayforpay.client.ts
│
└── lib/
    └── utils.ts                  # cn() тощо
```

## Types Directory (`/types`)

```
types/
├── index.ts
├── supabase.ts                   # auto-generated
├── enums.ts
├── domain.ts                     # Row/Insert/Update
├── extended.ts                   # типи з relations
├── api.ts
├── forms.ts                      # Zod-схеми
├── wayforpay.ts
└── errors.ts
```

## Server Directory (`/server`)

```
server/
├── api/
│   ├── subscriptions/
│   │   ├── create.post.ts        # ініціює платіж за підписку
│   │   ├── verify.post.ts        # перевірка статусу
│   │   └── webhook.post.ts       # WayForPay callback (був Edge Function)
│   └── schedule/
│       └── generate.post.ts      # генерація повторюваних lessons
│
├── middleware/
│   └── auth.ts
│
└── utils/
    ├── supabase.ts               # service-role клієнт
    └── wayforpay.ts
```

> Немає `supabase/functions/*` — вебхук живе в Nuxt server route, бо там уже є
> service-role клієнт і не лишилось інших причин тримати Deno Edge Functions
> (Telegram-бот і cron-нагадування прибрані разом з фічею сповіщень).

## Supabase Directory (`/supabase`)

```
supabase/
├── config.toml
└── migrations/
    ├── 001_extensions_and_enums.sql
    ├── 002_tables.sql
    ├── 003_triggers_and_functions.sql
    ├── 004_rls_policies.sql
    └── 005_grants.sql
```

Без `storage`-політик і бакетів — файлове сховище не використовується в MVP.

## Tests Directory (`/tests`)

```
tests/
├── unit/
│   └── composables/
├── components/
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

## Environment Variables

```env
# .env.example

# Supabase
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_KEY=eyJhbGciOi...
SUPABASE_SERVICE_KEY=eyJhbGciOi...

# App
NUXT_PUBLIC_APP_URL=http://localhost:3000
NUXT_PUBLIC_ENVIRONMENT=development

# WayForPay (платформа — один мерчант, не per-вчитель)
WAYFORPAY_MERCHANT_ACCOUNT=
WAYFORPAY_MERCHANT_SECRET=

# Ціни підписки (копійки/гривні — узгодити з product)
SUBSCRIPTION_PRICE_MONTHLY=299
SUBSCRIPTION_PRICE_YEARLY=2990
```

Прибрано: `WAYFORPAY_PLATFORM_MERCHANT`/`SECRET` (перейменовано в
`WAYFORPAY_MERCHANT_*`, бо тепер це єдиний мерчант, не "платформний" на противагу
per-teacher), `TELEGRAM_BOT_TOKEN`/`USERNAME`, `SENTRY_DSN` (лишається опційним, не
обов'язковим), `SERVICE_KEY` (був потрібен для внутрішнього `/api/notifications/send` —
прибрано разом зі сповіщеннями).

## Package.json Scripts

Без змін відносно поточних (`dev`, `build`, `preview`, `postinstall`,
`supabase:start/stop`, `db:push`, `db:types`). Додати за потреби:

```json
{
  "scripts": {
    "test": "vitest",
    "test:e2e": "playwright test",
    "lint": "eslint .",
    "typecheck": "nuxt typecheck"
  }
}
```

## File Creation Order (для реалізації)

1. `types/supabase.ts` (після застосування міграцій) → `enums.ts` → `domain.ts` →
   `extended.ts` → `index.ts`
2. `supabase/migrations/*` (schema → RLS)
3. `server/utils/supabase.ts`, `server/utils/wayforpay.ts`
4. Auth: `composables/auth/*`, `middleware/auth.ts`, `middleware/guest.ts`,
   `layouts/auth.vue`, `pages/auth/*`
5. Subscription gate: `middleware/subscription.ts`, `server/api/subscriptions/*`,
   `pages/billing/*`
6. Groups/Students: composables → компоненти → сторінки
7. Schedule: `ScheduleCalendar.vue` (найскладніший кастомний компонент) →
   composables → сторінка
8. Homework: composables → `HomeworkStatusMatrix.vue` → сторінки
9. Dashboard, Settings — останні (агрегують дані з решти доменів)
