# Архітектура проєкту: Teacher Planner

> Цей документ — канонічний опис архітектури поточного продукту. Він замінює
> `architecture-online-school.md` (застарілий, вихідний прототип-маркетплейс) як джерело
> істини для домену, схеми БД, ролей і фаз розробки. Вихідний бриф користувача лишається
> в `architecture-teacher-planer.md`.

## 1. Контекст і походження

Проєкт стартував як каркас для освітнього маркетплейсу (багато вчителів, учнівський
кабінет, оплата занять через WayForPay, Telegram-сповіщення, матеріали). Продуктове
рішення змінилось: **Teacher Planner — SaaS-інструмент для одного вчителя** (кожен
вчитель реєструється окремо й керує тільки своїми учнями), без окремого кабінету/логіну
для учнів. Учні — це записи в базі даних, а не користувачі системи.

Ключова відмінність від попередньої версії: **два незалежні фінансові контури**, які не
можна плутати:

1. **Підписка на платформу** (SaaS-білінг) — вчитель платить *нам* щомісяця/щороку за
   доступ до кабінету.
2. **Облік оплат за уроки** — вчитель вручну веде облік того, скільки занять оплатив
   *йому* конкретний учень. Це не інтегрований платіжний потік — жодних платежів
   учень→платформа не існує.

---

## 2. Стек технологій

**Без змін відносно поточного `package.json`:**

- Nuxt 4 (SSR/SPA)
- TanStack Query через `@peterbud/nuxt-query`
- Supabase JS client через `@nuxtjs/supabase` (тільки Auth + Postgres, без Realtime)
- shadcn-nuxt (UI на базі shadcn/ui, reka-ui)
- `@vueuse/nuxt`
- Tailwind CSS
- VeeValidate + Zod
- `date-fns`, `@tanstack/vue-table`, `vue-sonner` (toast для фідбеку мутацій)

**Прибираємо повністю:**

- Supabase Realtime (підписки, `postgres_changes`) — не потрібні без сповіщень.
- Supabase Edge Functions (`supabase/functions/*`) — webhook WayForPay переїжджає у Nuxt
  `server/api/`, оскільки серверний Supabase-клієнт із service-role вже є в проєкті;
  окрема Deno-функція більше нічого не обслуговує (Telegram-бот і cron-нагадування
  прибрані).
- Supabase Storage (буцкети `materials`, `homework`, `submissions`, `avatars`) — у MVP
  немає файлів для зберігання.
- `nuxt-icons`, `@tabler/icons-vue` — дублюють `@lucide/vue`; лишаємо тільки lucide.
- `@nuxt/image` — не використовується в проєкті.
- OTP-флоу (`vue-input-otp`, `InputOTP*` компоненти) — немає сценарію з кодами
  підтвердження.

**Нового не додаємо.** Календар розкладу — власний компонент на вже наявних
`date-fns` + `@vueuse/core`, без FullCalendar чи інших важких бібліотек.

---

## 3. Ролі й межі системи

Єдина роль — **вчитель** (`teachers`, 1:1 з `auth.users`). Немає ролей `student`,
`admin`. Учні (`students`) — дочірні записи вчителя, без входу в систему.

Multi-tenant: кожен вчитель бачить і редагує тільки власні дані. Ізоляція — через
`teacher_id` у кожній таблиці + RLS-політики `teacher_id = auth.uid()`.

---

## 4. Доменна модель

### 4.1 Обліковий запис і підписка

**teachers** (1:1 з `auth.users`, PK = `auth.users.id`)
- `id`, `email`
- `first_name`, `last_name`, `phone` (рядок)
- `timezone`, `locale`
- `created_at`, `updated_at`

**subscriptions** (SaaS-білінг платформи)
- `id`, `teacher_id`
- `plan`: enum `monthly | yearly`
- `status`: enum `active | expired | canceled`
- `current_period_start`, `current_period_end` (дата/час)
- `wayforpay_order_reference` (останній платіж, рядок)
- `created_at`, `updated_at`

**subscription_payments** (журнал платежів за підписку — квитанції/аудит)
- `id`, `teacher_id`, `subscription_id`
- `plan`, `amount`, `currency`
- `wayforpay_order_reference`, `wayforpay_transaction_status`, `wayforpay_response` (JSON)
- `status`: enum `pending | completed | failed`
- `paid_at`, `created_at`

### 4.2 Учні та групи

**students** (НЕ пов'язані з `auth.users`)
- `id`, `teacher_id`
- `first_name`, `last_name`
- `phone`, `email` (контактні, не для входу), `parent_contact` (опційно)
- `notes` (текст, довільні примітки вчителя)
- `individual_lessons_balance` (ціле число, баланс оплачених індивідуальних занять —
  застосовується, коли учень займається без прив'язки до групи)
- `is_archived` (замість видалення)
- `created_at`, `updated_at`

**groups**
- `id`, `teacher_id`
- `name`, `subject` (опційно), `description` (опційно)
- `color` (для відображення в календарі)
- `is_archived`
- `created_at`, `updated_at`

**group_students** (M:N — учень може бути в кількох групах)
- `id`, `group_id`, `student_id`
- `joined_at`, `left_at` (nullable), `is_active`
- `lessons_balance` (ціле число, вчитель редагує вручну: скільки занять оплачено й
  лишилось у межах цієї групи)
- unique (`group_id`, `student_id`)

> **Оплата занять — MVP-модель.** `lessons_balance`/`individual_lessons_balance` —
> редаговане вручну число (вчитель тисне +/- або вводить нове значення), без журналу
> історії. Фаза 2 додає ledger-таблицю з датою/сумою кожного запису для аудиту
> ("хто скільки і коли заплатив").

### 4.3 Розклад

**lessons** (об'єднує колишні `schedules` + `lessons` в одну сутність — і для групи, і
для індивідуального заняття)
- `id`, `teacher_id`
- `group_id` **XOR** `student_id` (constraint: рівно одне з двох)
- `title` (тема уроку, опційно — саме поле з вимоги "можна прописувати тему уроку")
- `start_time`, `end_time`
- `location` (адреса/посилання на Zoom-Meet, опційно)
- `is_online` (bool)
- `recurrence`: enum `none | daily | weekly | biweekly | monthly`
- `recurrence_end_date` (nullable), `parent_lesson_id` (self-FK для згенерованих
  повторень)
- `is_cancelled`, `cancelled_at`
- `created_at`, `updated_at`

### 4.4 Домашні завдання

**homework**
- `id`, `teacher_id`
- `group_id` **XOR** `student_id` (рівно одне)
- `title`, `description` (опційно), `due_date` (опційно)
- `created_at`, `updated_at`

**homework_statuses** (завжди по одному рядку на учня — навіть для індивідуального ДЗ,
щоб не розгалужувати логіку)
- `id`, `homework_id`, `student_id`
- `status`: enum `not_done | in_progress | done | needs_review`
- `note` (текстова примітка вчителя, опційно)
- `updated_at`
- unique (`homework_id`, `student_id`)

Коли ДЗ призначається групі — при створенні автоматично генеруються `homework_statuses`
для всіх активних учасників групи (`status = not_done`).

### 4.5 Що прибрано з попередньої моделі

`profiles` (role-enum), `materials`, `notifications`, `telegram_link_codes`,
`payment_packages`, ринкові поля вчителя (`bio`, `headline`, `subjects`, `rating`,
`hourly_rate_*`, `is_accepting_students`, `is_verified`, `wayforpay_merchant_*` —
per-вчитель-мерчант більше не потрібен, є один платформовий), `homework_submissions`
(файли відповіді, `score`, `feedback`, `graded_by`).

---

## 5. RLS-модель

Значно простіша за маркетплейс-версію — немає другої ролі й ланцюжків
group→group_members→profile для доступу учня. Практично на всіх таблицях:

```sql
USING (teacher_id = auth.uid())
```

для `students`, `groups`, `lessons`, `homework`, `subscriptions`,
`subscription_payments`. Для `group_students` і `homework_statuses` — через
join на батьківську таблицю (`group_id`/`homework_id` → перевірка `teacher_id`).

---

## 6. Маршрути (flat, без `/teacher/*` і `/student/*`)

```
/                          — публічна (лендінг/маркетинг)
/auth/login, /auth/register, /auth/forgot-password,
/auth/reset-password, /auth/check-email, /auth/callback  — публічні

/dashboard                 — огляд: сьогоднішні заняття, борги, непроскановане ДЗ
/groups, /groups/[id]      — список груп, деталі (учні/розклад/ДЗ/оплати групи)
/students, /students/[id]  — список учнів, картка учня
/schedule                  — календар (тиждень/місяць), створення/редагування занять
/homework, /homework/[id]  — список ДЗ, матриця статусів по учнях
/billing                   — керування підпискою, історія платежів, кнопка оплати
/billing/result            — повернення з WayForPay
/settings                  — профіль вчителя
```

**Middleware:**
- `auth.ts` — вимагає сесію.
- `subscription.ts` (новий) — блокує кабінет при `status != active`, редірект на
  `/billing`.
- `guest.ts` — не пускає залогінених на `/auth/*`.

Прибрано `teacher.ts`, `student.ts` (нема ролей), увесь `/teachers/*` (публічний
маркетплейс-браузинг вчителів).

---

## 7. Оплата підписки (WayForPay)

Один мерчант-акаунт платформи (env vars `WAYFORPAY_MERCHANT_ACCOUNT`,
`WAYFORPAY_MERCHANT_SECRET`) — на відміну від старої моделі, де кожен вчитель мав
власний мерчант.

**Потік:**
1. Вчитель обирає план на `/billing` → `POST /api/subscriptions/create`.
2. Сервер створює `subscription_payments` (status `pending`) + генерує підписані
   параметри WayForPay.
3. Клієнт відкриває WayForPay (widget або redirect, як у поточній реалізації
   `usePayment`).
4. WayForPay шле callback на `POST /api/subscriptions/webhook` (Nuxt server route,
   service-role Supabase-клієнт, перевірка підпису — логіка ідентична наявній
   `server/utils/wayforpay.ts`).
5. При успіху: `subscription_payments.status = completed`, `subscriptions` продовжується
   на 1 місяць/рік від `current_period_end` (або від "зараз", якщо прострочено).
6. Редірект на `/billing/result`.

**MVP-обмеження:** без автоматичного рекарента. Банер-нагадування за N днів до кінця
періоду; вчитель сам ініціює новий платіж. Авто-рекарент через WayForPay regular
payments API — Фаза 2.

---

## 8. User stories (ключові)

- Як вчитель, я хочу зареєструватися й оплатити підписку, щоб отримати доступ до
  кабінету.
- Як вчитель, я хочу створити групу і додати/прибрати учнів, щоб керувати класом.
- Як вчитель, я хочу проставити кількість оплачених занять учню чи групі, щоб бачити,
  хто має борг.
- Як вчитель, я хочу бачити загальний розклад і розклад по конкретній групі/учню, щоб
  планувати тиждень.
- Як вчитель, я хочу вписати тему уроку в календар, щоб мати історію того, що
  викладалось.
- Як вчитель, я хочу позначити статус ДЗ кожного учня в групі (або індивідуально), щоб
  відстежувати виконання без ручного підрахунку.

---

## 9. Roadmap

**Фаза 1 — MVP**
- Auth (реєстрація/логін/reset) + `subscription`-гейт.
- CRUD груп і учнів, додавання/прибирання учня з групи.
- Розклад: перегляд (загальний / по групі / по учню), створення/редагування/скасування,
  повторення, тема уроку.
- ДЗ: створення (групове/індивідуальне), матриця статусів по учнях.
- Ручний облік оплат (`lessons_balance`).
- Підписка: оплата через WayForPay (без авто-рекарента), сторінка `/billing`.

**Фаза 2 — розширення**
- Ledger оплат за уроки (історія, суми, дати) замість голого лічильника.
- Авто-рекарент підписки (WayForPay regular payments).
- Dashboard-статистика (дохід/борги/завантаженість).
- Drag-and-drop у календарі.

**Фаза 3 — nice-to-have**
- Аватар вчителя (Supabase Storage, окремий бакет).
- Експорт даних (CSV) — учні, оплати.
- Email-нагадування (без Telegram/realtime).

---

## 10. Наступні кроки

1. Переписати `specs/01-database-schema.md` … `specs/12-tasks-roadmap.md` під цю модель
   (видалити `07-realtime-notifications.md`, `08-file-storage.md`).
2. Видалити `specs/architecture-online-school.md` (застарів).
3. Створити кореневий `CLAUDE.md` (стек, доменна модель, конвенції, команди).
4. Перейти до `writing-plans` для покрокового плану міграції коду (видалення
   student-кабінету/матеріалів/сповіщень, нова схема БД, нові composables, нові
   сторінки).
