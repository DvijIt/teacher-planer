# Teacher Planner

SaaS-інструмент для репетиторів/вчителів: групи, учні, розклад занять, домашні
завдання (проста позначка статусу), ручний облік оплачених занять. **Немає окремого
кабінету для учнів** — учні лише записи в базі, з якими працює вчитель. Кожен
вчитель реєструється окремо (multi-tenant) і бачить тільки свої дані. Доступ до
кабінету залежить від активної SaaS-підписки (місяць/рік, оплата через WayForPay).

Повний опис архітектури, доменної моделі, RLS та roadmap — у `specs/architecture.md`.
Детальні специфікації по областях — `specs/01-*.md` … `specs/12-*.md`
(база даних, типи, auth, composables, API, оплата підписки, помилки, тестування,
деплой, задачі).

## Стек

Nuxt 4 · Supabase (Auth + Postgres, без Realtime/Storage/Edge Functions) ·
TanStack Query (`@peterbud/nuxt-query`) · shadcn-nuxt/reka-ui · Tailwind ·
VeeValidate + Zod · `date-fns` · WayForPay (тільки для SaaS-підписки).

## Доменна модель (коротко)

`teachers` (1:1 з `auth.users`) → `subscriptions`/`subscription_payments`
(SaaS-білінг) · `students`, `groups`, `group_students` (M:N, `lessons_balance`
редагується вручну) · `lessons` (розклад — групові й індивідуальні заняття в одній
таблиці, `group_id` XOR `student_id`) · `homework` + `homework_statuses` (статус per
учень, навіть для індивідуального ДЗ).

Два незалежні фінансові контури — не плутати:
1. **Підписка на платформу** — вчитель платить нам (WayForPay, один мерчант).
2. **Облік оплат за уроки** — вчитель вручну веде кількість оплачених/залишених
   занять учня. Жодної інтеграції з платіжним гейтвеєм для цього немає.

## Конвенції

- **Роути — flat**, без `/teacher/*`/`/student/*`: `/dashboard`, `/groups`,
  `/students`, `/schedule`, `/homework`, `/billing`, `/settings`.
- **Middleware**: `auth.ts` (сесія) → `subscription.ts` (активна підписка,
  виняток — `/billing/*`) → `guest.ts` (не пускає залогінених на `/auth/*`).
- **Дані**: читання/запис здебільшого напряму з клієнта через Supabase (RLS =
  `teacher_id = auth.uid()`). Nuxt `server/api/*` — тільки коли потрібен
  service-role доступ або підписані запити до WayForPay.
- **Composables**: `composables/queries/*` (TanStack `useQuery`, ключі — через
  `queryKeys` factory в `composables/queries/keys.ts`), `composables/mutations/*`
  (`useMutation` + `invalidateQueries`), `composables/auth/*`, `composables/shared/*`.
- **Форми**: VeeValidate + Zod-схеми з `types/forms.ts`.
- Без Realtime, Storage, Telegram, множинних ролей — якщо здається, що вони
  потрібні, спершу звірся зі `specs/architecture.md` §9 (roadmap), можливо це
  Фаза 2/3, а не MVP.

## Команди

```bash
npm run dev              # dev-сервер
npm run build
npm run supabase:start   # локальний Supabase
npm run db:push          # застосувати міграції (--local для локальної БД)
npm run db:types         # згенерувати types/supabase.ts
```
