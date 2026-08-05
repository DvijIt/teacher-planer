# Deployment Checklist

## Overview

Чекліст для деплою Teacher Planner у production. Без Telegram-бота, без Edge
Functions, без Storage-бакетів — інфраструктура помітно простіша за попередню
маркетплейс-версію.

## Infrastructure

### Supabase Project Setup

- [ ] Створити Supabase проєкт (Production), регіон найближчий до користувачів
- [ ] Зберегти credentials: `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
      `SUPABASE_SERVICE_ROLE_KEY`

### Database Migration

```bash
supabase link --project-ref <project-id>
supabase db push
```

- [ ] Виконати міграції з `specs/01-database-schema.md`
      (`001_extensions_and_enums.sql` → `005_grants.sql`)
- [ ] Перевірити створення таблиць і тригерів (`handle_new_user`,
      `create_homework_statuses_for_group`)
- [ ] Перевірити RLS-політики на всіх таблицях
- [ ] Перевірити GRANT'и з `005_grants.sql` (`anon`/`authenticated`/
      `service_role` на схему `public`) — без них PostgREST повертає `42501`

### Supabase Auth Configuration

Dashboard → Authentication → Settings:

- [ ] **Site URL**: `https://your-domain.com`
- [ ] **Redirect URLs**: `/auth/callback`, `/auth/reset-password`
- [ ] Email templates (українською)
- [ ] SMTP (якщо власний)

Немає кроків Realtime-публікації, Edge Functions деплою, Storage-бакетів —
жодні з них не використовуються.

## Hosting Setup (Vercel)

```bash
vercel --prod
```

- [ ] Підключити Git-репозиторій, налаштувати Environment Variables, домен

### Environment Variables

```
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_KEY=eyJhbGciOi...
SUPABASE_SERVICE_KEY=eyJhbGciOi...

NUXT_PUBLIC_APP_URL=https://your-domain.com
NUXT_PUBLIC_ENVIRONMENT=production

WAYFORPAY_MERCHANT_ACCOUNT=xxx
WAYFORPAY_MERCHANT_SECRET=xxx
SUBSCRIPTION_PRICE_MONTHLY=299
SUBSCRIPTION_PRICE_YEARLY=2990

SENTRY_DSN=https://xxx@sentry.io/xxx   # опційно
```

Прибрано: `WAYFORPAY_PLATFORM_MERCHANT/SECRET` (перейменовано, тепер єдиний
мерчант), `TELEGRAM_BOT_TOKEN/USERNAME`, `SERVICE_KEY` (був для внутрішнього
notifications endpoint).

## External Services

### WayForPay

- [ ] Зареєструвати Production merchant акаунт **платформи** (один на весь продукт,
      не по вчителю)
- [ ] Налаштувати `serviceUrl` webhook: `https://your-domain.com/api/subscriptions/webhook`
- [ ] Протестувати в sandbox, переключити на production

### Email Service (Optional)

Власний SMTP замість Supabase — SendGrid/Mailgun, SPF/DKIM/DMARC.

### Error Tracking (Sentry, Optional)

- [ ] Sentry-проєкт, DSN в env, alerts.

## Pre-Launch Checklist

### Security

- [ ] RLS-політики на всіх таблицях
- [ ] Видалити тестові дані/credentials
- [ ] CORS налаштування для `/api/subscriptions/webhook`

### Testing

- [ ] Unit + E2E тести проходять
- [ ] Manual testing основних flow:
  - [ ] Реєстрація вчителя → check-email → callback → `/billing`
  - [ ] Оплата підписки (sandbox) → `/billing/result` → доступ до `/dashboard`
  - [ ] Створення групи, додавання учня, редагування `lessons_balance`
  - [ ] Створення заняття (одноразового і з повторенням), тема уроку
  - [ ] Створення ДЗ (групового і індивідуального), зміна статусу

## CI/CD Pipeline

`.github/workflows/deploy.yml` — тест → build → Vercel deploy. Прибрано job
`deploy-functions` (`supabase functions deploy`) — Edge Functions відсутні.

## Post-Launch

### Monitoring

- [ ] Uptime monitoring, Supabase alerts, Sentry alerts, Vercel Analytics

### Backup

- [ ] Point-in-Time Recovery (Supabase Pro), задокументована процедура відновлення

## Rollback Procedure

Vercel rollback (`vercel rollback <url>`), database rollback (`supabase db reset` /
відновлення з backup) — без змін по механіці. Немає кроку "Edge Functions
Rollback" — нічого деплоїти в Deno-рантайм.

## Costs Estimation

| Service | Free Tier | Estimated Monthly |
|---------|-----------|-------------------|
| Supabase | 500MB DB | $0–25 (Pro за потреби) |
| Vercel | 100GB bandwidth | $0–20 |
| WayForPay | Per transaction | ~1.5% + fixed |
| Sentry (optional) | 5K errors | $0–26 |

Помітно дешевше за попередню версію — немає Telegram Bot API-навантаження (не
платне, але й немає), немає Storage/Edge Functions компоненти в рахунку Supabase.

## Quick Commands Reference

```bash
npm run dev
npm run build
npm run preview
npm run test
npm run test:e2e

supabase db push
supabase gen types typescript --local > types/supabase.ts
```
