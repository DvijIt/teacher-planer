# Задачі по реалізації Teacher Planner

Роадмап відповідає фазам зі `specs/architecture.md` §9. Детальний покроковий план
міграції наявного коду (що видалити/переписати файл за файлом) — окремий документ,
створюється через `writing-plans` skill.

## Фаза 1: MVP

### [ ] 1.1 Схема БД і типи
> **Файли:** `supabase/migrations/*`, `types/*`

- [ ] Міграції: extensions/enums → tables → triggers/functions → RLS
      (`specs/01-database-schema.md`)
- [ ] Прибрати старі бакети/Storage-policy, Edge Functions
- [ ] Згенерувати `types/supabase.ts`, оновити `enums.ts`/`domain.ts`/`extended.ts`

### [ ] 1.2 Auth + Subscription Gate
> **Файли:** `app/pages/auth/*`, `app/middleware/*`, `app/composables/auth/*`

- [ ] Спростити `useAuth`: без role, з `subscriptionStatus`, `redirectAfterAuth()`
- [ ] `middleware/subscription.ts` (новий)
- [ ] Прибрати `middleware/teacher.ts`, `middleware/student.ts`
- [ ] Оновити редіректи в `register.vue`, `callback.vue`, `reset-password.vue`

**Composables:** `useAuth`, `useProfile`

---

### [ ] 1.3 Students CRUD
> **Файли:** `app/pages/students/index.vue`, `app/pages/students/[id].vue`

- [ ] Список учнів: таблиця (ім'я, телефон, групи, баланс), пошук, фільтр
      "показати архівні"
- [ ] Створити/редагувати учня (модал, `StudentForm.vue`)
- [ ] Картка учня: контакти, примітки, групи, розклад, ДЗ, `individual_lessons_balance`
- [ ] Архівувати учня (замість видалення)

**Composables:** `useStudentsQuery`, `useStudentDetailQuery`,
`useCreateStudentMutation`, `useUpdateStudentMutation`, `useArchiveStudentMutation`

---

### [ ] 1.4 Groups CRUD
> **Файли:** `app/pages/groups/index.vue`, `app/pages/groups/[id].vue`

- [ ] Список груп: картки/таблиця, фільтр по статусу (активна/архівна)
- [ ] Створити/редагувати групу (`GroupForm.vue`, колір для календаря)
- [ ] Деталі групи, tabs: **Учні** (додати/прибрати, `lessons_balance` per учень),
      **Розклад**, **ДЗ**

**Composables:** `useGroupsQuery`, `useGroupDetailQuery`, `useCreateGroupMutation`,
`useUpdateGroupMutation`, `useArchiveGroupMutation`, `useAddStudentToGroupMutation`,
`useRemoveStudentFromGroupMutation`

---

### [ ] 1.5 Облік оплат за уроки
> **Файли:** `app/components/students/StudentBalanceEditor.vue`

- [ ] Інлайн-редактор балансу (в картці учня і в tab "Учні" групи): +/- кнопки або
      прямий ввід числа
- [ ] Візуальний індикатор боргу (баланс ≤ 0 → червоний badge)

**Composables:** `useUpdateLessonsBalanceMutation`

---

### [ ] 1.6 Schedule (розклад)
> **Файл:** `app/pages/schedule/index.vue`

- [ ] `ScheduleCalendar.vue` — власний тижневий/місячний grid на `date-fns` +
      `@vueuse/core` (без FullCalendar)
- [ ] Фільтр по групі/учню
- [ ] Створити заняття: модал (група/учень, час, тема, локація, повторення)
- [ ] Редагувати/скасувати заняття
- [ ] Розкладення повторень через `POST /api/schedule/generate`

**Composables:** `useScheduleQuery`, `useCreateLessonMutation`,
`useUpdateLessonMutation`, `useCancelLessonMutation`

---

### [ ] 1.7 Homework (ДЗ)
> **Файли:** `app/pages/homework/index.vue`, `app/pages/homework/[id].vue`

- [ ] Список ДЗ: таблиця (назва, група/учень, дедлайн, статистика done/total)
- [ ] Створити ДЗ (модал: група або учень, назва, опис, дедлайн)
- [ ] Деталі ДЗ: `HomeworkStatusMatrix.vue` — таблиця учень × статус (select),
      примітка

**Composables:** `useHomeworkQuery`, `useHomeworkDetailQuery`,
`useCreateHomeworkMutation`, `useUpdateHomeworkStatusMutation`

---

### [ ] 1.8 Підписка (Billing)
> **Файли:** `app/pages/billing/index.vue`, `app/pages/billing/result.vue`,
> `server/api/subscriptions/*`

- [ ] `server/api/subscriptions/create.post.ts`, `webhook.post.ts`, `verify.post.ts`
- [ ] `PlanSelector.vue`, `SubscriptionStatusCard.vue`, `PaymentHistoryTable.vue`
- [ ] Банер попередження за 7 днів до кінця періоду

**Composables:** `useSubscriptionQuery`, `useSubscriptionPaymentsQuery`,
`useCreateSubscriptionPaymentMutation`

---

### [ ] 1.9 Dashboard
> **Файл:** `app/pages/dashboard.vue`

- [ ] Сьогоднішні заняття (список)
- [ ] Учні з боргом (баланс ≤ 0)
- [ ] Непозначене ДЗ (statuses без done)
- [ ] Швидкі дії: створити групу / учня / заняття / ДЗ

**Composables:** `useScheduleQuery`, `useStudentsQuery`, `useHomeworkQuery`

---

## Фаза 2: Розширення

### [ ] 2.1 Ledger оплат за уроки
- [ ] Таблиця `lesson_payments` (дата, сума, кількість занять, примітка)
- [ ] Історія платежів в картці учня/групи замість голого лічильника
- [ ] `lessons_balance` стає обчислюваним (SUM) замість редагованого напряму

### [ ] 2.2 Авто-рекарент підписки
- [ ] Збереження `recToken` при першій оплаті (WayForPay regular payments)
- [ ] Cron/scheduled job для списання перед `current_period_end`

### [ ] 2.3 Dashboard-статистика
- [ ] Графік завантаженості по тижнях
- [ ] Топ боржників

### [ ] 2.4 Drag-and-drop у календарі

---

## Фаза 3: Nice-to-have

- [ ] Аватар вчителя (Supabase Storage, окремий бакет — єдиний use case для
      Storage у продукті)
- [ ] Експорт CSV (учні, оплати)
- [ ] Email-нагадування (без Telegram/realtime)

---

## Пріоритети (Фаза 1)

| Пріоритет | Задача | Блокує |
|-----------|--------|--------|
| 🔴 P0 | 1.1 Схема БД і типи | Все інше |
| 🔴 P0 | 1.2 Auth + Subscription Gate | Все інше |
| 🔴 P0 | 1.3 Students CRUD | 1.4, 1.5 |
| 🔴 P0 | 1.4 Groups CRUD | 1.5, 1.6, 1.7 |
| 🟠 P1 | 1.6 Schedule | — |
| 🟠 P1 | 1.7 Homework | — |
| 🟠 P1 | 1.5 Облік оплат | — |
| 🟡 P2 | 1.8 Billing | Продакшн-запуск (без цього немає монетизації) |
| 🟢 P3 | 1.9 Dashboard | — (агрегує решту, робити останнім) |

## Що видаляється з наявного коду (не переноситься)

`app/pages/student/**`, `app/layouts/student.vue`, `app/middleware/student.ts`,
`app/middleware/teacher.ts`, усі `queries/mutations` під `student/`, усе
materials-related (компоненти/сторінки/composables), `NotificationBell.vue`,
`useNotificationsRealtime.ts`, `useFileUpload.ts`, `supabase/functions/*`,
Storage-міграція, per-teacher WayForPay-поля й "Teacher Payment Settings" сторінка.
