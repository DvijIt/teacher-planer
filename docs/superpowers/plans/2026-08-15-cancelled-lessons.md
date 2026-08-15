# Скасовані заняття в календарі та видалення заняття — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Скасовані заняття видно в календарі як скасовані (сірі, закреслені, з підписом), а поряд зі скасуванням з'являється незворотне видалення заняття або цілої серії.

**Architecture:** Прапорець `lessons.is_cancelled` керує кольором події (`slate` замість `blue`) — цього досить, щоб перефарбувати сітку, місяць і поповер, не заносячи домен у календарні компоненти. Домен-специфічний вміст картки й набір дій приходять у календар слотами (`#event-content`, `#actions`), а не новими емітами. Видалення виконує SQL-функція `delete_lesson(p_lesson_id, p_scope)`, яка вміє видалити одне заняття, підвищивши наступне в голову серії, або зняти серію цілком.

**Tech Stack:** Nuxt 4 · Vue 3 `<script setup>` · Supabase (Postgres + RLS) · TanStack Query (`@peterbud/nuxt-query`) · shadcn-nuxt/reka-ui · Tailwind · Vitest (happy-dom) · локальний пакет `vue-calendar-core`.

**Спек:** `docs/superpowers/specs/2026-08-15-cancelled-lessons-design.md`

## Global Constraints

- Мова інтерфейсу й коментарів у коді — українська; коментарі пояснюють «чому», а не «що».
- Пакет `vue-calendar-core` лежить поза репозиторієм (`file:../vue-shadcn-full-calendar/packages/core`) і **не змінюється**. Усі правки календаря — у `app/components/calendar/*`.
- Нові SQL-функції — **не** `security definer`: захист дає RLS `teacher_id = auth.uid()` на `lessons` (як у `sync_lesson_series`).
- Прогін тестів: `npx vitest run <шлях>`; повний прогін — `npm test`. Лінт — `npm run lint`.
- Локальна БД: `npm run supabase:start`, міграції — `npm run db:push:local`, типи — `npm run db:types`.
- Рядок підключення локального Postgres: `postgresql://postgres:postgres@127.0.0.1:54322/postgres`.
- Комітити після кожної задачі; повідомлення — українською, у форматі `type(scope): опис`.

## Файлова структура

**Створюються:**

| Файл | Відповідальність |
| --- | --- |
| `supabase/migrations/007_delete_lesson.sql` | SQL-функція `delete_lesson(p_lesson_id, p_scope)` |
| `app/utils/lessonEvent.ts` | Чисте перетворення заняття в подію календаря (колір, назва, прапорець скасування) |
| `app/utils/__tests__/lessonEvent.spec.ts` | Тести цього перетворення |
| `app/composables/mutations/useDeleteLessonMutation.ts` | Виклик RPC + оптимістичне вилучення з кеша |
| `app/composables/mutations/useRestoreLessonMutation.ts` | Зняття прапорця скасування |
| `app/components/schedule/DeleteLessonDialog.vue` | Підтвердження видалення; для серії — вибір «лише це / вся серія» |

**Змінюються:**

| Файл | Що саме |
| --- | --- |
| `types/forms.ts:118` | Додати `DeleteLessonScope`, `DeleteLessonPayload` |
| `types/supabase.ts` | Перегенерувати після міграції |
| `app/utils/scheduleCache.ts` | Додати чисту `withoutDeletedLessons` |
| `app/utils/__tests__/scheduleCache.spec.ts` | Тести на неї |
| `app/components/calendar/CalendarEventCard.vue` | Проп `readOnly`: без жестів і без ручки тривалості |
| `app/components/calendar/CalendarTimeGridView.vue` | Проп `isEventReadOnly`, прокидання в картку |
| `app/components/calendar/CalendarMonthView.vue` | Слот `#event-content` |
| `app/components/calendar/CalendarRoot.vue` | Прокидання `isEventReadOnly`, слота місяця й слота `#actions` |
| `app/components/calendar/CalendarEventPopover.vue` | Слоти `#badge` і `#actions` із дефолтним вмістом |
| `app/components/schedule/LessonCalendar.vue` | Використання утиліти, слоти вмісту й дій, скасування/відновлення/видалення |
| `app/components/calendar/CalendarLessonSheet.vue` | Три дії у футері замість одного «кошика» |

---

### Task 1: SQL-функція `delete_lesson`

**Files:**
- Create: `supabase/migrations/007_delete_lesson.sql`
- Modify: `types/supabase.ts` (перегенерація)

**Interfaces:**
- Consumes: таблиця `public.lessons` (`parent_lesson_id UUID REFERENCES lessons(id) ON DELETE CASCADE`, `recurrence`, `recurrence_end_date`) з `supabase/migrations/002_tables.sql:125-155`.
- Produces: `public.delete_lesson(p_lesson_id uuid, p_scope text) returns int` — повертає кількість видалених рядків. `p_scope` приймає `'single'` або `'series'`; будь-яке інше значення — виняток `invalid_parameter_value`.

- [ ] **Step 1: Написати міграцію**

Створити `supabase/migrations/007_delete_lesson.sql`:

```sql
-- Видалення заняття однією транзакцією.
--
-- Каскад по parent_lesson_id робить наївний DELETE небезпечним: видалення
-- голови серії мовчки зносить усі її повторення. Тому 'single' спершу
-- підвищує наступне заняття серії в голову і лише потім видаляє стару.
--
-- Функція навмисно НЕ security definer: виклик іде від імені вчителя, і RLS
-- на lessons сама не дасть зачепити чужу серію.
create or replace function public.delete_lesson(
  p_lesson_id uuid,
  p_scope text
)
returns int
language plpgsql
as $$
declare
  v_lesson public.lessons%rowtype;
  v_head_id uuid;
  v_heir public.lessons%rowtype;
  v_deleted int := 0;
begin
  if p_scope not in ('single', 'series') then
    raise exception 'Unknown scope %', p_scope using errcode = 'invalid_parameter_value';
  end if;

  -- for update: паралельне видалення тієї самої серії чекає, а не змагається
  select * into v_lesson from public.lessons where id = p_lesson_id for update;

  if not found then
    raise exception 'Lesson % not found', p_lesson_id using errcode = 'no_data_found';
  end if;

  if p_scope = 'series' then
    -- голова серії — або сам запис, або той, на кого він посилається
    v_head_id := coalesce(v_lesson.parent_lesson_id, v_lesson.id);
    delete from public.lessons where id = v_head_id or parent_lesson_id = v_head_id;
    get diagnostics v_deleted = row_count;
    return v_deleted;
  end if;

  -- Спадкоємець потрібен лише голові серії: у дитини дітей не буває.
  select * into v_heir
  from public.lessons
  where parent_lesson_id = v_lesson.id
  order by start_time
  limit 1;

  if found then
    update public.lessons
    set parent_lesson_id = null,
        recurrence = v_lesson.recurrence,
        recurrence_end_date = v_lesson.recurrence_end_date
    where id = v_heir.id;

    -- решту серії перевішуємо на нову голову ДО видалення старої,
    -- інакше ON DELETE CASCADE забере їх разом із нею
    update public.lessons
    set parent_lesson_id = v_heir.id
    where parent_lesson_id = v_lesson.id;
  end if;

  delete from public.lessons where id = v_lesson.id;
  get diagnostics v_deleted = row_count;

  return v_deleted;
end;
$$;
```

- [ ] **Step 2: Підняти локальну БД і застосувати міграцію**

```bash
npm run supabase:start && npm run db:push:local
```

Очікується: міграція `007_delete_lesson` застосована без помилок.

- [ ] **Step 3: Перевірити підвищення голови серії**

Скрипт створює вчителя, групу, голову серії з двома дітьми і видаляє голову зі `scope = 'single'`. Виконати:

```bash
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -v ON_ERROR_STOP=1 -f /tmp/delete_lesson_check.sql
```

Вміст `/tmp/delete_lesson_check.sql`:

```sql
begin;

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000aa', 'plan@example.com');
insert into public.teachers (id, email, full_name)
  values ('00000000-0000-0000-0000-0000000000aa', 'plan@example.com', 'План');
insert into public.groups (id, teacher_id, name)
  values ('00000000-0000-0000-0000-0000000000bb', '00000000-0000-0000-0000-0000000000aa', 'Група');

insert into public.lessons (id, teacher_id, group_id, start_time, end_time, recurrence, recurrence_end_date)
  values ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000aa',
          '00000000-0000-0000-0000-0000000000bb', now() + interval '1 day', now() + interval '1 day 1 hour',
          'weekly', (now() + interval '60 days')::date);

insert into public.lessons (id, teacher_id, group_id, start_time, end_time, parent_lesson_id)
  values ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000aa',
          '00000000-0000-0000-0000-0000000000bb', now() + interval '8 days', now() + interval '8 days 1 hour',
          '00000000-0000-0000-0000-000000000001'),
         ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000aa',
          '00000000-0000-0000-0000-0000000000bb', now() + interval '15 days', now() + interval '15 days 1 hour',
          '00000000-0000-0000-0000-000000000001');

select public.delete_lesson('00000000-0000-0000-0000-000000000001', 'single') as deleted;

-- очікуємо: 2 заняття лишились, нова голова — 002 з weekly і без батька,
-- а 003 тепер висить на ній
select id, parent_lesson_id, recurrence from public.lessons order by start_time;

select public.delete_lesson('00000000-0000-0000-0000-000000000003', 'series') as deleted_series;

-- очікуємо: 0 рядків
select count(*) as remaining from public.lessons;

rollback;
```

Очікуваний результат: `deleted = 1`; далі два рядки, де `...0002` має `parent_lesson_id = null` і `recurrence = weekly`, а `...0003` має `parent_lesson_id = ...0002`; потім `deleted_series = 2` і `remaining = 0`.

Якщо колонки `teachers.full_name` або `teachers.email` називаються інакше — звірити з `supabase/migrations/002_tables.sql` і виправити вставку; логіка перевірки від цього не залежить.

- [ ] **Step 4: Перегенерувати типи**

```bash
npm run db:types
```

Очікується: у `types/supabase.ts` у секції `Functions` з'явився `delete_lesson: { Args: { p_lesson_id: string; p_scope: string }; Returns: number }`.

- [ ] **Step 5: Коміт**

```bash
git add supabase/migrations/007_delete_lesson.sql types/supabase.ts
git commit -m "feat(schedule): RPC delete_lesson з підвищенням голови серії"
```

---

### Task 2: Перетворення заняття в подію календаря

**Files:**
- Create: `app/utils/lessonEvent.ts`
- Create: `app/utils/__tests__/lessonEvent.spec.ts`
- Modify: `app/components/schedule/LessonCalendar.vue:51-67`

**Interfaces:**
- Consumes: `LessonWithTarget` з `types/extended.ts:28`; `CalendarEvent`, `EventColor` з `vue-calendar-core`.
- Produces:
  - `lessonTitle(lesson: LessonWithTarget): string`
  - `lessonToEvent(lesson: LessonWithTarget): CalendarEvent<LessonWithTarget>`
  - `isCancelledEvent(event: { meta?: LessonWithTarget | null }): boolean`

- [ ] **Step 1: Написати падаючий тест**

Створити `app/utils/__tests__/lessonEvent.spec.ts`:

```ts
import type { LessonWithTarget } from '~~/types'
import { describe, expect, it } from 'vitest'
import { isCancelledEvent, lessonToEvent } from '../lessonEvent'

function makeLesson(overrides: Partial<LessonWithTarget> = {}): LessonWithTarget {
  return {
    id: 'lesson-1',
    teacher_id: 'teacher-1',
    group_id: 'group-1',
    student_id: null,
    title: 'Дроби',
    start_time: '2026-06-15T07:00:00.000Z',
    end_time: '2026-06-15T08:30:00.000Z',
    location: null,
    is_online: true,
    is_cancelled: false,
    cancelled_at: null,
    parent_lesson_id: null,
    recurrence: 'none',
    recurrence_end_date: null,
    created_at: '2026-06-01T00:00:00.000Z',
    updated_at: '2026-06-01T00:00:00.000Z',
    ...overrides,
  } as LessonWithTarget
}

describe('lessonToEvent', () => {
  it('дає активному заняттю синій колір', () => {
    expect(lessonToEvent(makeLesson()).color).toBe('blue')
  })

  it('дає скасованому заняттю сірий колір', () => {
    expect(lessonToEvent(makeLesson({ is_cancelled: true })).color).toBe('slate')
  })

  it('зберігає заняття в meta', () => {
    const lesson = makeLesson({ is_cancelled: true })
    expect(lessonToEvent(lesson).meta).toBe(lesson)
  })

  it('бере назву групи, коли теми немає', () => {
    const lesson = makeLesson({
      title: null,
      group: { id: 'group-1', name: 'Англійська A1', color: '#6366F1' },
    })
    expect(lessonToEvent(lesson).title).toBe('Англійська A1')
  })

  it('бере ім\'я учня для індивідуального заняття без теми', () => {
    const lesson = makeLesson({
      title: null,
      group_id: null,
      student_id: 'student-1',
      student: { id: 'student-1', first_name: 'Іван', last_name: 'Петренко' },
    })
    expect(lessonToEvent(lesson).title).toBe('Іван Петренко')
  })

  it('падає назад на «Заняття», коли нема ні теми, ні цілі', () => {
    expect(lessonToEvent(makeLesson({ title: null })).title).toBe('Заняття')
  })
})

describe('isCancelledEvent', () => {
  it('розрізняє скасовану подію', () => {
    expect(isCancelledEvent({ meta: makeLesson({ is_cancelled: true }) })).toBe(true)
    expect(isCancelledEvent({ meta: makeLesson() })).toBe(false)
  })

  it('не падає на події без meta', () => {
    expect(isCancelledEvent({})).toBe(false)
    expect(isCancelledEvent({ meta: null })).toBe(false)
  })
})
```

- [ ] **Step 2: Прогнати тест і переконатися, що падає**

```bash
npx vitest run app/utils/__tests__/lessonEvent.spec.ts
```

Очікується: FAIL — `Failed to resolve import "../lessonEvent"`.

- [ ] **Step 3: Написати утиліту**

Створити `app/utils/lessonEvent.ts`:

```ts
import type { CalendarEvent, EventColor } from 'vue-calendar-core'
import type { LessonWithTarget } from '~~/types'

/** Підпис заняття в сітці: тема, інакше ціль заняття, інакше загальне слово. */
export function lessonTitle(lesson: LessonWithTarget): string {
  return lesson.title
    ?? lesson.group?.name
    ?? (lesson.student ? `${lesson.student.first_name} ${lesson.student.last_name}` : 'Заняття')
}

/**
 * Заняття → подія календаря.
 *
 * Колір рахується з `is_cancelled`, а не задається зверху: один прапорець
 * перефарбовує і картку в сітці, і смугу місяця, і крапку в поповері, і при
 * цьому потрапляє в список `v-memo` у `CalendarTimeGridView` — тобто картка
 * гарантовано перемальовується на скасування.
 */
export function lessonToEvent(lesson: LessonWithTarget): CalendarEvent<LessonWithTarget> {
  return {
    id: lesson.id,
    title: lessonTitle(lesson),
    start: lesson.start_time,
    end: lesson.end_time,
    allDay: false,
    color: (lesson.is_cancelled ? 'slate' : 'blue') as EventColor,
    location: lesson.location ?? undefined,
    meta: lesson,
  }
}

/** Скасоване заняття читається зі слотів календаря, де є лише подія. */
export function isCancelledEvent(event: { meta?: LessonWithTarget | null }): boolean {
  return Boolean(event.meta?.is_cancelled)
}
```

- [ ] **Step 4: Прогнати тест і переконатися, що проходить**

```bash
npx vitest run app/utils/__tests__/lessonEvent.spec.ts
```

Очікується: PASS, 8 тестів.

- [ ] **Step 5: Підключити утиліту в `LessonCalendar.vue`**

У `app/components/schedule/LessonCalendar.vue` видалити локальну функцію `lessonToEvent` (рядки 54-67) разом із тепер зайвим імпортом типу `EventColor` у рядку 2, і залишити:

```ts
const events = computed<CalendarEvent<LessonWithTarget>[]>(() =>
  (lessons.value ?? []).map(lessonToEvent))
```

`app/utils/*` автоімпортується Nuxt-ом, окремий import не потрібен — звірити з тим, як у цьому ж файлі вже використовується `draftToFormValues` із `app/utils/lessonDraft.ts` (він теж без імпорту).

- [ ] **Step 6: Перевірити типи й лінт**

```bash
npm run type-check && npm run lint
```

Очікується: без помилок.

- [ ] **Step 7: Коміт**

```bash
git add app/utils/lessonEvent.ts app/utils/__tests__/lessonEvent.spec.ts app/components/schedule/LessonCalendar.vue
git commit -m "feat(schedule): скасоване заняття стає сірою подією календаря"
```

---

### Task 3: Мутації видалення й відновлення

**Files:**
- Modify: `types/forms.ts:118`
- Modify: `app/utils/scheduleCache.ts`
- Modify: `app/utils/__tests__/scheduleCache.spec.ts`
- Create: `app/composables/mutations/useDeleteLessonMutation.ts`
- Create: `app/composables/mutations/useRestoreLessonMutation.ts`

**Interfaces:**
- Consumes: `delete_lesson(p_lesson_id, p_scope)` з Task 1; `patchScheduleCaches`, `restoreScheduleCaches`, `matchesScheduleFilters` з `app/utils/scheduleCache.ts`.
- Produces:
  - `type DeleteLessonScope = 'single' | 'series'`
  - `interface DeleteLessonPayload { id: string, scope: DeleteLessonScope, parent_lesson_id?: string | null }`
  - `withoutDeletedLessons(lessons: Lesson[], payload: DeleteLessonPayload): Lesson[]`
  - `useDeleteLessonMutation()` — `mutateAsync(payload: DeleteLessonPayload): Promise<number>`
  - `useRestoreLessonMutation()` — `mutateAsync(lessonId: string): Promise<void>`

- [ ] **Step 1: Додати типи payload**

У `types/forms.ts` після `export type UpdateLessonPayload = { id: string } & Partial<LessonInput>` (рядок 118) додати:

```ts
export type DeleteLessonScope = 'single' | 'series'

/**
 * `parent_lesson_id` потрібен лише для оптимістичного вилучення серії з кеша:
 * на клієнті це єдиний спосіб знайти голову, не ходячи по мережу.
 */
export interface DeleteLessonPayload {
  id: string
  scope: DeleteLessonScope
  parent_lesson_id?: string | null
}
```

- [ ] **Step 2: Написати падаючий тест на `withoutDeletedLessons`**

У кінець `app/utils/__tests__/scheduleCache.spec.ts` додати блок, а в імпорт із `../scheduleCache` (рядки 5-10) дописати `withoutDeletedLessons`:

```ts
describe('withoutDeletedLessons', () => {
  const head = makeLesson({ id: 'head', recurrence: 'weekly' })
  const child = makeLesson({ id: 'child', parent_lesson_id: 'head' })
  const other = makeLesson({ id: 'other' })

  it('прибирає лише вказане заняття у scope single', () => {
    const result = withoutDeletedLessons([head, child, other], { id: 'child', scope: 'single' })
    expect(result.map(l => l.id)).toEqual(['head', 'other'])
  })

  it('лишає дітей живими, коли видаляють саму голову як одне заняття', () => {
    const result = withoutDeletedLessons([head, child, other], { id: 'head', scope: 'single' })
    expect(result.map(l => l.id)).toEqual(['child', 'other'])
  })

  it('прибирає всю серію по голові у scope series', () => {
    const result = withoutDeletedLessons([head, child, other], { id: 'head', scope: 'series' })
    expect(result.map(l => l.id)).toEqual(['other'])
  })

  it('знаходить голову серії по дитині', () => {
    const result = withoutDeletedLessons([head, child, other], {
      id: 'child',
      scope: 'series',
      parent_lesson_id: 'head',
    })
    expect(result.map(l => l.id)).toEqual(['other'])
  })
})
```

- [ ] **Step 3: Прогнати тест і переконатися, що падає**

```bash
npx vitest run app/utils/__tests__/scheduleCache.spec.ts
```

Очікується: FAIL — `withoutDeletedLessons is not a function` (або помилка імпорту).

- [ ] **Step 4: Реалізувати `withoutDeletedLessons`**

У кінець `app/utils/scheduleCache.ts` додати (і дописати `DeleteLessonPayload` до імпорту типів у рядку 2):

```ts
/**
 * Кеш без видалених занять.
 *
 * Для серії рахуємо голову так само, як `delete_lesson` у БД: у дитини вона в
 * `parent_lesson_id`, у голови це вона сама. Інакше оптимістичний кеш і
 * результат RPC розійшлись би, і серія блимала б до інвалідації.
 */
export function withoutDeletedLessons(
  lessons: Lesson[],
  { id, scope, parent_lesson_id }: DeleteLessonPayload,
): Lesson[] {
  if (scope === 'single')
    return lessons.filter(lesson => lesson.id !== id)

  const headId = parent_lesson_id ?? id
  return lessons.filter(lesson => lesson.id !== headId && lesson.parent_lesson_id !== headId)
}
```

- [ ] **Step 5: Прогнати тест і переконатися, що проходить**

```bash
npx vitest run app/utils/__tests__/scheduleCache.spec.ts
```

Очікується: PASS, усі тести файлу.

- [ ] **Step 6: Написати мутацію видалення**

Створити `app/composables/mutations/useDeleteLessonMutation.ts` за зразком `useCancelLessonMutation.ts`:

```ts
import type { DeleteLessonPayload } from '~~/types'
import { queryKeys } from '../queries/keys'

export function useDeleteLessonMutation() {
  const client = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, scope }: DeleteLessonPayload): Promise<number> => {
      // Видалення робить RPC, а не DELETE з клієнта: голову серії не можна
      // прибрати наївно — ON DELETE CASCADE забрав би всі її повторення.
      const { data, error } = await client.rpc('delete_lesson', {
        p_lesson_id: id,
        p_scope: scope,
      })

      if (error)
        throw error

      return data ?? 0
    },

    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.schedule.all })

      const snapshot = patchScheduleCaches(queryClient, lessons =>
        withoutDeletedLessons(lessons, payload))

      return { snapshot }
    },

    onError: (_error, _payload, context) => {
      restoreScheduleCaches(queryClient, context?.snapshot)
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.schedule.all })
    },
  })
}
```

- [ ] **Step 7: Написати мутацію відновлення**

Створити `app/composables/mutations/useRestoreLessonMutation.ts`:

```ts
import { queryKeys } from '../queries/keys'

export function useRestoreLessonMutation() {
  const client = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (lessonId: string): Promise<void> => {
      const { error } = await client
        .from('lessons')
        .update({ is_cancelled: false, cancelled_at: null })
        .eq('id', lessonId)

      if (error)
        throw error
    },

    onMutate: async (lessonId) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.schedule.all })

      // Фільтр за фільтрами кеша обов'язковий і тут: у вкладці без
      // include_cancelled відновлене заняття має, навпаки, з'явитися —
      // а не зникнути, як при скасуванні.
      const snapshot = patchScheduleCaches(queryClient, (lessons, filters) =>
        lessons
          .map(lesson => (lesson.id === lessonId
            ? { ...lesson, is_cancelled: false, cancelled_at: null }
            : lesson))
          .filter(lesson => matchesScheduleFilters(lesson, filters)))

      return { snapshot }
    },

    onError: (_error, _lessonId, context) => {
      restoreScheduleCaches(queryClient, context?.snapshot)
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.schedule.all })
    },
  })
}
```

- [ ] **Step 8: Перевірити типи, лінт і повний прогін тестів**

```bash
npm run type-check && npm run lint && npm test
```

Очікується: без помилок; усі тести проходять.

- [ ] **Step 9: Коміт**

```bash
git add types/forms.ts app/utils/scheduleCache.ts app/utils/__tests__/scheduleCache.spec.ts app/composables/mutations/useDeleteLessonMutation.ts app/composables/mutations/useRestoreLessonMutation.ts
git commit -m "feat(schedule): мутації видалення та відновлення заняття"
```

---

### Task 4: Скасоване заняття не тягнеться

**Files:**
- Modify: `app/components/calendar/CalendarEventCard.vue:6-20,213-221`
- Modify: `app/components/calendar/CalendarTimeGridView.vue:15-23,245-274`
- Modify: `app/components/calendar/CalendarRoot.vue:13-28,270-286`

**Interfaces:**
- Consumes: `NormalizedEvent` з `vue-calendar-core`.
- Produces: проп `isEventReadOnly?: (event: NormalizedEvent<TMeta>) => boolean` на `CalendarRoot` і `CalendarTimeGridView`; проп `readOnly?: boolean` на `CalendarEventCard`.

- [ ] **Step 1: Додати проп `readOnly` в картку**

У `app/components/calendar/CalendarEventCard.vue` дописати проп у `withDefaults(defineProps<{...}>(), {...})`:

```ts
    /** Подія лише для читання: без перетягування й без зміни тривалості. */
    readOnly?: boolean
```

і в дефолти — `readOnly: false`.

- [ ] **Step 2: Заблокувати жести в картці**

У тому ж файлі змінити `onGesture` і умову ручки:

```ts
function onGesture(pointerEvent: PointerEvent, mode: DragMode) {
  if (!root.value || props.readOnly)
    return
  emit('gesture-start', { pointerEvent, segment: props.segment, mode, element: root.value })
}
```

```ts
const canResize = computed(() => !props.segment.continuesAfter && !props.readOnly)
```

- [ ] **Step 3: Прокинути прапорець через `CalendarTimeGridView`**

У `app/components/calendar/CalendarTimeGridView.vue` додати в `defineProps`:

```ts
  /** Які події не можна тягнути. Без пропа тягнуться всі. */
  isEventReadOnly?: (event: NormalizedEvent<TMeta>) => boolean
```

і передати в картку в шаблоні:

```
          :read-only="isEventReadOnly?.(positioned.event) ?? false"
```

Додати результат у `v-memo`, інакше картка не оновиться, коли заняття скасують:

```
            positioned.event.meta,
            isEventReadOnly?.(positioned.event),
```

- [ ] **Step 4: Прокинути прапорець через `CalendarRoot`**

У `app/components/calendar/CalendarRoot.vue` додати в `defineProps` той самий проп із дефолтом `isEventReadOnly: undefined` і передати його в `<CalendarTimeGridView>`:

```
      :is-event-read-only="isEventReadOnly"
```

- [ ] **Step 5: Передати з `LessonCalendar`**

У `app/components/schedule/LessonCalendar.vue` на `<CalendarRoot>` додати:

```
      :is-event-read-only="isCancelledEvent"
```

- [ ] **Step 6: Перевірити типи й лінт**

```bash
npm run type-check && npm run lint
```

Очікується: без помилок.

- [ ] **Step 7: Перевірити руками в браузері**

Запустити застосунок (`npm run dev`), відкрити `/schedule`, скасувати заняття й спробувати його перетягнути та розтягнути за нижній край.

Очікується: картка не рухається, ручки тривалості немає; активне заняття поруч тягнеться як раніше.

- [ ] **Step 8: Коміт**

```bash
git add app/components/calendar/CalendarEventCard.vue app/components/calendar/CalendarTimeGridView.vue app/components/calendar/CalendarRoot.vue app/components/schedule/LessonCalendar.vue
git commit -m "feat(calendar): подія лише для читання не тягнеться"
```

---

### Task 5: Вигляд скасованого заняття в сітці й місяці

**Files:**
- Modify: `app/components/calendar/CalendarMonthView.vue:1-17,181-201`
- Modify: `app/components/calendar/CalendarRoot.vue:259-268`
- Modify: `app/components/schedule/LessonCalendar.vue` (шаблон)

**Interfaces:**
- Consumes: `isCancelledEvent` з Task 2; слот `#event-content` у `CalendarTimeGridView`.
- Produces: слот `#event-content` у `CalendarMonthView` з пропсами `{ event: NormalizedEvent<TMeta>, bar: MonthBar<TMeta>, timeLabel: string, isSpanning: boolean }`, прокинутий через `CalendarRoot` як `#month-event-content`.

- [ ] **Step 1: Додати слот у місячний вид**

У `app/components/calendar/CalendarMonthView.vue` після `defineEmits` додати:

```ts
/** Публічна точка кастомізації вмісту смуги. Дефолт — крапка, назва, час. */
defineSlots<{
  'event-content'?: (props: {
    event: NormalizedEvent<TMeta>
    bar: MonthBar<TMeta>
    timeLabel: string
    isSpanning: boolean
  }) => unknown
}>()
```

Вміст кнопки смуги (`app/components/calendar/CalendarMonthView.vue:196-200`) обгорнути слотом із теперішнім вмістом як дефолтом:

```
          <slot
            name="event-content"
            :event="bar.event"
            :bar="bar"
            :time-label="timeLabel(bar)"
            :is-spanning="isSpanning(bar)"
          >
            <span v-if="!isSpanning(bar)" class="size-1.5 shrink-0 rounded-full bg-current" />
            <span class="truncate font-medium">{{ bar.event.title }}</span>
            <span v-if="!isSpanning(bar)" class="shrink-0 tabular-nums opacity-70">
              {{ timeLabel(bar) }}
            </span>
          </slot>
```

- [ ] **Step 2: Прокинути слот через `CalendarRoot`**

У `defineSlots` компонента `CalendarRoot` додати `'month-event-content'` із тими самими пропсами, а в шаблоні на `<CalendarMonthView>`:

```
      <template v-if="$slots['month-event-content']" #event-content="scope">
        <slot name="month-event-content" v-bind="scope" />
      </template>
```

Імпорт типу `MonthBar` дописати в рядок 2 обох файлів.

- [ ] **Step 3: Намалювати скасоване заняття в `LessonCalendar`**

У шаблоні `<CalendarRoot>` додати обидва слоти:

```
      <template #event-content="{ event, timeLabel, isCompact, timeAttrs }">
        <span
          class="event-card__title min-w-0 truncate font-medium"
          :class="isCancelledEvent(event) ? 'line-through opacity-70' : undefined"
        >{{ event.title }}</span>
        <!-- timeAttrs розкладаємо обов'язково: під час перетягування
             useEventDrag пише час прямо в цей вузол, повз Vue -->
        <span
          v-bind="timeAttrs"
          class="event-card__time min-w-0 truncate opacity-75"
        >{{ isCancelledEvent(event) && !isCompact ? `${timeLabel} · Скасовано` : timeLabel }}</span>
      </template>

      <template #month-event-content="{ event, timeLabel, isSpanning }">
        <span v-if="!isSpanning" class="size-1.5 shrink-0 rounded-full bg-current" />
        <span
          class="truncate font-medium"
          :class="isCancelledEvent(event) ? 'line-through opacity-70' : undefined"
        >{{ event.title }}</span>
        <span v-if="!isSpanning" class="shrink-0 tabular-nums opacity-70">
          {{ isCancelledEvent(event) ? 'Скасовано' : timeLabel }}
        </span>
      </template>
```

Підпис «Скасовано» вбудований у рядок часу, а не окремим бейджем: у тижневій сітці картка на 45 хвилин має близько двох рядків тексту, і третій рядок просто обрізався б.

- [ ] **Step 4: Перевірити типи й лінт**

```bash
npm run type-check && npm run lint
```

Очікується: без помилок.

- [ ] **Step 5: Перевірити руками в браузері**

`npm run dev`, `/schedule`. Скасувати заняття кнопкою «кошик» у поповері (стара поведінка ще на місці).

Очікується: картка стає сірою, назва закреслена, у рядку часу з'являється «· Скасовано». Перемкнути вид на «Місяць» — смуга теж сіра з закресленою назвою й підписом «Скасовано». Перезавантажити сторінку — вигляд зберігається.

- [ ] **Step 6: Коміт**

```bash
git add app/components/calendar/CalendarMonthView.vue app/components/calendar/CalendarRoot.vue app/components/schedule/LessonCalendar.vue
git commit -m "feat(calendar): скасоване заняття видно в сітці й у місяці"
```

---

### Task 6: Дії в поповері — скасувати, відновити, видалити

**Files:**
- Modify: `app/components/calendar/CalendarEventPopover.vue:9-20,74-112`
- Modify: `app/components/calendar/CalendarRoot.vue:44-52,141-158,288-296`
- Modify: `app/components/schedule/LessonCalendar.vue`

**Interfaces:**
- Consumes: `useCancelLessonMutation`, `useRestoreLessonMutation` (Task 3), `isCancelledEvent` (Task 2).
- Produces: слот `#actions` у `CalendarEventPopover` і `CalendarRoot` із пропсами `{ event: NormalizedEvent<TMeta>, edit: () => void, remove: () => void, close: () => void }`; слот `#badge` у `CalendarEventPopover` із пропом `{ event: NormalizedEvent<TMeta> }`.

- [ ] **Step 1: Додати слоти в поповер**

У `app/components/calendar/CalendarEventPopover.vue` після `defineModel` додати:

```ts
defineSlots<{
  'badge'?: (props: { event: NormalizedEvent }) => unknown
  'actions'?: (props: {
    event: NormalizedEvent
    edit: () => void
    remove: () => void
    close: () => void
  }) => unknown
}>()
```

Під заголовком (`<p>` з `dayLabel`) додати слот бейджа:

```
          <slot name="badge" :event="event" />
```

А блок кнопок (рядки 98-112) обгорнути слотом, лишивши теперішні кнопки дефолтом:

```
      <div class="mt-4 flex items-center gap-2">
        <slot
          name="actions"
          :event="event"
          :edit="() => emit('edit', event)"
          :remove="() => emit('remove', event.id)"
          :close="() => (open = false)"
        >
          <Button size="sm" variant="outline" @click="emit('edit', event)">
            <Pencil class="size-3.5" />
            {{ messages.edit }}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            class="ms-auto text-destructive hover:text-destructive"
            @click="emit('remove', event.id)"
          >
            <Trash2 class="size-3.5" />
            {{ messages.remove }}
          </Button>
        </slot>
      </div>
```

- [ ] **Step 2: Прокинути слоти через `CalendarRoot`**

У `defineSlots` компонента `CalendarRoot` додати `'popover-badge'` і `'popover-actions'` із тими самими пропсами, а в шаблоні `<CalendarEventPopover>`:

```
      <template v-if="$slots['popover-badge']" #badge="scope">
        <slot name="popover-badge" v-bind="scope" />
      </template>
      <template v-if="$slots['popover-actions']" #actions="scope">
        <slot name="popover-actions" v-bind="scope" />
      </template>
```

- [ ] **Step 3: Замінити набір дій у `LessonCalendar`**

Додати мутації й обробники в `<script setup>`:

```ts
const restoreLesson = useRestoreLessonMutation()

async function onCancel(id: string, close: () => void) {
  close()
  try {
    await cancelLesson.mutateAsync(id)
    toast.success('Заняття скасовано')
  }
  catch {
    toast.error('Не вдалося скасувати заняття')
  }
}

async function onRestore(id: string, close: () => void) {
  close()
  try {
    await restoreLesson.mutateAsync(id)
    toast.success('Заняття відновлено')
  }
  catch {
    toast.error('Не вдалося відновити заняття')
  }
}
```

Стару функцію `onRemove` (рядки 118-133) видалити разом із `@remove="onRemove"` на `<CalendarRoot>`: скасування більше не проходить через сховище календаря — картка має лишитися на місці й лише посіріти, а оптимістичний патч кеша в `useCancelLessonMutation` уже дає миттєве перемальовування. Обробник `@remove` на `<CalendarLessonSheet>` тимчасово вказати на `onCancel(id, () => { isEditorOpen = false })` — у Task 7 футер шторки перероблюється повністю.

Слоти в шаблоні `<CalendarRoot>`:

```
      <template #popover-badge="{ event }">
        <span
          v-if="isCancelledEvent(event)"
          class="mt-1 inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[0.6875rem] font-medium text-muted-foreground"
        >Скасовано{{ cancelledAtLabel(event) }}</span>
      </template>

      <template #popover-actions="{ event, edit, close }">
        <Button
          v-if="isCancelledEvent(event)"
          size="sm"
          variant="outline"
          @click="onRestore(event.id, close)"
        >
          <RotateCcw class="size-3.5" />
          Відновити
        </Button>
        <template v-else>
          <Button size="sm" variant="outline" @click="edit">
            <Pencil class="size-3.5" />
            Редагувати
          </Button>
          <Button size="sm" variant="ghost" @click="onCancel(event.id, close)">
            <Ban class="size-3.5" />
            Скасувати
          </Button>
        </template>
        <Button
          size="sm"
          variant="ghost"
          class="ms-auto text-destructive hover:text-destructive"
          @click="onDeleteRequest(event, close)"
        >
          <Trash2 class="size-3.5" />
          Видалити
        </Button>
      </template>
```

Функція `onDeleteRequest` з'явиться в Task 7 — поки що додати заглушку, яку Task 7 замінить:

```ts
function onDeleteRequest(event: { meta?: LessonWithTarget | null }, close: () => void) {
  close()
  lessonToDelete.value = event.meta ?? null
}

const lessonToDelete = shallowRef<LessonWithTarget | null>(null)
```

Підпис дати скасування:

```ts
function cancelledAtLabel(event: { meta?: LessonWithTarget | null }): string {
  const cancelledAt = event.meta?.cancelled_at
  if (!cancelledAt)
    return ''
  return ` · ${new Intl.DateTimeFormat(props.locale, {
    day: 'numeric',
    month: 'long',
    timeZone,
  }).format(new Date(cancelledAt))}`
}
```

Імпорти іконок: `import { Ban, Pencil, RotateCcw, Trash2 } from '@lucide/vue'`, а також `import { Button } from '@/components/ui/button'`.

- [ ] **Step 4: Перевірити типи й лінт**

```bash
npm run type-check && npm run lint
```

Очікується: без помилок.

- [ ] **Step 5: Перевірити руками в браузері**

`npm run dev`, `/schedule`, клік по активному заняттю.

Очікується: у поповері три кнопки — Редагувати, Скасувати, Видалити. Натиснути «Скасувати»: поповер закривається, картка **лишається** на місці, стає сірою й закресленою, тост «Заняття скасовано». Клік по ній знову: тепер кнопки «Відновити» і «Видалити», під заголовком бейдж «Скасовано · <дата>». «Відновити» повертає синій вигляд.

- [ ] **Step 6: Коміт**

```bash
git add app/components/calendar/CalendarEventPopover.vue app/components/calendar/CalendarRoot.vue app/components/schedule/LessonCalendar.vue
git commit -m "feat(schedule): скасування, відновлення й видалення в поповері заняття"
```

---

### Task 7: Діалог видалення й дії у шторці

**Files:**
- Create: `app/components/schedule/DeleteLessonDialog.vue`
- Modify: `app/components/schedule/LessonCalendar.vue`
- Modify: `app/components/calendar/CalendarLessonSheet.vue:27-50,75-99`

**Interfaces:**
- Consumes: `useDeleteLessonMutation`, `DeleteLessonScope` (Task 3); `lessonToDelete` з Task 6.
- Produces: `DeleteLessonDialog` з `v-model:open`, пропом `lesson: LessonWithTarget | null` та емітом `confirm: [scope: DeleteLessonScope]`; еміти `cancel: [id: string]`, `restore: [id: string]`, `delete: [lesson: LessonWithTarget]` у `CalendarLessonSheet`.

- [ ] **Step 1: Написати діалог**

Створити `app/components/schedule/DeleteLessonDialog.vue`:

```vue
<script setup lang="ts">
import type { DeleteLessonScope, LessonWithTarget } from '~~/types'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

const props = defineProps<{
  lesson: LessonWithTarget | null
}>()

const emit = defineEmits<{
  confirm: [scope: DeleteLessonScope]
}>()

const open = defineModel<boolean>('open', { required: true })

/** Заняття належить серії, якщо воно голова з повторенням або чиясь дитина. */
const isSeries = computed(() => {
  const lesson = props.lesson
  if (!lesson)
    return false
  return Boolean(lesson.parent_lesson_id) || lesson.recurrence !== 'none'
})

function choose(scope: DeleteLessonScope) {
  emit('confirm', scope)
  open.value = false
}
</script>

<template>
  <AlertDialog v-model:open="open">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Видалити заняття?</AlertDialogTitle>
        <AlertDialogDescription>
          <template v-if="isSeries">
            Це заняття входить у серію повторень. Видалення незворотне.
            Якщо потрібно лише позначити, що заняття не відбудеться, краще
            скасувати його: скасоване заняття лишається в розкладі й не
            повертається після редагування серії.
          </template>
          <template v-else>
            Заняття буде видалено назавжди. Скасування, на відміну від
            видалення, лишає заняття в розкладі з позначкою.
          </template>
        </AlertDialogDescription>
      </AlertDialogHeader>

      <AlertDialogFooter class="flex-col gap-2 sm:flex-row">
        <AlertDialogCancel class="sm:me-auto">
          Не видаляти
        </AlertDialogCancel>
        <Button variant="destructive" @click="choose('single')">
          {{ isSeries ? 'Лише це заняття' : 'Видалити' }}
        </Button>
        <Button v-if="isSeries" variant="destructive" @click="choose('series')">
          Усю серію
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
```

- [ ] **Step 2: Підключити діалог у `LessonCalendar`**

Замінити заглушку з Task 6 на повний потік:

```ts
const deleteLesson = useDeleteLessonMutation()

const lessonToDelete = shallowRef<LessonWithTarget | null>(null)
const isDeleteDialogOpen = shallowRef(false)

function onDeleteRequest(event: { meta?: LessonWithTarget | null }, close: () => void) {
  if (!event.meta)
    return
  close()
  lessonToDelete.value = event.meta
  isDeleteDialogOpen.value = true
}

async function onDeleteConfirm(scope: DeleteLessonScope) {
  const lesson = lessonToDelete.value
  if (!lesson)
    return

  try {
    const deleted = await deleteLesson.mutateAsync({
      id: lesson.id,
      scope,
      parent_lesson_id: lesson.parent_lesson_id,
    })
    isEditorOpen.value = false
    toast.success(deleted > 1 ? `Видалено занять: ${deleted}` : 'Заняття видалено')
  }
  catch {
    toast.error('Не вдалося видалити заняття')
  }
  finally {
    lessonToDelete.value = null
  }
}
```

У шаблоні поруч зі шторкою:

```
    <DeleteLessonDialog
      v-model:open="isDeleteDialogOpen"
      :lesson="lessonToDelete"
      @confirm="onDeleteConfirm"
    />
```

- [ ] **Step 3: Перебудувати футер шторки**

У `app/components/calendar/CalendarLessonSheet.vue` замінити єдиний еміт `remove` на три:

```ts
const emit = defineEmits<{
  submit: [payload: { id?: string, values: LessonInput }]
  cancel: [id: string]
  restore: [id: string]
  delete: [lesson: LessonWithTarget]
}>()

const lesson = computed(() => props.draft?.meta ?? null)
const isCancelled = computed(() => Boolean(lesson.value?.is_cancelled))
```

Кнопки футера (замість теперішньої кнопки з `Trash2`):

```
        <Button
          v-if="isEditing && !isCancelled"
          type="button"
          variant="ghost"
          size="sm"
          @click="emit('cancel', draft!.id!)"
        >
          <Ban class="size-4" />
          Скасувати заняття
        </Button>
        <Button
          v-else-if="isEditing"
          type="button"
          variant="ghost"
          size="sm"
          @click="emit('restore', draft!.id!)"
        >
          <RotateCcw class="size-4" />
          Відновити
        </Button>
        <Button
          v-if="isEditing && lesson"
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Видалити заняття"
          @click="emit('delete', lesson)"
        >
          <Trash2 class="size-4 text-destructive" />
        </Button>
```

Імпорт: `import { Ban, RotateCcw, Trash2 } from '@lucide/vue'`, тип `LessonWithTarget` уже імпортується в рядку 3.

- [ ] **Step 4: Підключити нові еміти шторки в `LessonCalendar`**

```
    <CalendarLessonSheet
      v-model:open="isEditorOpen"
      :draft="editorDraft"
      :time-zone="timeZone"
      :locale="locale"
      :is-submitting="isSubmitting"
      @submit="onSubmit"
      @cancel="id => onCancel(id, () => (isEditorOpen = false))"
      @restore="id => onRestore(id, () => (isEditorOpen = false))"
      @delete="lesson => onDeleteRequest({ meta: lesson }, () => {})"
    />
```

- [ ] **Step 5: Перевірити типи, лінт і повний прогін тестів**

```bash
npm run type-check && npm run lint && npm test
```

Очікується: без помилок; усі тести проходять.

- [ ] **Step 6: Перевірити руками в браузері**

`npm run dev`, `/schedule`. Перевірити три сценарії:

1. Одиничне заняття → «Видалити» → діалог із двома кнопками («Не видаляти», «Видалити») → заняття зникає з сітки, тост «Заняття видалено». Перезавантажити сторінку — воно не повернулося.
2. Дитина серії → «Видалити» → діалог із трьома кнопками → «Лише це заняття» → зникає лише воно, решта серії на місці.
3. Голова серії (перше заняття з повторенням) → «Видалити» → «Усю серію» → зникають усі повторення, тост «Видалено занять: N». Окремо: на іншій серії вибрати «Лише це заняття» для голови — решта серії лишається в сітці й після перезавантаження.

- [ ] **Step 7: Коміт**

```bash
git add app/components/schedule/DeleteLessonDialog.vue app/components/schedule/LessonCalendar.vue app/components/calendar/CalendarLessonSheet.vue
git commit -m "feat(schedule): діалог видалення заняття або цілої серії"
```

---

## Self-review

**Покриття спеку:**

| Розділ спеку | Задача |
| --- | --- |
| 1. Джерело правди й вигляд | Task 2 (колір), Task 5 (сітка, місяць), Task 6 (бейдж у поповері) |
| 2. Дії в поповері та шторці | Task 3 (мутації), Task 6 (поповер), Task 7 (шторка) |
| 3. Видалення: RPC + діалог | Task 1 (RPC), Task 3 (мутація), Task 7 (діалог) |
| Відоме обмеження ре-синку | Task 7, Step 1 — текст підказки в діалозі для серії |
| 4. Заборона взаємодії | Task 4 (жести), Task 6 (немає кнопки «Редагувати») |
| 5. Тести | Task 2 (`lessonEvent.spec.ts`), Task 3 (`scheduleCache.spec.ts`), Task 1 (перевірка SQL), `npm run db:types` у Task 1 |

**Узгодженість імен:** `lessonToEvent`, `lessonTitle`, `isCancelledEvent` (Task 2) використовуються в Task 4-7 без розбіжностей; `withoutDeletedLessons`, `DeleteLessonPayload`, `DeleteLessonScope` (Task 3) — у Task 7; проп `isEventReadOnly` однаковий у Root, TimeGridView і LessonCalendar; слоти `#event-content`, `#month-event-content`, `#popover-badge`, `#popover-actions` названі однаково в оголошенні й у використанні.

**Ризик між задачами:** Task 6 вводить тимчасову заглушку `onDeleteRequest`/`lessonToDelete`, яку Task 7 замінює повною версією. Між ними кнопка «Видалити» закриває поповер і нічого не робить — це очікувано, а не баг.
