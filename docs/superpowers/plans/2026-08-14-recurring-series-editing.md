# Редагування повторення заняття — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Дати вчителю змінювати ритм наявної серії так, щоб зайві майбутні заняття зникали, потрібні з'являлися, а минуле й ручні правки лишалися недоторканними.

**Architecture:** Уся арифметика дат виноситься в чисту функцію `occurrences` у `server/utils/recurrence.ts` — вона рахує через `@internationalized/date` у таймзоні вчителя й тестується без бази. Ендпоінт `sync-series` приводить серію у відповідність до її голови: видаляє «чисті» майбутні заняття (`updated_at = created_at`), генерує нові й пропускає дати, де вціліле заняття вже стоїть, що робить операцію ідемпотентною. Клієнт лише показує поля повторення в режимі редагування й після успішного оновлення смикає ендпоінт.

**Tech Stack:** Nuxt 4 (Nitro server routes, H3) · Supabase (service-role клієнт у server/) · `@internationalized/date` · TanStack Query · Vitest

**Spec:** `docs/superpowers/specs/2026-08-14-recurring-series-editing-design.md`

## Global Constraints

- **Мова інтерфейсу — українська.** Повідомлення користувачу українською, точними рядками з плану. Повідомлення в HTTP-помилках (`statusMessage`) — англійською, як у наявному `generate.post.ts`.
- **Стиль коду:** без крапок з комою, одинарні лапки, 2 пробіли (ESLint antfu-конфіг). Перед комітом — `npx eslint <files> --fix`. **Запускати ESLint тільки на своїх файлах, ніколи на теці:** конфіг доданий нещодавно, кодова база його не проходить, і прогін по теці переформатує десятки чужих файлів.
- **Коментарі українською, пояснюють _чому_, не _що_** — як у решті проєкту.
- **Перевірка типів — лише `npx vue-tsc -p .nuxt/tsconfig.app.json --noEmit`.** Голий `npx vue-tsc --noEmit` у цьому репозиторії не перевіряє нічого: друкує порожньо й виходить з кодом 0. Якщо typecheck «зелений» без жодного рядка виводу — запущено не ту команду.
- **База типів уже червона й це не наша робота:** `app/components/ui/chart/*`, `app/components/ui/date-picker/DatePicker.vue`, `app/components/ui/native-select/*`. Критерій приймання — жодної нової помилки у файлах задачі, а не «нуль помилок».
- **Тести:** `npx vitest run <path>` для одного файлу, `npm test` для всього набору. На старті цієї роботи набір зелений: **115 тестів у 8 файлах**.
- **Таймзона в тестах зафіксована як UTC** (`vitest.config.ts`, `env.TZ`). Тому в тестах таймзона **завжди передається явно** (`'Europe/Kyiv'`); жоден тест не покладається на зону рушія.
- **Робоча гілка:** `feat/calendar-lesson-form`. Не перемикати й не створювати гілок.
- **Не чіпати пакет `vue-calendar-core`** (`node_modules/vue-calendar-core` → сусідній репозиторій).

---

## File Structure

| Файл | Відповідальність |
|------|------------------|
| `server/utils/recurrence.ts` (C) | `occurrences` — чиста арифметика повторень у таймзоні |
| `server/utils/__tests__/recurrence.spec.ts` (C) | Тести генератора: ритми, DST, кінець місяця, межі |
| `server/api/schedule/sync-series.post.ts` (C) | Ендпоінт синхронізації серії з авторизацією |
| `server/api/schedule/generate.post.ts` (D) | Видаляється — його замінює `sync-series` |
| `supabase/migrations/006_sync_lesson_series.sql` (C) | SQL-функція: видалення й вставка однією транзакцією |
| `app/utils/lessonDraft.ts` (M) | `recurrence` з `meta`; `defaultRecurrenceEndDate` |
| `app/utils/__tests__/lessonDraft.spec.ts` (M) | Тести на нову поведінку повторення |
| `app/components/schedule/LessonForm.vue` (M) | Показати блок повторення й у режимі редагування |
| `app/components/schedule/LessonCalendar.vue` (M) | Не вирізати recurrence з payload при редагуванні |
| `app/composables/mutations/useUpdateLessonMutation.ts` (M) | Виклик `sync-series` після оновлення |
| `app/composables/mutations/useCreateLessonMutation.ts` (M) | Перейменувати виклик на `sync-series` |

**Порядок задач** іде знизу вгору: чиста функція → ендпоінт → клієнтські чисті функції → компоненти → мутації. Кожна задача лишає репозиторій у стані, що компілюється.

---

### Task 1: Генератор дат повторення

**Files:**
- Create: `server/utils/recurrence.ts`
- Test: `server/utils/__tests__/recurrence.spec.ts`

**Interfaces:**
- Consumes: `LessonRecurrence` з `~~/types` (`'none' | 'daily' | 'weekly' | 'biweekly' | 'monthly'`)
- Produces: `occurrences(params: { startMs: number, recurrence: Exclude<LessonRecurrence, 'none'>, untilMs: number, timeZone: string }): number[]` — відсортований за зростанням список моментів початку **без** самої голови

- [ ] **Step 1: Написати падаючий тест**

Створити `server/utils/__tests__/recurrence.spec.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { occurrences } from '../recurrence'

const TZ = 'Europe/Kyiv'

/** Зручний вигляд для перевірок: локальні дата й час у таймзоні вчителя. */
function local(ms: number, timeZone = TZ): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(ms)).replace(' ', 'T')
}

describe('occurrences', () => {
  it('щодня — крок в одну добу, голова не входить', () => {
    const result = occurrences({
      startMs: Date.parse('2026-06-15T07:00:00.000Z'), // 10:00 Київ
      recurrence: 'daily',
      untilMs: Date.parse('2026-06-19T00:00:00.000Z'),
      timeZone: TZ,
    })

    expect(result.map(ms => local(ms))).toEqual([
      '2026-06-16T10:00',
      '2026-06-17T10:00',
      '2026-06-18T10:00',
    ])
  })

  it('щотижня — крок у сім діб', () => {
    const result = occurrences({
      startMs: Date.parse('2026-06-15T07:00:00.000Z'),
      recurrence: 'weekly',
      untilMs: Date.parse('2026-07-07T00:00:00.000Z'),
      timeZone: TZ,
    })

    expect(result.map(ms => local(ms))).toEqual([
      '2026-06-22T10:00',
      '2026-06-29T10:00',
      '2026-07-06T10:00',
    ])
  })

  it('раз на два тижні — крок у чотирнадцять діб', () => {
    const result = occurrences({
      startMs: Date.parse('2026-06-15T07:00:00.000Z'),
      recurrence: 'biweekly',
      untilMs: Date.parse('2026-07-30T00:00:00.000Z'),
      timeZone: TZ,
    })

    expect(result.map(ms => local(ms))).toEqual([
      '2026-06-29T10:00',
      '2026-07-13T10:00',
      '2026-07-27T10:00',
    ])
  })

  it('щомісяця тримає число, а не 30 діб', () => {
    const result = occurrences({
      startMs: Date.parse('2026-01-15T08:00:00.000Z'), // 10:00 Київ узимку (UTC+2)
      recurrence: 'monthly',
      untilMs: Date.parse('2026-04-20T00:00:00.000Z'),
      timeZone: TZ,
    })

    expect(result.map(ms => local(ms))).toEqual([
      '2026-02-15T10:00',
      '2026-03-15T10:00',
      '2026-04-15T10:00',
    ])
  })

  it('щомісяця притискає 31 число до кінця короткого місяця', () => {
    const result = occurrences({
      startMs: Date.parse('2026-01-31T08:00:00.000Z'), // 10:00 Київ
      recurrence: 'monthly',
      untilMs: Date.parse('2026-04-05T00:00:00.000Z'),
      timeZone: TZ,
    })

    expect(result.map(ms => local(ms))).toEqual([
      '2026-02-28T10:00',
      '2026-03-31T10:00',
    ])
  })

  it('тримає ту саму локальну годину через перехід на зимовий час', () => {
    // Київ переводить годинник назад в останню неділю жовтня (25.10.2026):
    // до переходу UTC+3, після — UTC+2. Локальна година має лишитись 10:00,
    // хоча абсолютний зсув змінюється — саме це ламає Date.setDate.
    const result = occurrences({
      startMs: Date.parse('2026-10-19T07:00:00.000Z'), // 10:00 Київ, UTC+3
      recurrence: 'weekly',
      untilMs: Date.parse('2026-11-10T00:00:00.000Z'),
      timeZone: TZ,
    })

    expect(result.map(ms => local(ms))).toEqual([
      '2026-10-26T10:00',
      '2026-11-02T10:00',
      '2026-11-09T10:00',
    ])
    // після переходу зсув UTC+2, тому в UTC це вже 08:00
    expect(result[0]).toBe(Date.parse('2026-10-26T08:00:00.000Z'))
  })

  it('не включає момент, що дорівнює until', () => {
    const result = occurrences({
      startMs: Date.parse('2026-06-15T07:00:00.000Z'),
      recurrence: 'weekly',
      untilMs: Date.parse('2026-06-22T07:00:00.000Z'),
      timeZone: TZ,
    })

    expect(result).toEqual([])
  })

  it('повертає порожньо, коли until раніше за перше повторення', () => {
    const result = occurrences({
      startMs: Date.parse('2026-06-15T07:00:00.000Z'),
      recurrence: 'weekly',
      untilMs: Date.parse('2026-06-16T00:00:00.000Z'),
      timeZone: TZ,
    })

    expect(result).toEqual([])
  })
})
```

- [ ] **Step 2: Запустити тест — має впасти**

```bash
npx vitest run server/utils/__tests__/recurrence.spec.ts
```

Очікувано: FAIL — `Failed to resolve import "../recurrence"`.

- [ ] **Step 3: Створити `server/utils/recurrence.ts`**

```ts
import type { LessonRecurrence } from '~~/types'
import { fromDate, toCalendarDateTime } from '@internationalized/date'

/** Скільки і чого додавати за крок. Місяць — саме місяць, а не 30 діб. */
const STEP: Record<Exclude<LessonRecurrence, 'none'>, { days?: number, months?: number }> = {
  daily: { days: 1 },
  weekly: { days: 7 },
  biweekly: { days: 14 },
  monthly: { months: 1 },
}

/**
 * Моменти початку повторюваних занять — без самої голови серії.
 *
 * Рахує в календарі таймзони вчителя, а не в абсолютних мілісекундах:
 * `startMs + 7 * 24 * 60 * 60 * 1000` зсуває заняття на годину в добу переходу
 * на зимовий чи літній час, бо доба переходу має 23 або 25 годин. Вчитель
 * очікує «щотижня о 10:00», а не «щотижня рівно через 168 годин».
 *
 * `until` не включається: серія діє до цієї миті, не разом із нею.
 */
export function occurrences(params: {
  startMs: number
  recurrence: Exclude<LessonRecurrence, 'none'>
  untilMs: number
  timeZone: string
}): number[] {
  const { startMs, recurrence, untilMs, timeZone } = params
  const step = STEP[recurrence]
  const start = toCalendarDateTime(fromDate(new Date(startMs), timeZone))
  const result: number[] = []

  // Кожне повторення рахується від ПОЧАТКОВОЇ дати, а не від попереднього.
  // Накопичувальне додавання втрачає якір числа: 31 січня + місяць = 28 лютого
  // (притискання коректне), але 28 лютого + місяць = 28 березня, і серія
  // назавжди з'їжджає на 28-ме. Від початку ж 31 січня + 2 місяці = 31 березня
  for (let index = 1; ; index++) {
    const current = start.add({
      days: (step.days ?? 0) * index,
      months: (step.months ?? 0) * index,
    })
    const ms = current.toDate(timeZone).getTime()
    if (ms >= untilMs)
      break
    result.push(ms)
  }

  return result
}
```

- [ ] **Step 4: Запустити тест — має пройти**

```bash
npx vitest run server/utils/__tests__/recurrence.spec.ts
```

Очікувано: PASS, 8 тестів.

Якщо падає тест про перехід на зимовий час — переконайся, що додавання йде над `CalendarDateTime` (календарна арифметика без зсуву), а перетворення в мілісекунди робиться через `.toDate(timeZone)` **після** додавання. Якщо додавати над `ZonedDateTime`, зсув зафіксується на старому значенні.

Якщо падає тест про кінець місяця — звір, що використовується `.add({ months: 1 })`, а не ручна арифметика над числом місяця.

- [ ] **Step 5: Закомітити**

```bash
npx eslint server/utils/recurrence.ts server/utils/__tests__/recurrence.spec.ts --fix
git add server/utils/recurrence.ts server/utils/__tests__/recurrence.spec.ts
git commit -m "$(cat <<'EOF'
feat(schedule): add timezone-aware recurrence generator

Арифметика повторень переїжджає з Date.setDate на календарні операції
@internationalized/date у таймзоні вчителя. Це виправляє два дефекти:
monthly рахувався як 30 діб (31 січня їхало на 2 березня), а тижневий
крок зсувався на годину в добу переходу на зимовий час.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 2: Ендпоінт синхронізації серії

**Files:**
- Create: `server/api/schedule/sync-series.post.ts`
- Delete: `server/api/schedule/generate.post.ts`

**Interfaces:**
- Consumes: `occurrences` (Task 1); `useServerSupabase`, `getServerUser` з `server/utils/supabase.ts`
- Produces: `POST /api/schedule/sync-series`, тіло `{ lesson_id: string }`, відповідь `{ created: number, deleted: number, kept: number }`

Тестів у цій задачі немає: ендпоінт ходить у базу, а в проєкті немає інфраструктури для інтеграційних серверних тестів і заводити її заради однієї задачі — окрема робота. Уся арифметика вже покрита в Task 1; решта перевіряється сценаріями ручного прогону в Task 7.

- [ ] **Step 1: Створити `server/api/schedule/sync-series.post.ts`**

```ts
import type { Lesson } from '~~/types'
import { parseDate } from '@internationalized/date'
import { occurrences } from '../../utils/recurrence'
import { getServerUser, useServerSupabase } from '../../utils/supabase'

const YEAR_MS = 365 * 24 * 60 * 60 * 1000

export default defineEventHandler(async (event) => {
  const { lesson_id } = await readBody<{ lesson_id?: string }>(event)

  if (!lesson_id)
    throw createError({ statusCode: 400, statusMessage: 'lesson_id required' })

  // useServerSupabase ходить із service-role ключем і обходить RLS, тож
  // власника треба перевіряти руками — інакше будь-хто, знаючи UUID, зміг би
  // перебудувати (і повидаляти) чужий розклад
  const user = await getServerUser(event)
  if (!user)
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })

  const supabase = useServerSupabase(event)

  const { data: head, error: headError } = await supabase
    .from('lessons')
    .select('*')
    .eq('id', lesson_id)
    .maybeSingle<Lesson>()

  if (headError)
    throw headError
  if (!head)
    throw createError({ statusCode: 404, statusMessage: 'Lesson not found' })
  if (head.teacher_id !== user.id)
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })

  const { data: teacher, error: teacherError } = await supabase
    .from('teachers')
    .select('timezone')
    .eq('id', head.teacher_id)
    .single()

  if (teacherError)
    throw teacherError

  const timeZone = teacher.timezone
  const nowIso = new Date().toISOString()

  // Діти серії, що ще попереду. `updated_at = created_at` означає «його ніхто
  // не редагував»: тригер update_lessons_updated_at піднімає updated_at на
  // будь-який UPDATE, а скасування — це теж UPDATE, тож скасовані заняття
  // самі собою потрапляють у недоторканні
  const { data: future, error: futureError } = await supabase
    .from('lessons')
    .select('id, start_time, created_at, updated_at')
    .eq('parent_lesson_id', head.id)
    .gt('start_time', nowIso)

  if (futureError)
    throw futureError

  const disposable = (future ?? []).filter(row => row.updated_at === row.created_at)
  const kept = (future ?? []).filter(row => row.updated_at !== row.created_at)

  if (disposable.length > 0) {
    const { error: deleteError } = await supabase
      .from('lessons')
      .delete()
      .in('id', disposable.map(row => row.id))

    if (deleteError)
      throw deleteError
  }

  if (head.recurrence === 'none') {
    return { created: 0, deleted: disposable.length, kept: kept.length }
  }

  const startMs = Date.parse(head.start_time)
  const durationMs = Date.parse(head.end_time) - startMs
  // Межа рахується в зоні вчителя: `recurrence_end_date` — це календарна дата
  // без часу, і серія має діяти всю цю добу. UTC-північ тут відрізала б
  // останнє повторення у вечірніх занять або прихопила б зайве наступної доби
  const untilMs = head.recurrence_end_date
    ? parseDate(head.recurrence_end_date).add({ days: 1 }).toDate(timeZone).getTime()
    : startMs + YEAR_MS

  // Миті, на яких уже стоїть вціліле заняття серії. Без цього поруч зі
  // скасованим заняттям 20-го числа виріс би новий дублікат на те саме число,
  // і кожне повторне збереження множило б серію
  const taken = new Set(kept.map(row => Date.parse(row.start_time)))

  const nowMs = Date.parse(nowIso)

  const rows = occurrences({ startMs, recurrence: head.recurrence, untilMs, timeZone })
    // Межа `ms > nowMs` — не оптимізація, а суть фічі. `occurrences` рахує від
    // старту голови, а голова усталеної серії лежить у минулому: без цієї межі
    // кожен виклик вставляв би заново всю вже проведену історію серії, бо
    // `taken` знає лише про майбутні заняття
    .filter(ms => ms > nowMs && !taken.has(ms))
    .map(ms => ({
      teacher_id: head.teacher_id,
      group_id: head.group_id,
      student_id: head.student_id,
      title: head.title,
      start_time: new Date(ms).toISOString(),
      end_time: new Date(ms + durationMs).toISOString(),
      location: head.location,
      is_online: head.is_online,
      recurrence: 'none' as const,
      parent_lesson_id: head.id,
      is_cancelled: false,
    }))

  if (rows.length > 0) {
    // Помилка вставки більше не ковтається console.error-ом, як у старому
    // generate: серія має або зійтися, або запит має чесно впасти
    const { error: insertError } = await supabase.from('lessons').insert(rows)
    if (insertError)
      throw insertError
  }

  return { created: rows.length, deleted: disposable.length, kept: kept.length }
})
```

- [ ] **Step 2: Видалити старий ендпоінт**

Спершу переконатися, що на нього більше ніхто не посилається, крім мутацій, які лагодить Task 6:

```bash
grep -rn "schedule/generate" app server
```

Очікувано: єдине входження — `app/composables/mutations/useCreateLessonMutation.ts`. Потім:

```bash
git rm server/api/schedule/generate.post.ts
```

- [ ] **Step 3: Перевірити типи**

```bash
npx vue-tsc -p .nuxt/tsconfig.app.json --noEmit 2>&1 | grep -E "^server/"
```

Очікувано: нічого. Якщо Supabase-типи скаржаться на `maybeSingle<Lesson>()`, прибери дженерик — `maybeSingle()` і так виводить тип рядка з `Database`.

- [ ] **Step 4: Прогнати тести**

```bash
npm test
```

Очікувано: 123 passing (115 на старті + 8 із Task 1).

- [ ] **Step 5: Закомітити**

```bash
npx eslint server/api/schedule/sync-series.post.ts --fix
git add server/api/schedule/sync-series.post.ts server/api/schedule/generate.post.ts
git commit -m "$(cat <<'EOF'
feat(schedule): replace generate endpoint with idempotent sync-series

Ендпоінт приводить серію у відповідність до голови: видаляє чисті
майбутні заняття, генерує нові за новим ритмом і пропускає дати, де вже
стоїть вціліле заняття. Повторний виклик нічого не змінює.

Додано перевірку власника: useServerSupabase ходить із service-role
ключем повз RLS, а старий generate брав lesson_id із тіла запиту й не
перевіряв нічого — сторонній міг засмітити чужий розклад, а з видаленням
міг би його й знищити.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 3: Атомарна перебудова через функцію в БД

**Files:**
- Create: `supabase/migrations/006_sync_lesson_series.sql`
- Modify: `server/api/schedule/sync-series.post.ts`

**Interfaces:**
- Consumes: `occurrences` (Task 1); ендпоінт із Task 2
- Produces: SQL-функція `public.sync_lesson_series(p_lesson_id uuid, p_occurrences timestamptz[])`, що повертає рядок `(created int, deleted int, kept int)`

**Навіщо:** зараз ендпоінт робить видалення й вставку двома окремими запитами. Якщо видалення пройшло, а вставка впала, у вчителя лишається серія з видаленим майбутнім і нічим натомість — тихо втрачені заняття. Обидві операції переїжджають в одну транзакцію Postgres.

Арифметика дат лишається в TypeScript: у функцію передається вже готовий список моментів. Так `occurrences` і його вісім тестів лишаються єдиним місцем, де живе логіка ритмів, а SQL відповідає лише за атомарність.

- [ ] **Step 1: Написати міграцію**

Створити `supabase/migrations/006_sync_lesson_series.sql`:

```sql
-- Перебудова серії занять однією транзакцією.
--
-- Видалення й вставка мусять бути неподільними: якщо між ними станеться збій,
-- у вчителя зникає майбутнє серії й нічим не заміщується. Дати рахує клієнт
-- (server/utils/recurrence.ts) — сюди приходить готовий список, щоб логіка
-- ритмів лишалась в одному місці з її тестами.
--
-- Функція навмисно НЕ security definer: виклик іде або з service-role ключа
-- (ендпоінт, який уже перевірив власника), або від імені вчителя, і тоді RLS
-- на lessons сама не дасть зачепити чужу серію.
create or replace function public.sync_lesson_series(
  p_lesson_id uuid,
  p_occurrences timestamptz[]
)
returns table (created int, deleted int, kept int)
language plpgsql
as $$
declare
  v_head public.lessons%rowtype;
  v_deleted int := 0;
  v_created int := 0;
  v_kept int := 0;
begin
  -- for update: паралельний виклик для тієї самої серії чекає, а не змагається
  select * into v_head from public.lessons where id = p_lesson_id for update;

  if not found then
    raise exception 'Lesson % not found', p_lesson_id using errcode = 'no_data_found';
  end if;

  -- updated_at = created_at означає «заняття ніхто не редагував»: тригер
  -- update_lessons_updated_at піднімає updated_at на будь-який UPDATE, а
  -- скасування — це теж UPDATE, тож скасовані заняття тут не зачіпаються
  delete from public.lessons
  where parent_lesson_id = v_head.id
    and start_time > now()
    and updated_at = created_at;

  get diagnostics v_deleted = row_count;

  select count(*) into v_kept
  from public.lessons
  where parent_lesson_id = v_head.id
    and start_time > now();

  insert into public.lessons (
    teacher_id, group_id, student_id, title,
    start_time, end_time, location, is_online,
    recurrence, parent_lesson_id, is_cancelled
  )
  select
    v_head.teacher_id, v_head.group_id, v_head.student_id, v_head.title,
    occ, occ + (v_head.end_time - v_head.start_time),
    v_head.location, v_head.is_online,
    'none', v_head.id, false
  from unnest(p_occurrences) as occ
  where occ > now()
    and not exists (
      select 1 from public.lessons c
      where c.parent_lesson_id = v_head.id
        and c.start_time = occ
    );

  get diagnostics v_created = row_count;

  return query select v_created, v_deleted, v_kept;
end;
$$;
```

Зверни увагу на два запобіжники, що дублюють клієнтські навмисно: `occ > now()` і `not exists` — вони роблять функцію безпечною самі по собі, навіть якщо колись її викличуть з іншого місця зі списком, що містить минуле.

- [ ] **Step 2: Застосувати міграцію локально**

```bash
npm run db:push -- --local
```

Очікувано: міграція `006_sync_lesson_series` застосована без помилок. Якщо локальний Supabase не запущено — `npm run supabase:start` спершу.

- [ ] **Step 3: Перегенерувати типи**

```bash
npm run db:types
```

Це додасть `sync_lesson_series` у `Functions` в `types/supabase.ts`. Файл згенерований — не правь його руками.

- [ ] **Step 4: Перевести ендпоінт на rpc**

У `server/api/schedule/sync-series.post.ts` замінити весь блок від читання майбутніх занять до фінального `return` (тобто всі запити `future`/`delete`/`insert` і підрахунки) на обчислення дат і один виклик:

```ts
  const startMs = Date.parse(head.start_time)
  const untilMs = head.recurrence_end_date
    ? parseDate(head.recurrence_end_date).add({ days: 1 }).toDate(timeZone).getTime()
    : startMs + YEAR_MS

  // Для 'none' список порожній — функція тоді лише видалить чисті майбутні
  // заняття, що й означає «серію вимкнули»
  const moments = head.recurrence === 'none'
    ? []
    : occurrences({ startMs, recurrence: head.recurrence, untilMs, timeZone })

  const { data, error } = await supabase.rpc('sync_lesson_series', {
    p_lesson_id: head.id,
    p_occurrences: moments.map(ms => new Date(ms).toISOString()),
  })

  if (error)
    throw error

  const result = Array.isArray(data) ? data[0] : data

  return {
    created: result?.created ?? 0,
    deleted: result?.deleted ?? 0,
    kept: result?.kept ?? 0,
  }
```

Читання голови, перевірки 400/401/403/404 і читання `teachers.timezone` лишаються без змін — вони мають бути **до** виклику. Змінна `nowIso` більше не потрібна: часову межу тепер визначає `now()` всередині транзакції, що точніше за клієнтський час.

- [ ] **Step 5: Перевірити типи й тести**

```bash
npx vue-tsc -p .nuxt/tsconfig.app.json --noEmit 2>&1 | grep "^server/"
npm test
```

Очікувано: перша команда не друкує нічого; тести — 123 passing, без змін.

Якщо `supabase.rpc('sync_lesson_series', ...)` не типізується — це означає, що крок 3 не виконано або не підхопився: перегенеруй типи, не приводь виклик до `any`.

- [ ] **Step 6: Закомітити**

```bash
npx eslint server/api/schedule/sync-series.post.ts --fix
git add supabase/migrations/006_sync_lesson_series.sql server/api/schedule/sync-series.post.ts types/supabase.ts
git commit -m "$(cat <<'EOF'
fix(schedule): rebuild the series atomically in a single transaction

Видалення й вставка йшли двома окремими запитами: збій між ними лишав
серію з видаленим майбутнім і нічим натомість. Обидві операції переїхали
в SQL-функцію. Арифметика дат лишилась у TypeScript — у функцію
передається готовий список моментів.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 4: Повторення в значеннях форми

**Files:**
- Modify: `app/utils/lessonDraft.ts`
- Test: `app/utils/__tests__/lessonDraft.spec.ts`

**Interfaces:**
- Consumes: `LessonFormValues`, `LessonWithTarget`, `LessonRecurrence` з `~~/types`
- Produces:
  - `defaultRecurrenceEndDate(startMs: number, recurrence: LessonRecurrence | null | undefined, timeZone: string): string | null` — `null` для `'none'`/відсутнього, інакше `YYYY-MM-DD` рівно через рік від початку
  - `draftToFormValues` тепер віддає `recurrence` і `recurrence_end_date` з `draft.meta`

- [ ] **Step 1: Написати падаючі тести**

Додати в `app/utils/__tests__/lessonDraft.spec.ts`. Імпорт зверху файлу замінити на:

```ts
import { defaultRecurrenceEndDate, draftToFormValues } from '../lessonDraft'
```

Додати в кінець файлу:

```ts
describe('draftToFormValues — повторення', () => {
  it('бере ритм із meta, а не вважає його завжди відсутнім', () => {
    const values = draftToFormValues(
      makeDraft({
        id: 'lesson-1',
        meta: {
          group_id: 'group-1',
          recurrence: 'weekly',
          recurrence_end_date: '2026-09-01',
        } as LessonWithTarget,
      }),
      TZ,
    )

    expect(values.recurrence).toBe('weekly')
    expect(values.recurrence_end_date).toBe('2026-09-01')
  })

  it('підставляє рік для серії, у якої в базі немає дати завершення', () => {
    // Схема вимагає recurrence_end_date, коли ритм не «none», а сервер
    // дозволяв null і мовчки дефолтив рік. Без підстановки така серія
    // відкривалася б із порожнім обов'язковим полем і не давала б зберегти.
    const values = draftToFormValues(
      makeDraft({
        id: 'lesson-1',
        meta: {
          group_id: 'group-1',
          recurrence: 'weekly',
          recurrence_end_date: null,
        } as LessonWithTarget,
      }),
      TZ,
    )

    expect(values.recurrence).toBe('weekly')
    expect(values.recurrence_end_date).toBe('2027-06-15')
  })

  it('лишає повторення вимкненим для драфта без meta', () => {
    const values = draftToFormValues(makeDraft(), TZ)

    expect(values.recurrence).toBe('none')
    expect(values.recurrence_end_date).toBeNull()
  })
})

describe('defaultRecurrenceEndDate', () => {
  const startMs = Date.parse('2026-06-15T07:00:00.000Z') // 10:00 Київ

  it('повертає null, коли повторення немає', () => {
    expect(defaultRecurrenceEndDate(startMs, 'none', TZ)).toBeNull()
    expect(defaultRecurrenceEndDate(startMs, null, TZ)).toBeNull()
    expect(defaultRecurrenceEndDate(startMs, undefined, TZ)).toBeNull()
  })

  it('повертає дату через рік у таймзоні вчителя', () => {
    expect(defaultRecurrenceEndDate(startMs, 'weekly', TZ)).toBe('2027-06-15')
  })

  it('рахує дату в заданій таймзоні, а не в зоні рушія', () => {
    // 22:30 UTC — це вже наступна доба в Києві, тож рік від «16 червня»,
    // а не від «15 червня»
    const lateMs = Date.parse('2026-06-15T22:30:00.000Z')

    expect(defaultRecurrenceEndDate(lateMs, 'weekly', TZ)).toBe('2027-06-16')
  })
})
```

- [ ] **Step 2: Запустити тести — мають впасти**

```bash
npx vitest run app/utils/__tests__/lessonDraft.spec.ts
```

Очікувано: FAIL — `defaultRecurrenceEndDate is not a function`, і тести на ритм падають, бо зараз він захардкоджений як `'none'`.

- [ ] **Step 3: Оновити `app/utils/lessonDraft.ts`**

Додати імпорт зверху:

```ts
import type { LessonFormValues, LessonRecurrence, LessonWithTarget } from '~~/types'
import { fromDate, toCalendarDate } from '@internationalized/date'
```

Додати функцію перед `draftToFormValues`:

```ts
/**
 * Дата, до якої серія фактично діє, коли її не задали явно.
 *
 * Повторює те, що підставляє сервер (`sync-series`), щоб форма показувала
 * вчителю справжню межу серії, а не порожнє обов'язкове поле.
 */
export function defaultRecurrenceEndDate(
  startMs: number,
  recurrence: LessonRecurrence | null | undefined,
  timeZone: string,
): string | null {
  if (!recurrence || recurrence === 'none')
    return null

  return toCalendarDate(fromDate(new Date(startMs), timeZone)).add({ years: 1 }).toString()
}
```

Замінити два останні поля в об'єкті, що повертає `draftToFormValues`:

```ts
    recurrence: lesson?.recurrence ?? 'none',
    recurrence_end_date: lesson?.recurrence_end_date
      ?? defaultRecurrenceEndDate(draft.startMs, lesson?.recurrence, timeZone),
```

- [ ] **Step 4: Запустити тести — мають пройти**

```bash
npx vitest run app/utils/__tests__/lessonDraft.spec.ts
```

Очікувано: PASS, 13 тестів (7 наявних + 6 нових).

- [ ] **Step 5: Закомітити**

```bash
npx eslint app/utils/lessonDraft.ts app/utils/__tests__/lessonDraft.spec.ts --fix
git add app/utils/lessonDraft.ts app/utils/__tests__/lessonDraft.spec.ts
git commit -m "$(cat <<'EOF'
feat(schedule): carry recurrence from the lesson into form values

Ритм більше не захардкоджений як «none» — він береться з meta, а серії
без дати завершення форма підставляє ту саму межу «рік від початку», яку
підставляє сервер, щоб обов'язкове поле не лишалося порожнім.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 5: Поля повторення в режимі редагування

**Files:**
- Modify: `app/components/schedule/LessonForm.vue`
- Modify: `app/components/schedule/LessonCalendar.vue`

**Interfaces:**
- Consumes: `draftToFormValues` (Task 4)
- Produces: форма показує повторення в обох режимах; `onSubmit` більше не вирізає поля повторення з payload

- [ ] **Step 1: Показати блок повторення завжди**

У `app/components/schedule/LessonForm.vue` рядок 264 відкриває обгортку блоку повторення:

```vue
    <template v-if="mode === 'create'">
```

Прибрати цей рядок і відповідний закривальний `</template>` (останній перед `</form>`), лишивши вміст — обидва `FormField`, `recurrence` і `recurrence_end_date` — на місці, зменшивши відступ на один рівень.

Проп `mode` при цьому лишається: `CalendarLessonSheet` передає його, а тексти заголовка й кнопок від нього залежать. Якщо після правки `mode` більше ніде в компоненті не вживається, **не видаляй його** — він частина контракту, який використовує шторка.

- [ ] **Step 2: Перестати вирізати повторення з payload**

У `app/components/schedule/LessonCalendar.vue`, у гілці редагування `onSubmit`, замінити:

```ts
  if (id) {
    const { recurrence: _recurrence, recurrence_end_date: _recurrenceEndDate, ...fields } = values
    await updateLesson.mutateAsync({ id, ...fields })
  }
```

на:

```ts
  if (id)
    await updateLesson.mutateAsync({ id, ...values })
```

Вирізання існувало рівно тому, що поля були приховані: схема все одно віддавала їх зі значеннями за замовчуванням, і збереження стирало ритм серії. Тепер поля видимі, значення справжні, і payload має доїжджати цілим.

- [ ] **Step 3: Перевірити типи й тести**

```bash
npx vue-tsc -p .nuxt/tsconfig.app.json --noEmit 2>&1 | grep -E "LessonForm|LessonCalendar"
npm test
```

Очікувано: перша команда не друкує нічого; тести — 129 passing.

- [ ] **Step 4: Закомітити**

```bash
npx eslint app/components/schedule/LessonForm.vue app/components/schedule/LessonCalendar.vue --fix
git add app/components/schedule/LessonForm.vue app/components/schedule/LessonCalendar.vue
git commit -m "$(cat <<'EOF'
feat(schedule): allow editing recurrence of an existing lesson

Блок повторення показується і в режимі редагування, а payload більше не
вирізає ці поля. Вирізання було вимушеним обходом того, що приховані
поля все одно доїжджали до БД і стирали ритм серії.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 6: Виклик синхронізації з мутацій

**Files:**
- Modify: `app/composables/mutations/useUpdateLessonMutation.ts`
- Modify: `app/composables/mutations/useCreateLessonMutation.ts`

**Interfaces:**
- Consumes: `POST /api/schedule/sync-series` (Task 2)
- Produces: обидві мутації синхронізують серію після успішного запису

- [ ] **Step 1: Перевести створення на новий ендпоінт**

У `app/composables/mutations/useCreateLessonMutation.ts` замінити шлях і повідомлення в блоці повторення:

```ts
      if (payload.recurrence !== 'none') {
        // Заняття вже в БД: окреме повідомлення, щоб користувач не тиснув
        // «зберегти» вдруге й не отримав дубль.
        await $fetch('/api/schedule/sync-series', {
          method: 'POST',
          body: { lesson_id: data.id },
        }).catch((err) => {
          console.error('Series sync failed:', err)
          throw new Error('Заняття створено, але серію не згенеровано')
        })
      }
```

- [ ] **Step 2: Додати синхронізацію в оновлення**

У `app/composables/mutations/useUpdateLessonMutation.ts`, у `mutationFn`, після успішного `update` і перед `return data`:

```ts
      // Синхронізуємо щоразу, коли payload несе recurrence, — включно з
      // 'none'. Вимкнення повторення теж потребує перебудови: без виклику
      // чисті майбутні заняття серії лишились би в розкладі назавжди.
      if (fields.recurrence !== undefined) {
        await $fetch('/api/schedule/sync-series', {
          method: 'POST',
          body: { lesson_id: id },
        }).catch((err) => {
          console.error('Series sync failed:', err)
          throw new Error('Заняття збережено, але серію не перебудовано')
        })
      }
```

Оптимістичний патч кешу лишається як є — він відображає зміну самої голови. Дочірні заняття з'являються й зникають після `onSettled`; вгадувати склад серії на клієнті так само марно, як і при створенні.

- [ ] **Step 3: Перевірити типи й тести**

```bash
npx vue-tsc -p .nuxt/tsconfig.app.json --noEmit 2>&1 | grep -E "LessonMutation"
npm test
```

Очікувано: перша команда не друкує нічого; тести — 129 passing.

- [ ] **Step 4: Переконатися, що старого шляху не лишилось**

```bash
grep -rn "schedule/generate" app server
```

Очікувано: нічого.

- [ ] **Step 5: Закомітити**

```bash
npx eslint app/composables/mutations/useCreateLessonMutation.ts app/composables/mutations/useUpdateLessonMutation.ts --fix
git add app/composables/mutations/useCreateLessonMutation.ts app/composables/mutations/useUpdateLessonMutation.ts
git commit -m "$(cat <<'EOF'
feat(schedule): sync the series after creating or updating a lesson

Оновлення смикає sync-series щоразу, коли payload несе recurrence —
включно з 'none', бо вимкнення повторення теж потребує перебудови.
Часткова невдача має власне повідомлення: голова вже збережена.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 7: Наскрізна перевірка

**Files:** без змін коду (за винятком точкових виправлень, якщо щось спливе)

- [ ] **Step 1: Прогнати автоматичні перевірки**

```bash
npm test
npx vue-tsc -p .nuxt/tsconfig.app.json --noEmit 2>&1 | grep -E "^app/|^types/|^server/" | sed 's/(.*//' | sort -u
```

Очікувано: 129 passing; друга команда друкує **тільки** чотири базові області (`ui/chart`, `ui/date-picker`, `ui/native-select`).

- [ ] **Step 2: Ручний прогін**

Потрібна сесія вчителя й хоча б одна група. Кожен пункт перевіряти окремо, звіряючи розклад у сітці до і після.

1. **Скорочення ритму.** Створити серію «щодня» на два тижні вперед. Відкрити голову, змінити на «щотижня», зберегти. Зайві майбутні заняття зникли, лишились тижневі; заняття в минулому не змінились.
2. **Ущільнення ритму.** Та сама серія: «щотижня» → «щодня». Проміжні заняття з'явились.
3. **Скасоване не воскресає й не двоїться.** Скасувати одне майбутнє заняття серії. Змінити ритм. Скасоване лишилось скасованим, і дубліката на його дату не з'явилось.
4. **Перенесене лишається перенесеним.** Перетягнути одне майбутнє заняття серії на іншу годину. Змінити ритм. Перенесене лишилось на новій годині.
5. **Час голови веде серію.** Змінити час голови й ритм одночасно. Майбутні заняття стали на новий час.
6. **Вимкнення серії.** Змінити ритм на «Немає». Усі чисті майбутні зникли; скасовані й перенесені лишились.
7. **Ідемпотентність.** Зберегти двічі поспіль, нічого не змінюючи. Другий раз кількість занять не змінилась.
8. **Серія без дати завершення.** Знайти або зробити заняття з `recurrence <> 'none'` і `recurrence_end_date IS NULL`, відкрити на редагування: поле «Повторювати до» заповнене датою через рік, збереження проходить без помилок валідації.
9. **Чужа серія недосяжна.** З іншого акаунта (або через `curl` без заголовка `Authorization`) звернутись до `/api/schedule/sync-series` з `lesson_id` чужого заняття. Очікувано 401 без сесії й 403 з чужою — і жодних змін у розкладі власника.

- [ ] **Step 3: Закомітити виправлення, якщо були**

```bash
git add -A
git commit -m "$(cat <<'EOF'
fix(schedule): address issues found during end-to-end verification

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
EOF
)"
```

Якщо виправлень не було — кроку немає, задача закривається без коміту.

---

## Мапа «вимога спеки → задача»

| Розділ спеки | Закривається |
|--------------|--------------|
| §3 ознака «чистого» заняття | Task 2 (фільтр `updated_at === created_at`) |
| §4 алгоритм перебудови | Task 2, атомарність — Task 3 |
| §5.1 генератор дат, `monthly`, DST | Task 1 |
| §5.2 ендпоінт, авторизація, 401/403/404 | Task 2 |
| §6.1 `recurrence` з meta, `defaultRecurrenceEndDate` | Task 4 |
| §6.2 видимі поля повторення | Task 5 |
| §6.3 payload не вирізає повторення | Task 5 |
| §6.4 виклик sync із мутації | Task 6 |
| §7 повідомлення про частковий успіх | Task 6 |
| §8 тести чистих функцій | Tasks 1, 4 |
| §9 сценарії ручної перевірки | Task 7 |
