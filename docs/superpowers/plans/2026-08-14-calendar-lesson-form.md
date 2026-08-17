# Форма заняття в календарі — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Розібрати тришаровий `CalendarEventForm.vue` на доменну форму заняття, міст календар↔домен і складальник, попутно закривши 8 дефектів зі спеки.

**Architecture:** Схема-фабрика в `types/forms.ts` віддає на виході рівно той payload, який їсть мутація (дата+час → ISO через `@internationalized/date`). `LessonForm.vue` знає тільки поля й валідацію, `CalendarLessonSheet.vue` перекладає `EventDraft` у значення форми, `LessonCalendar.vue` склеює календар зі шторкою і мутаціями. Оптимістичне оновлення живе в мутаціях (`onMutate` + rollback), єдине джерело істини — кеш TanStack Query.

**Tech Stack:** Nuxt 4 · Vue 3.5 (`<script setup>`) · VeeValidate 4 + `@vee-validate/zod` + Zod 3.25 · TanStack Query 5 (`@peterbud/nuxt-query`) · shadcn-nuxt / reka-ui · `@internationalized/date` · `vue-calendar-core` (локальний пакет) · Vitest 4 + `@nuxt/test-utils`

**Spec:** `docs/superpowers/specs/2026-08-14-calendar-lesson-form-design.md`

## Global Constraints

- **Мова інтерфейсу — українська.** Усі підписи, плейсхолдери й повідомлення валідації українською.
- **Стиль коду:** без крапок з комою, одинарні лапки, 2 пробіли — як у решті проєкту (ESLint antfu-конфіг). Перед комітом код має проходити `npx eslint <files> --fix`.
- **Auto-imports Nuxt 4:** усе з `app/composables/**` і `app/utils/**` імпортується автоматично — не додавати ручні `import` для них у `.vue` та `.ts` всередині `app/`. Типи з кореневих `types/` імпортуються явно через `~~/types`.
- **Таймзона в тестах зафіксована як UTC** (`vitest.config.ts`, `env.TZ`). Тому в тестах схеми таймзона **завжди передається явно** (`'Europe/Kyiv'`), і жоден тест не покладається на зону рушія.
- **Zod-версія 3.25:** `ctx.addIssue({ code: 'custom', path, message })`, `z.string().date()` доступні. Не використовувати API Zod 4 (`z.iso.date()`, `z.core`).
- **Робоча гілка:** `feat/calendar-lesson-form` (уже створена, у ній лежить спека).
- **Тести запускаються командою** `npx vitest run <path>` для одного файлу і `npm test` для всього набору.
- **Перевірка типів — лише `npx vue-tsc -p .nuxt/tsconfig.app.json --noEmit`.** Голий `npx vue-tsc --noEmit` у цьому репозиторії не перевіряє **нічого**: він друкує порожньо й виходить з кодом 0. Якщо typecheck «зелений» без жодного рядка виводу — ти запустив не ту команду.
- **База вже червона, і це не наша робота.** До початку рефакторингу `vue-tsc` уже падав у `app/components/ui/chart/index.ts` (немає модуля `@unovis/vue`), `app/components/ui/chart/ChartLegendContent.vue`, `app/components/ui/date-picker/DatePicker.vue`, `app/components/ui/native-select/NativeSelectOption*.vue` і `app/composables/queries/useGroupsQuery.ts`. Критерій приймання — **не «нуль помилок»**, а «жодної нової помилки у файлах, яких торкнулася задача». Повний базовий список: `.superpowers/sdd/2026-08-14-calendar-lesson-form/tsc-baseline.txt`. Виправляти базові помилки — поза скоупом цієї роботи.
- **Не чіпати пакет `vue-calendar-core`** (`node_modules/vue-calendar-core` → `../vue-shadcn-full-calendar/packages/core`). Усі зміни — лише в цьому репозиторії.

---

## File Structure

| Файл | Відповідальність |
|------|------------------|
| `types/forms.ts` (M) | `createLessonFormSchema(timeZone)`, типи `LessonFormValues` / `LessonInput` / payload-типи мутацій |
| `app/utils/scheduleCache.ts` (C) | Чисті хелпери патчингу й відкату кешів розкладу |
| `app/utils/lessonDraft.ts` (C) | `draftToFormValues` — чистий переклад `EventDraft` у значення форми |
| `app/components/schedule/LessonForm.vue` (перезапис) | Поля заняття + валідація. Без обгортки, без запитів |
| `app/components/calendar/CalendarLessonSheet.vue` (C) | `Sheet` + міст `EventDraft` ↔ `LessonForm` |
| `app/components/schedule/LessonCalendar.vue` (C) | Календар + шторка + мутації + `lessonToEvent` |
| `app/components/calendar/CalendarRoot.vue` (M) | `meta` у драфт, подія `open-editor`, зняття власного редактора |
| `app/composables/mutations/useCreateLessonMutation.ts` (M) | Оптимістична вставка + окремий шлях для серій |
| `app/composables/mutations/useUpdateLessonMutation.ts` (M) | Розширений payload + оптимістичний мердж |
| `app/composables/mutations/useCancelLessonMutation.ts` (M) | Оптимістичне прибирання з кешу |
| `app/pages/calendar-test.vue` (M) | Фільтри + `<LessonCalendar>` |
| `app/pages/schedule/index.vue` (M) | Те саме, самописний модал видаляється |
| `app/components/calendar/CalendarEventForm.vue` (D) | Видаляється |

Тести: `tests/unit/types/lessonFormSchema.spec.ts`, `app/utils/__tests__/scheduleCache.spec.ts`, `app/utils/__tests__/lessonDraft.spec.ts`.

**Порядок задач** іде знизу вгору по залежностях: чисті функції → мутації → компоненти → сторінки. Кожна задача лишає репозиторій у стані, що компілюється.

---

### Task 1: Схема форми заняття

**Files:**
- Modify: `types/forms.ts:21-44` (замінити `LessonFormSchema`, `LessonFormData`, `CreateLessonPayload`)
- Test: `tests/unit/types/lessonFormSchema.spec.ts`

**Interfaces:**
- Consumes: нічого (перша задача)
- Produces:
  - `createLessonFormSchema(timeZone: string)` — повертає Zod-схему з `.superRefine` і `.transform`
  - `type LessonFormValues` = `z.input` — значення, які редагує UI
  - `type LessonInput` = `z.output` — payload для мутацій: `{ title: string | null, group_id: string | null, student_id: string | null, start_time: string, end_time: string, location: string | null, is_online: boolean, recurrence: 'none' | 'daily' | 'weekly' | 'biweekly' | 'monthly', recurrence_end_date: string | null }`
  - `type CreateLessonPayload = LessonInput`
  - `type UpdateLessonPayload = { id: string } & Partial<LessonInput>`

- [ ] **Step 1: Написати падаючий тест**

Створити `tests/unit/types/lessonFormSchema.spec.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { createLessonFormSchema } from '~~/types'

const TZ = 'Europe/Kyiv'

function baseValues(overrides: Record<string, unknown> = {}) {
  return {
    lesson_type: 'group',
    group_id: '11111111-1111-4111-8111-111111111111',
    student_id: null,
    title: '  Дроби  ',
    start_date: '2026-06-15',
    start_time: '10:00',
    end_date: '2026-06-15',
    end_time: '11:30',
    location: 'Zoom',
    is_online: true,
    recurrence: 'none',
    recurrence_end_date: null,
    ...overrides,
  }
}

describe('createLessonFormSchema', () => {
  const schema = createLessonFormSchema(TZ)

  it('склеює дату й час у ISO в заданій таймзоні', () => {
    const result = schema.safeParse(baseValues())

    expect(result.success).toBe(true)
    // Kyiv влітку = UTC+3
    expect(result.data!.start_time).toBe('2026-06-15T07:00:00.000Z')
    expect(result.data!.end_time).toBe('2026-06-15T08:30:00.000Z')
  })

  it('обрізає пробіли в темі й зануляє порожню', () => {
    expect(schema.safeParse(baseValues()).data!.title).toBe('Дроби')
    expect(schema.safeParse(baseValues({ title: '   ' })).data!.title).toBeNull()
  })

  it('зануляє student_id, коли заняття групове', () => {
    const result = schema.safeParse(baseValues({
      student_id: '22222222-2222-4222-8222-222222222222',
    }))

    expect(result.data!.group_id).toBe('11111111-1111-4111-8111-111111111111')
    expect(result.data!.student_id).toBeNull()
  })

  it('зануляє group_id, коли заняття індивідуальне', () => {
    const result = schema.safeParse(baseValues({
      lesson_type: 'student',
      student_id: '22222222-2222-4222-8222-222222222222',
    }))

    expect(result.data!.student_id).toBe('22222222-2222-4222-8222-222222222222')
    expect(result.data!.group_id).toBeNull()
  })

  it('вимагає групу для групового заняття', () => {
    const result = schema.safeParse(baseValues({ group_id: null }))

    expect(result.success).toBe(false)
    expect(result.error!.issues[0]!.path).toEqual(['group_id'])
    expect(result.error!.issues[0]!.message).toBe('Оберіть групу')
  })

  it('вимагає учня для індивідуального заняття', () => {
    const result = schema.safeParse(baseValues({
      lesson_type: 'student',
      group_id: null,
      student_id: null,
    }))

    expect(result.success).toBe(false)
    expect(result.error!.issues[0]!.path).toEqual(['student_id'])
    expect(result.error!.issues[0]!.message).toBe('Оберіть учня')
  })

  it('не пускає кінець раніше або одночасно з початком', () => {
    const earlier = schema.safeParse(baseValues({ end_time: '09:00' }))
    expect(earlier.success).toBe(false)
    expect(earlier.error!.issues[0]!.path).toEqual(['end_time'])

    const equal = schema.safeParse(baseValues({ end_time: '10:00' }))
    expect(equal.success).toBe(false)
    expect(equal.error!.issues[0]!.path).toEqual(['end_time'])
  })

  it('коректно рахує тривалість у добу переходу на літній час', () => {
    // 29.03.2026 Київ переводить 03:00 -> 04:00, тож 02:30..04:30 — це одна година
    const result = schema.safeParse(baseValues({
      start_date: '2026-03-29',
      start_time: '02:30',
      end_date: '2026-03-29',
      end_time: '04:30',
    }))

    expect(result.success).toBe(true)
    expect(result.data!.start_time).toBe('2026-03-29T00:30:00.000Z')
    expect(result.data!.end_time).toBe('2026-03-29T01:30:00.000Z')

    const durationMs = Date.parse(result.data!.end_time) - Date.parse(result.data!.start_time)
    expect(durationMs).toBe(60 * 60 * 1000)
  })

  it('вимагає дату завершення для повторюваного заняття', () => {
    const result = schema.safeParse(baseValues({ recurrence: 'weekly' }))

    expect(result.success).toBe(false)
    expect(result.error!.issues[0]!.path).toEqual(['recurrence_end_date'])
  })

  it('зануляє дату завершення, коли повторення вимкнене', () => {
    const result = schema.safeParse(baseValues({
      recurrence: 'none',
      recurrence_end_date: '2026-09-01',
    }))

    expect(result.data!.recurrence_end_date).toBeNull()
  })

  it('підставляє дефолти для полів, яких немає у вводі', () => {
    const result = schema.safeParse({
      lesson_type: 'group',
      group_id: '11111111-1111-4111-8111-111111111111',
      start_date: '2026-06-15',
      start_time: '10:00',
      end_date: '2026-06-15',
      end_time: '11:30',
    })

    expect(result.success).toBe(true)
    expect(result.data!.is_online).toBe(true)
    expect(result.data!.recurrence).toBe('none')
    expect(result.data!.location).toBeNull()
    expect(result.data!.title).toBeNull()
  })
})
```

- [ ] **Step 2: Запустити тест — має впасти**

```bash
npx vitest run tests/unit/types/lessonFormSchema.spec.ts
```

Очікувано: FAIL — `createLessonFormSchema is not a function` (експорту ще немає).

- [ ] **Step 3: Замінити схему в `types/forms.ts`**

У `types/forms.ts` додати імпорт зверху (поруч із наявним `import { z } from 'zod'`):

```ts
import { parseDateTime } from '@internationalized/date'
```

Замінити блок `LessonFormSchema` / `LessonFormData` / `CreateLessonPayload` (рядки 21–44) на:

```ts
const LESSON_RECURRENCES = ['none', 'daily', 'weekly', 'biweekly', 'monthly'] as const

/**
 * Схема — фабрика, бо для склеювання дати й часу в ISO потрібна таймзона
 * календаря, а вона приходить пропом. `parseDateTime(...).toDate(tz)` коректно
 * переживає переходи на літній/зимовий час — `new Date('2026-03-29T02:30')`
 * трактував би рядок у зоні рушія й зсував подію на годину.
 */
export function createLessonFormSchema(timeZone: string) {
  const toIso = (date: string, time: string) =>
    parseDateTime(`${date}T${time}`).toDate(timeZone).toISOString()

  return z
    .object({
      lesson_type: z.enum(['group', 'student']),
      group_id: z.string().uuid('Невірний ID групи').nullable().default(null),
      student_id: z.string().uuid('Невірний ID учня').nullable().default(null),
      title: z.string().trim().max(300, 'Тема — до 300 символів').optional(),
      start_date: z.string().min(1, 'Вкажіть дату'),
      start_time: z.string().min(1, 'Вкажіть час'),
      end_date: z.string().min(1, 'Вкажіть дату'),
      end_time: z.string().min(1, 'Вкажіть час'),
      location: z.string().trim().max(500, 'Локація — до 500 символів').nullable().default(null),
      is_online: z.boolean().default(true),
      recurrence: z.enum(LESSON_RECURRENCES).default('none'),
      recurrence_end_date: z.string().date().nullable().default(null),
    })
    .superRefine((values, ctx) => {
      if (values.lesson_type === 'group' && !values.group_id) {
        ctx.addIssue({ code: 'custom', path: ['group_id'], message: 'Оберіть групу' })
      }
      if (values.lesson_type === 'student' && !values.student_id) {
        ctx.addIssue({ code: 'custom', path: ['student_id'], message: 'Оберіть учня' })
      }
      if (toIso(values.end_date, values.end_time) <= toIso(values.start_date, values.start_time)) {
        ctx.addIssue({ code: 'custom', path: ['end_time'], message: 'Кінець має бути після початку' })
      }
      if (values.recurrence !== 'none' && !values.recurrence_end_date) {
        ctx.addIssue({
          code: 'custom',
          path: ['recurrence_end_date'],
          message: 'Вкажіть дату завершення',
        })
      }
    })
    .transform(values => ({
      title: values.title || null,
      group_id: values.lesson_type === 'group' ? values.group_id : null,
      student_id: values.lesson_type === 'student' ? values.student_id : null,
      start_time: toIso(values.start_date, values.start_time),
      end_time: toIso(values.end_date, values.end_time),
      location: values.location || null,
      is_online: values.is_online,
      recurrence: values.recurrence,
      recurrence_end_date: values.recurrence !== 'none' ? values.recurrence_end_date : null,
    }))
}

type LessonFormSchema = ReturnType<typeof createLessonFormSchema>

/** Значення, які редагує UI: дата й час окремими полями. */
export type LessonFormValues = z.input<LessonFormSchema>
/** Нормалізований payload: те саме, що приймають мутації. */
export type LessonInput = z.output<LessonFormSchema>

export type CreateLessonPayload = LessonInput
export type UpdateLessonPayload = { id: string } & Partial<LessonInput>
```

Зверни увагу: тип `LessonFormData` зникає. Його наявних споживачів полагодять задачі 4 і 7 — до того часу `npx vue-tsc` показуватиме помилки в `app/pages/schedule/index.vue` і `app/components/schedule/LessonForm.vue`. Це очікувано.

- [ ] **Step 4: Запустити тест — має пройти**

```bash
npx vitest run tests/unit/types/lessonFormSchema.spec.ts
```

Очікувано: PASS, 11 тестів.

Якщо падає тест про DST — звірити, що `@internationalized/date` версії ≥3.12 і що в тесті таймзона передана явно; жодного `new Date(...)` над локальним рядком у схемі бути не повинно.

- [ ] **Step 5: Закомітити**

```bash
npx eslint types/forms.ts tests/unit/types/lessonFormSchema.spec.ts --fix
git add types/forms.ts tests/unit/types/lessonFormSchema.spec.ts
git commit -m "$(cat <<'EOF'
feat(types): replace LessonFormSchema with timezone-aware schema factory

Схема-фабрика склеює дату й час у ISO через @internationalized/date,
перевіряє XOR group_id/student_id, кінець після початку і дату завершення
серії. На виході — рівно той payload, який приймають мутації.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 2: Хелпери кешу розкладу

**Files:**
- Create: `app/utils/scheduleCache.ts`
- Test: `app/utils/__tests__/scheduleCache.spec.ts`

**Interfaces:**
- Consumes: `Lesson`, `ScheduleQueryParams` з `~~/types`; `queryKeys.schedule.all` з `app/composables/queries/keys.ts`
- Produces:
  - `matchesScheduleFilters(lesson: Lesson, filters?: ScheduleQueryParams): boolean`
  - `byStartTime(a: Lesson, b: Lesson): number`
  - `type ScheduleSnapshot = [QueryKey, Lesson[] | undefined][]`
  - `patchScheduleCaches(queryClient: QueryClient, patch: (lessons: Lesson[], filters?: ScheduleQueryParams) => Lesson[]): ScheduleSnapshot`
  - `restoreScheduleCaches(queryClient: QueryClient, snapshot: ScheduleSnapshot | null | undefined): void`

- [ ] **Step 1: Написати падаючий тест**

Створити `app/utils/__tests__/scheduleCache.spec.ts`:

```ts
import type { Lesson } from '~~/types'
import { QueryClient } from '@tanstack/vue-query'
import { describe, expect, it } from 'vitest'
import { queryKeys } from '~/composables/queries/keys'
import {
  byStartTime,
  matchesScheduleFilters,
  patchScheduleCaches,
  restoreScheduleCaches,
} from '../scheduleCache'

function makeLesson(overrides: Partial<Lesson> = {}): Lesson {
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
  } as Lesson
}

describe('matchesScheduleFilters', () => {
  it('пропускає все без фільтрів', () => {
    expect(matchesScheduleFilters(makeLesson(), undefined)).toBe(true)
    expect(matchesScheduleFilters(makeLesson(), {})).toBe(true)
  })

  it('відсіює чужу групу', () => {
    expect(matchesScheduleFilters(makeLesson(), { group_id: 'group-1' })).toBe(true)
    expect(matchesScheduleFilters(makeLesson(), { group_id: 'group-2' })).toBe(false)
  })

  it('відсіює чужого учня', () => {
    const lesson = makeLesson({ group_id: null, student_id: 'student-1' })
    expect(matchesScheduleFilters(lesson, { student_id: 'student-1' })).toBe(true)
    expect(matchesScheduleFilters(lesson, { student_id: 'student-2' })).toBe(false)
  })

  it('відсіює заняття поза діапазоном дат', () => {
    const lesson = makeLesson()
    expect(matchesScheduleFilters(lesson, {
      from: '2026-06-01T00:00:00.000Z',
      to: '2026-06-30T00:00:00.000Z',
    })).toBe(true)
    expect(matchesScheduleFilters(lesson, { from: '2026-07-01T00:00:00.000Z' })).toBe(false)
    expect(matchesScheduleFilters(lesson, { to: '2026-06-01T00:00:00.000Z' })).toBe(false)
  })

  it('ховає скасовані, поки їх не попросили явно', () => {
    const cancelled = makeLesson({ is_cancelled: true })
    expect(matchesScheduleFilters(cancelled, {})).toBe(false)
    expect(matchesScheduleFilters(cancelled, { include_cancelled: true })).toBe(true)
  })
})

describe('byStartTime', () => {
  it('сортує за часом початку за зростанням', () => {
    const later = makeLesson({ id: 'b', start_time: '2026-06-15T09:00:00.000Z' })
    const earlier = makeLesson({ id: 'a', start_time: '2026-06-15T07:00:00.000Z' })

    expect([later, earlier].sort(byStartTime).map(l => l.id)).toEqual(['a', 'b'])
  })
})

describe('patchScheduleCaches', () => {
  it('патчить кожен кеш розкладу, віддаючи його фільтри', () => {
    const queryClient = new QueryClient()
    const groupFilters = { group_id: 'group-1' }
    const otherFilters = { group_id: 'group-2' }
    queryClient.setQueryData(queryKeys.schedule.list(groupFilters), [])
    queryClient.setQueryData(queryKeys.schedule.list(otherFilters), [])

    const lesson = makeLesson()
    patchScheduleCaches(queryClient, (lessons, filters) =>
      matchesScheduleFilters(lesson, filters) ? [...lessons, lesson] : lessons)

    expect(queryClient.getQueryData(queryKeys.schedule.list(groupFilters))).toHaveLength(1)
    expect(queryClient.getQueryData(queryKeys.schedule.list(otherFilters))).toHaveLength(0)
  })

  it('не чіпає кеші розкладу з іншою формою ключа', () => {
    const queryClient = new QueryClient()
    const byGroup = queryKeys.schedule.byGroup('group-2')
    queryClient.setQueryData(byGroup, [])
    queryClient.setQueryData(queryKeys.schedule.list({}), [])

    // ключі byGroup/byStudent/range не несуть фільтрів у третьому сегменті,
    // тож патчити їх наосліп означало б класти заняття в чужий кеш
    patchScheduleCaches(queryClient, lessons => [...lessons, makeLesson()])

    expect(queryClient.getQueryData(byGroup)).toHaveLength(0)
    expect(queryClient.getQueryData(queryKeys.schedule.list({}))).toHaveLength(1)
  })

  it('не чіпає кеші поза розкладом', () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(queryKeys.groups.lists(), ['untouched'])
    queryClient.setQueryData(queryKeys.schedule.list({}), [])

    patchScheduleCaches(queryClient, () => [makeLesson()])

    expect(queryClient.getQueryData(queryKeys.groups.lists())).toEqual(['untouched'])
  })

  it('повертає snapshot, який відновлює вихідний стан', () => {
    const queryClient = new QueryClient()
    const filters = { group_id: 'group-1' }
    const original = [makeLesson({ id: 'original' })]
    queryClient.setQueryData(queryKeys.schedule.list(filters), original)

    const snapshot = patchScheduleCaches(queryClient, lessons => [
      ...lessons,
      makeLesson({ id: 'optimistic' }),
    ])
    expect(queryClient.getQueryData(queryKeys.schedule.list(filters))).toHaveLength(2)

    restoreScheduleCaches(queryClient, snapshot)

    expect(queryClient.getQueryData(queryKeys.schedule.list(filters))).toEqual(original)
  })

  it('мовчки нічого не робить на порожньому snapshot', () => {
    const queryClient = new QueryClient()
    expect(() => restoreScheduleCaches(queryClient, null)).not.toThrow()
    expect(() => restoreScheduleCaches(queryClient, undefined)).not.toThrow()
  })
})
```

- [ ] **Step 2: Запустити тест — має впасти**

```bash
npx vitest run app/utils/__tests__/scheduleCache.spec.ts
```

Очікувано: FAIL — `Failed to resolve import "../scheduleCache"`.

- [ ] **Step 3: Створити `app/utils/scheduleCache.ts`**

```ts
import type { QueryClient, QueryKey } from '@tanstack/vue-query'
import type { Lesson, ScheduleQueryParams } from '~~/types'
import { queryKeys } from '~/composables/queries/keys'

export type ScheduleSnapshot = [QueryKey, Lesson[] | undefined][]

/**
 * Чи належить заняття кешу з такими фільтрами.
 *
 * Дзеркалить умови `useScheduleQuery`: без цього оптимістично вставлене заняття
 * з'являлося б і у вкладках, відфільтрованих по іншій групі.
 */
export function matchesScheduleFilters(lesson: Lesson, filters?: ScheduleQueryParams): boolean {
  if (!filters)
    return true
  if (filters.group_id && lesson.group_id !== filters.group_id)
    return false
  if (filters.student_id && lesson.student_id !== filters.student_id)
    return false
  if (filters.from && lesson.start_time < filters.from)
    return false
  if (filters.to && lesson.start_time > filters.to)
    return false
  if (!filters.include_cancelled && lesson.is_cancelled)
    return false
  return true
}

/** Той самий порядок, що й `order('start_time')` у `useScheduleQuery`. */
export function byStartTime(a: Lesson, b: Lesson): number {
  return a.start_time.localeCompare(b.start_time)
}

/**
 * Ключ розкладу — `['schedule', 'list', filters]`; фільтри дістаємо з третього
 * сегмента, щоб `patch` міг вирішити, чи стосується його заняття цього кешу.
 */
function filtersFromKey(key: QueryKey): ScheduleQueryParams | undefined {
  const segment = key[2]
  return typeof segment === 'object' && segment !== null
    ? segment as ScheduleQueryParams
    : undefined
}

/** Патчить кеші розкладу і повертає snapshot для відкату. */
export function patchScheduleCaches(
  queryClient: QueryClient,
  patch: (lessons: Lesson[], filters?: ScheduleQueryParams) => Lesson[],
): ScheduleSnapshot {
  // Саме `lists()`, а не `all`: лише ключі форми `['schedule', 'list', filters]`
  // несуть фільтри в третьому сегменті. У `range`/`byGroup`/`byStudent` там
  // зовсім інше, і патч наосліп поклав би заняття в чужий кеш.
  const snapshot = queryClient.getQueriesData<Lesson[]>({ queryKey: queryKeys.schedule.lists() })

  for (const [key, lessons] of snapshot) {
    if (!lessons)
      continue
    queryClient.setQueryData<Lesson[]>(key, patch(lessons, filtersFromKey(key)))
  }

  return snapshot
}

export function restoreScheduleCaches(
  queryClient: QueryClient,
  snapshot: ScheduleSnapshot | null | undefined,
): void {
  if (!snapshot)
    return
  for (const [key, lessons] of snapshot)
    queryClient.setQueryData(key, lessons)
}
```

- [ ] **Step 4: Запустити тест — має пройти**

```bash
npx vitest run app/utils/__tests__/scheduleCache.spec.ts
```

Очікувано: PASS, 11 тестів.

- [ ] **Step 5: Закомітити**

```bash
npx eslint app/utils/scheduleCache.ts app/utils/__tests__/scheduleCache.spec.ts --fix
git add app/utils/scheduleCache.ts app/utils/__tests__/scheduleCache.spec.ts
git commit -m "$(cat <<'EOF'
feat(schedule): add pure helpers for optimistic schedule cache updates

matchesScheduleFilters дзеркалить умови useScheduleQuery, patch/restore
дають оптимістичний запис із відкатом по всіх кешах розкладу одразу.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 3: Оптимістичні мутації занять

**Files:**
- Modify: `app/composables/mutations/useCreateLessonMutation.ts` (повний перепис)
- Modify: `app/composables/mutations/useUpdateLessonMutation.ts` (повний перепис)
- Modify: `app/composables/mutations/useCancelLessonMutation.ts` (повний перепис)

**Interfaces:**
- Consumes: `CreateLessonPayload`, `UpdateLessonPayload` (Task 1); `patchScheduleCaches`, `restoreScheduleCaches`, `matchesScheduleFilters`, `byStartTime`, `ScheduleSnapshot` (Task 2)
- Produces:
  - `useCreateLessonMutation()` → `mutateAsync(payload: CreateLessonPayload): Promise<Lesson>`
  - `useUpdateLessonMutation()` → `mutateAsync(payload: UpdateLessonPayload): Promise<Lesson>`
  - `useCancelLessonMutation()` → `mutateAsync(lessonId: string): Promise<void>`

Тестів у цій задачі немає навмисно: наявні `tests/unit/composables/*.spec.ts` перевіряють лише форму об'єктних літералів і нічого не виконують — копіювати цей шаблон марно. Уся змістовна логіка вже покрита в Task 2; тут лишається інтеграція з Supabase, яку чесно перевіряє тільки ручний прогін у Task 8.

- [ ] **Step 1: Переписати `useCreateLessonMutation.ts`**

```ts
import type { CreateLessonPayload, Lesson } from '~~/types'
import { queryKeys } from '../queries/keys'

export function useCreateLessonMutation() {
  const client = useSupabaseClient()
  const user = useSupabaseUser()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: CreateLessonPayload): Promise<Lesson> => {
      if (Boolean(payload.group_id) === Boolean(payload.student_id))
        throw new Error('Заняття має належати або групі, або учню')

      const { data, error } = await client
        .from('lessons')
        .insert({
          teacher_id: user.value!.sub,
          title: payload.title,
          group_id: payload.group_id,
          student_id: payload.student_id,
          start_time: payload.start_time,
          end_time: payload.end_time,
          location: payload.location,
          is_online: payload.is_online,
          recurrence: payload.recurrence,
          recurrence_end_date: payload.recurrence_end_date,
          is_cancelled: false,
        })
        .select()
        .single()

      if (error)
        throw error

      if (payload.recurrence !== 'none') {
        // Заняття вже в БД: окреме повідомлення, щоб користувач не тиснув
        // «зберегти» вдруге й не отримав дубль.
        await $fetch('/api/schedule/generate', {
          method: 'POST',
          body: { lesson_id: data.id },
        }).catch((err) => {
          console.error('Recurrence generation failed:', err)
          throw new Error('Заняття створено, але серію не згенеровано')
        })
      }

      return data
    },

    onMutate: async (payload) => {
      // Серію генерує сервер — вгадувати її склад на клієнті марно.
      if (payload.recurrence !== 'none')
        return { snapshot: null }

      await queryClient.cancelQueries({ queryKey: queryKeys.schedule.all })

      const optimistic: Lesson = {
        id: crypto.randomUUID(),
        teacher_id: user.value!.sub,
        title: payload.title,
        group_id: payload.group_id,
        student_id: payload.student_id,
        start_time: payload.start_time,
        end_time: payload.end_time,
        location: payload.location,
        is_online: payload.is_online,
        recurrence: payload.recurrence,
        recurrence_end_date: payload.recurrence_end_date,
        is_cancelled: false,
        cancelled_at: null,
        parent_lesson_id: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }

      const snapshot = patchScheduleCaches(queryClient, (lessons, filters) =>
        matchesScheduleFilters(optimistic, filters)
          ? [...lessons, optimistic].sort(byStartTime)
          : lessons)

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

`cancelQueries` тут не косметика: без нього запит, що вже летить, приземлиться після оптимістичного патча й затре його старими даними.

- [ ] **Step 2: Переписати `useUpdateLessonMutation.ts`**

```ts
import type { Lesson, UpdateLessonPayload } from '~~/types'
import { queryKeys } from '../queries/keys'

export function useUpdateLessonMutation() {
  const client = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...fields }: UpdateLessonPayload): Promise<Lesson> => {
      const { data, error } = await client
        .from('lessons')
        .update({ ...fields, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single()

      if (error)
        throw error
      return data
    },

    onMutate: async ({ id, ...fields }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.schedule.all })

      const snapshot = patchScheduleCaches(queryClient, (lessons, filters) =>
        lessons
          .map(lesson => (lesson.id === id ? { ...lesson, ...fields } : lesson))
          .filter(lesson => matchesScheduleFilters(lesson, filters))
          .sort(byStartTime))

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

`.filter(matchesScheduleFilters)` тут потрібен, бо редагування може винести заняття за межі видимого діапазону або перевісити його на іншу групу — тоді воно має зникнути з цього кеша.

- [ ] **Step 3: Переписати `useCancelLessonMutation.ts`**

```ts
import { queryKeys } from '../queries/keys'

export function useCancelLessonMutation() {
  const client = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (lessonId: string): Promise<void> => {
      const { error } = await client
        .from('lessons')
        .update({ is_cancelled: true, cancelled_at: new Date().toISOString() })
        .eq('id', lessonId)

      if (error)
        throw error
    },

    onMutate: async (lessonId) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.schedule.all })

      const snapshot = patchScheduleCaches(queryClient, (lessons, filters) =>
        lessons
          .map(lesson => (lesson.id === lessonId
            ? { ...lesson, is_cancelled: true, cancelled_at: new Date().toISOString() }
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

- [ ] **Step 4: Перевірити типи**

```bash
npx vue-tsc -p .nuxt/tsconfig.app.json --noEmit
```

Очікувано: понад базові помилки з `tsc-baseline.txt` лишаються тільки `app/components/schedule/LessonForm.vue`, `app/pages/schedule/index.vue`, `app/components/calendar/CalendarEventForm.vue`, `app/pages/calendar-test.vue` (їх лагодять задачі 4–7). У трьох файлах мутацій помилок бути не повинно.

- [ ] **Step 5: Закомітити**

```bash
npx eslint app/composables/mutations/ --fix
git add app/composables/mutations/useCreateLessonMutation.ts app/composables/mutations/useUpdateLessonMutation.ts app/composables/mutations/useCancelLessonMutation.ts
git commit -m "$(cat <<'EOF'
feat(schedule): make lesson mutations optimistic with rollback

onMutate патчить кеші розкладу й повертає snapshot, onError відкочує,
onSettled інвалідує. Створення серії лишається неоптимістичним — її
генерує сервер. Окреме повідомлення про збій /api/schedule/generate.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 4: Доменна форма заняття

**Files:**
- Modify: `app/components/schedule/LessonForm.vue` (повний перепис)

**Interfaces:**
- Consumes: `createLessonFormSchema`, `LessonFormValues`, `LessonInput` (Task 1); `useGroupsQuery`, `useStudentsQuery` (наявні); `CalendarDateInput.vue`, `CalendarTimeInput.vue` (наявні)
- Produces: компонент `LessonForm` з пропсами `{ initialValues?: Partial<LessonFormValues>, timeZone: string, locale: string, mode?: 'create' | 'edit', formId?: string }` і подією `submit: [payload: LessonInput]`

**Прийнята залежність:** форма імпортує `CalendarDateInput` / `CalendarTimeInput` із `app/components/calendar/`. Це залежність від віджетів вводу, а не від логіки календаря; якщо колись знадобиться — їх можна перенести в `app/components/ui/`, зараз це зайвий churn.

- [ ] **Step 1: Переписати `app/components/schedule/LessonForm.vue`**

```vue
<script setup lang="ts">
import type { LessonFormValues, LessonInput } from '~~/types'
import { toTypedSchema } from '@vee-validate/zod'
import { useForm } from 'vee-validate'
import { computed, ref, watch } from 'vue'
import { createLessonFormSchema } from '~~/types'
import CalendarDateInput from '@/components/calendar/CalendarDateInput.vue'
import CalendarTimeInput from '@/components/calendar/CalendarTimeInput.vue'
import { Checkbox } from '@/components/ui/checkbox'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const props = withDefaults(
  defineProps<{
    initialValues?: Partial<LessonFormValues>
    timeZone: string
    locale: string
    /** У режимі редагування блок повторення прихований: серії правляться окремо. */
    mode?: 'create' | 'edit'
    /** Дозволяє сабмітити форму кнопкою, що живе поза нею. */
    formId?: string
  }>(),
  { initialValues: undefined, mode: 'create', formId: 'lesson-form' },
)

const emit = defineEmits<{ submit: [payload: LessonInput] }>()

// limit за замовчуванням — 20, тож без явного значення селект показав би
// лише перших два десятки учнів
const groups = useGroupsQuery(ref({}))
const students = useStudentsQuery(ref({ limit: 200 }))

const RECURRENCE_OPTIONS = [
  { value: 'none', label: 'Немає' },
  { value: 'daily', label: 'Щодня' },
  { value: 'weekly', label: 'Щотижня' },
  { value: 'biweekly', label: 'Раз на два тижні' },
  { value: 'monthly', label: 'Щомісяця' },
]

function withFormDefaults(values?: Partial<LessonFormValues>): LessonFormValues {
  return {
    lesson_type: values?.lesson_type ?? 'student',
    group_id: values?.group_id ?? null,
    student_id: values?.student_id ?? null,
    title: values?.title ?? '',
    start_date: values?.start_date ?? '',
    start_time: values?.start_time ?? '',
    end_date: values?.end_date ?? '',
    end_time: values?.end_time ?? '',
    location: values?.location ?? null,
    is_online: values?.is_online ?? true,
    recurrence: values?.recurrence ?? 'none',
    recurrence_end_date: values?.recurrence_end_date ?? null,
  }
}

const { handleSubmit, resetForm, values } = useForm({
  validationSchema: computed(() => toTypedSchema(createLessonFormSchema(props.timeZone))),
  initialValues: withFormDefaults(props.initialValues),
})

/**
 * Драфт приходить новий при кожному відкритті форми, а `useForm` читає
 * `initialValues` лише раз — без цього watch друге відкриття показувало б
 * дані першого заняття.
 */
watch(
  () => props.initialValues,
  initial => resetForm({ values: withFormDefaults(initial) }),
)

const onSubmit = handleSubmit(payload => emit('submit', payload))
</script>

<template>
  <form :id="formId" class="space-y-4" @submit="onSubmit">
    <FormField v-slot="{ value, handleChange }" name="lesson_type">
      <FormItem>
        <FormLabel>Тип заняття</FormLabel>
        <FormControl>
          <RadioGroup
            :model-value="value"
            orientation="horizontal"
            class="flex gap-4"
            @update:model-value="handleChange"
          >
            <div class="flex items-center gap-2">
              <RadioGroupItem id="lesson-type-group" value="group" />
              <Label for="lesson-type-group">Групове</Label>
            </div>
            <div class="flex items-center gap-2">
              <RadioGroupItem id="lesson-type-student" value="student" />
              <Label for="lesson-type-student">Індивідуальне</Label>
            </div>
          </RadioGroup>
        </FormControl>
        <FormMessage />
      </FormItem>
    </FormField>

    <FormField v-if="values.lesson_type === 'group'" v-slot="{ value, handleChange }" name="group_id">
      <FormItem>
        <FormLabel>Група</FormLabel>
        <Select :model-value="value ?? undefined" @update:model-value="handleChange">
          <FormControl>
            <SelectTrigger class="w-full">
              <SelectValue placeholder="Оберіть групу" />
            </SelectTrigger>
          </FormControl>
          <SelectContent>
            <SelectItem v-for="group in groups.data.value ?? []" :key="group.id" :value="group.id">
              {{ group.name }}
            </SelectItem>
          </SelectContent>
        </Select>
        <FormMessage />
      </FormItem>
    </FormField>

    <FormField v-else v-slot="{ value, handleChange }" name="student_id">
      <FormItem>
        <FormLabel>Учень</FormLabel>
        <Select :model-value="value ?? undefined" @update:model-value="handleChange">
          <FormControl>
            <SelectTrigger class="w-full">
              <SelectValue placeholder="Оберіть учня" />
            </SelectTrigger>
          </FormControl>
          <SelectContent>
            <SelectItem
              v-for="student in students.data.value?.data ?? []"
              :key="student.id"
              :value="student.id"
            >
              {{ student.first_name }} {{ student.last_name }}
            </SelectItem>
          </SelectContent>
        </Select>
        <FormMessage />
      </FormItem>
    </FormField>

    <FormField v-slot="{ componentField }" name="title">
      <FormItem>
        <FormLabel>Тема (опційно)</FormLabel>
        <FormControl>
          <Input v-bind="componentField" placeholder="напр. математика (дроби)" />
        </FormControl>
        <FormMessage />
      </FormItem>
    </FormField>

    <fieldset class="space-y-2">
      <legend class="mb-2 text-sm font-medium">
        Початок
      </legend>
      <div class="grid grid-cols-[1fr_9rem] gap-2">
        <FormField v-slot="{ value, handleChange }" name="start_date">
          <FormItem>
            <FormControl>
              <CalendarDateInput
                :model-value="value"
                :locale="locale"
                label="Дата початку"
                @update:model-value="handleChange"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>
        <FormField v-slot="{ value, handleChange }" name="start_time">
          <FormItem>
            <FormControl>
              <CalendarTimeInput
                :model-value="value"
                label="Час початку"
                @update:model-value="handleChange"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>
      </div>
    </fieldset>

    <fieldset class="space-y-2">
      <legend class="mb-2 text-sm font-medium">
        Кінець
      </legend>
      <div class="grid grid-cols-[1fr_9rem] gap-2">
        <FormField v-slot="{ value, handleChange }" name="end_date">
          <FormItem>
            <FormControl>
              <CalendarDateInput
                :model-value="value"
                :locale="locale"
                label="Дата завершення"
                @update:model-value="handleChange"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>
        <FormField v-slot="{ value, handleChange }" name="end_time">
          <FormItem>
            <FormControl>
              <CalendarTimeInput
                :model-value="value"
                label="Час завершення"
                @update:model-value="handleChange"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>
      </div>
    </fieldset>

    <FormField v-slot="{ componentField }" name="location">
      <FormItem>
        <FormLabel>Локація (опційно)</FormLabel>
        <FormControl>
          <Input v-bind="componentField" placeholder="Адреса або посилання (Zoom, Meet)" />
        </FormControl>
        <FormMessage />
      </FormItem>
    </FormField>

    <FormField v-slot="{ value, handleChange }" name="is_online">
      <FormItem>
        <FormControl>
          <div class="flex items-center gap-3">
            <Checkbox
              id="is_online"
              :model-value="value"
              @update:model-value="handleChange"
            />
            <Label for="is_online">Онлайн</Label>
          </div>
        </FormControl>
        <FormMessage />
      </FormItem>
    </FormField>

    <template v-if="mode === 'create'">
      <FormField v-slot="{ value, handleChange }" name="recurrence">
        <FormItem>
          <FormLabel>Повторення</FormLabel>
          <Select :model-value="value" @update:model-value="handleChange">
            <FormControl>
              <SelectTrigger class="w-full">
                <SelectValue />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              <SelectItem
                v-for="option in RECURRENCE_OPTIONS"
                :key="option.value"
                :value="option.value"
              >
                {{ option.label }}
              </SelectItem>
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      </FormField>

      <FormField
        v-if="values.recurrence !== 'none'"
        v-slot="{ value, handleChange }"
        name="recurrence_end_date"
      >
        <FormItem>
          <FormLabel>Повторювати до</FormLabel>
          <FormControl>
            <CalendarDateInput
              :model-value="value ?? undefined"
              :locale="locale"
              label="Дата завершення повторення"
              @update:model-value="handleChange"
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>
    </template>
  </form>
</template>
```

- [ ] **Step 2: Перевірити типи**

```bash
npx vue-tsc -p .nuxt/tsconfig.app.json --noEmit
```

Очікувано: у `LessonForm.vue` помилок немає. Лишаються помилки в `app/pages/schedule/index.vue`, `CalendarEventForm.vue`, `app/pages/calendar-test.vue`.

Якщо `handleSubmit` віддає вхідний тип замість вихідного — перевірити, що `validationSchema` обгорнутий у `computed(() => toTypedSchema(...))`, а не в `toTypedSchema(computed(...))`.

- [ ] **Step 3: Закомітити**

```bash
npx eslint app/components/schedule/LessonForm.vue --fix
git add app/components/schedule/LessonForm.vue
git commit -m "$(cat <<'EOF'
refactor(schedule): rebuild LessonForm on shadcn + VeeValidate

Форма більше не пише у values в обхід валідатора, lesson_type став
справжнім полем, з'явилося поле recurrence_end_date, а resetForm робить
повторне відкриття коректним. Обгортку форма не тримає — сабміт іде
через form-атрибут зовнішньої кнопки.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 5: Міст календар↔домен

**Files:**
- Create: `app/utils/lessonDraft.ts`
- Create: `app/components/calendar/CalendarLessonSheet.vue`
- Test: `app/utils/__tests__/lessonDraft.spec.ts`

**Interfaces:**
- Consumes: `LessonFormValues` (Task 1); `LessonForm` (Task 4); `EventDraft`, `toDateInputValue`, `toTimeInputValue` з `vue-calendar-core`
- Produces:
  - `draftToFormValues(draft: EventDraft<LessonWithTarget>, timeZone: string): Partial<LessonFormValues>`
  - компонент `CalendarLessonSheet` з `v-model:open`, пропсами `{ draft: EventDraft<LessonWithTarget> | null, timeZone: string, locale: string, isSubmitting?: boolean }` і подіями `submit: [{ id?: string, values: LessonInput }]`, `remove: [id: string]`

- [ ] **Step 1: Написати падаючий тест**

Створити `app/utils/__tests__/lessonDraft.spec.ts`:

```ts
import type { EventDraft } from 'vue-calendar-core'
import type { LessonWithTarget } from '~~/types'
import { describe, expect, it } from 'vitest'
import { draftToFormValues } from '../lessonDraft'

const TZ = 'Europe/Kyiv'
// 2026-06-15T07:00:00Z = 10:00 у Києві (UTC+3)
const START_MS = Date.parse('2026-06-15T07:00:00.000Z')
const END_MS = Date.parse('2026-06-15T08:30:00.000Z')

function makeDraft(overrides: Partial<EventDraft<LessonWithTarget>> = {}): EventDraft<LessonWithTarget> {
  return { title: '', startMs: START_MS, endMs: END_MS, ...overrides }
}

describe('draftToFormValues', () => {
  it('перекладає межі драфта в дату й час у заданій таймзоні', () => {
    const values = draftToFormValues(makeDraft(), TZ)

    expect(values.start_date).toBe('2026-06-15')
    expect(values.start_time).toBe('10:00')
    expect(values.end_date).toBe('2026-06-15')
    expect(values.end_time).toBe('11:30')
  })

  it('визначає групове заняття за meta.group_id', () => {
    const values = draftToFormValues(
      makeDraft({ id: 'lesson-1', meta: { group_id: 'group-1', student_id: null } as LessonWithTarget }),
      TZ,
    )

    expect(values.lesson_type).toBe('group')
    expect(values.group_id).toBe('group-1')
    expect(values.student_id).toBeNull()
  })

  it('визначає індивідуальне заняття за meta.student_id', () => {
    const values = draftToFormValues(
      makeDraft({ id: 'lesson-1', meta: { group_id: null, student_id: 'student-1' } as LessonWithTarget }),
      TZ,
    )

    expect(values.lesson_type).toBe('student')
    expect(values.student_id).toBe('student-1')
    expect(values.group_id).toBeNull()
  })

  it('дає безпечні дефолти для драфта без meta (створення зі слота)', () => {
    const values = draftToFormValues(makeDraft(), TZ)

    expect(values.lesson_type).toBe('student')
    expect(values.group_id).toBeNull()
    expect(values.student_id).toBeNull()
    expect(values.is_online).toBe(true)
    expect(values.recurrence).toBe('none')
    expect(values.title).toBe('')
  })

  it('переносить тему й локацію з драфта', () => {
    const values = draftToFormValues(
      makeDraft({ title: 'Дроби', location: 'Zoom' }),
      TZ,
    )

    expect(values.title).toBe('Дроби')
    expect(values.location).toBe('Zoom')
  })

  it('бере is_online із meta, а не з драфта', () => {
    const values = draftToFormValues(
      makeDraft({ meta: { group_id: 'group-1', is_online: false } as LessonWithTarget }),
      TZ,
    )

    expect(values.is_online).toBe(false)
  })
})
```

- [ ] **Step 2: Запустити тест — має впасти**

```bash
npx vitest run app/utils/__tests__/lessonDraft.spec.ts
```

Очікувано: FAIL — `Failed to resolve import "../lessonDraft"`.

- [ ] **Step 3: Створити `app/utils/lessonDraft.ts`**

```ts
import type { EventDraft } from 'vue-calendar-core'
import type { LessonFormValues, LessonWithTarget } from '~~/types'
import { toDateInputValue, toTimeInputValue } from 'vue-calendar-core'

/**
 * Драфт календаря → значення форми.
 *
 * Винесено з компонента чистою функцією саме заради тесту: тут живе єдина
 * нетривіальна логіка шторки — визначення типу заняття і переклад мілісекунд
 * у пару «дата + час» у таймзоні календаря.
 */
export function draftToFormValues(
  draft: EventDraft<LessonWithTarget>,
  timeZone: string,
): Partial<LessonFormValues> {
  const lesson = draft.meta

  return {
    lesson_type: lesson?.group_id ? 'group' : 'student',
    group_id: lesson?.group_id ?? null,
    student_id: lesson?.student_id ?? null,
    title: draft.title ?? '',
    start_date: toDateInputValue(draft.startMs, timeZone),
    start_time: toTimeInputValue(draft.startMs, timeZone),
    end_date: toDateInputValue(draft.endMs, timeZone),
    end_time: toTimeInputValue(draft.endMs, timeZone),
    location: draft.location ?? null,
    is_online: lesson?.is_online ?? true,
    recurrence: 'none',
    recurrence_end_date: null,
  }
}
```

- [ ] **Step 4: Запустити тест — має пройти**

```bash
npx vitest run app/utils/__tests__/lessonDraft.spec.ts
```

Очікувано: PASS, 6 тестів.

- [ ] **Step 5: Створити `app/components/calendar/CalendarLessonSheet.vue`**

```vue
<script setup lang="ts">
import type { EventDraft } from 'vue-calendar-core'
import type { LessonInput, LessonWithTarget } from '~~/types'
import { Trash2 } from '@lucide/vue'
import { computed } from 'vue'
import LessonForm from '@/components/schedule/LessonForm.vue'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'

const props = withDefaults(
  defineProps<{
    draft: EventDraft<LessonWithTarget> | null
    timeZone: string
    locale: string
    isSubmitting?: boolean
  }>(),
  { isSubmitting: false },
)

const emit = defineEmits<{
  submit: [payload: { id?: string, values: LessonInput }]
  remove: [id: string]
}>()

const open = defineModel<boolean>('open', { required: true })

const FORM_ID = 'lesson-form'

const isEditing = computed(() => Boolean(props.draft?.id))

const formValues = computed(() =>
  props.draft ? draftToFormValues(props.draft, props.timeZone) : undefined)

function onSubmit(values: LessonInput) {
  emit('submit', { id: props.draft?.id, values })
}

function onRemove() {
  if (!props.draft?.id)
    return
  emit('remove', props.draft.id)
  open.value = false
}
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent class="flex w-full flex-col gap-0 sm:max-w-md">
      <SheetHeader>
        <SheetTitle>{{ isEditing ? 'Редагувати заняття' : 'Нове заняття' }}</SheetTitle>
        <SheetDescription>
          {{ `Час вказується у вашій таймзоні (${timeZone}).` }}
        </SheetDescription>
      </SheetHeader>

      <div class="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <LessonForm
          v-if="draft"
          :form-id="FORM_ID"
          :initial-values="formValues"
          :time-zone="timeZone"
          :locale="locale"
          :mode="isEditing ? 'edit' : 'create'"
          @submit="onSubmit"
        />
      </div>

      <SheetFooter class="flex-row items-center gap-2 border-t border-border">
        <Button
          v-if="isEditing"
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Скасувати заняття"
          @click="onRemove"
        >
          <Trash2 class="size-4 text-destructive" />
        </Button>
        <Button type="button" variant="outline" class="ms-auto" @click="open = false">
          Скасувати
        </Button>
        <!-- form-атрибут дозволяє кнопці жити поза <form> — саме тому форма
             не мусить володіти власною обгорткою -->
        <Button type="submit" :form="FORM_ID" :disabled="isSubmitting">
          {{ isEditing ? 'Зберегти' : 'Створити' }}
        </Button>
      </SheetFooter>
    </SheetContent>
  </Sheet>
</template>
```

- [ ] **Step 6: Перевірити типи й закомітити**

```bash
npx vue-tsc -p .nuxt/tsconfig.app.json --noEmit
npx eslint app/utils/lessonDraft.ts app/utils/__tests__/lessonDraft.spec.ts app/components/calendar/CalendarLessonSheet.vue --fix
git add app/utils/lessonDraft.ts app/utils/__tests__/lessonDraft.spec.ts app/components/calendar/CalendarLessonSheet.vue
git commit -m "$(cat <<'EOF'
feat(calendar): add CalendarLessonSheet bridging draft and lesson form

Шторка знає обидві мови — EventDraft і LessonFormValues — але не знає про
Supabase. Переклад драфта винесено в чисту draftToFormValues з тестами.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 6: `CalendarRoot` віддає редактор назовні

**Files:**
- Modify: `app/components/calendar/CalendarRoot.vue`
- Delete: `app/components/calendar/CalendarEventForm.vue`

**Interfaces:**
- Consumes: нічого нового
- Produces: подія `'open-editor': [draft: EventDraft<TMeta>]` замість пропа `builtInEditor` і події `save`

- [ ] **Step 1: Прибрати проп `builtInEditor` і подію `save`**

У `app/components/calendar/CalendarRoot.vue`:

1. З `withDefaults(defineProps<...>)` прибрати рядок `builtInEditor?: boolean` і відповідний дефолт `builtInEditor: true`.
2. У `defineEmits` замінити рядок `'save': [...]` на:

```ts
  'open-editor': [draft: EventDraft<TMeta>]
```

3. З імпортів прибрати `CalendarEventForm` і, якщо `Lesson` більше ніде не вжито, — `import type { Lesson } from '~~/types'`.

- [ ] **Step 2: Замінити внутрішній стан форми на емiт події**

Видалити рядки зі `isFormOpen`, `formDraft`, `openForm`, `onSubmitEvent` і переписати три обробники так:

```ts
function onCreateInSlot(draft: SlotDraft) {
  emit('slot-select', draft)
  emit('open-editor', { title: '', color: 'blue', startMs: draft.startMs, endMs: draft.endMs })
}

function onCreateFromHeader() {
  const reference = days.value.find(day => day.isToday) ?? days.value[0]!
  const nowMs = Date.now()
  const insideToday = nowMs >= reference.viewport.startMs && nowMs <= reference.viewport.endMs
  const startMs = snapMs(
    insideToday ? nowMs : reference.viewport.startMs + 9 * 60 * MS_PER_MINUTE,
    reference.bounds.startMs,
  )
  const endMs = startMs + DEFAULT_EVENT_MINUTES * MS_PER_MINUTE

  emit('slot-select', { dayKey: reference.key, startMs, endMs })
  emit('open-editor', { title: '', color: 'blue', startMs, endMs })
}

function onEditEvent(event: NormalizedEvent<TMeta>) {
  isPopoverOpen.value = false
  emit('open-editor', {
    id: event.id,
    title: event.title,
    description: event.description,
    location: event.location,
    color: event.color,
    startMs: event.startMs,
    endMs: event.endMs,
    // без цього редагування втрачало б group_id/student_id і мовчки
    // перетворювало групове заняття на індивідуальне
    meta: event.meta,
  })
}
```

Зверни увагу на сигнатуру `onEditEvent`: було `NormalizedEvent<unknown>`, стало `NormalizedEvent<TMeta>` — саме через `unknown` втрата `meta` й не спливала при перевірці типів.

- [ ] **Step 3: Прибрати рендер форми з шаблону**

У `<template>` видалити весь блок `<CalendarEventForm ... />`. У блоці `<CalendarEventPopover ... />` прибрати `v-if="builtInEditor"` — попап лишається завжди.

- [ ] **Step 4: Видалити старий компонент форми**

```bash
git rm app/components/calendar/CalendarEventForm.vue
```

- [ ] **Step 5: Перевірити типи**

```bash
npx vue-tsc -p .nuxt/tsconfig.app.json --noEmit
```

Очікувано: у `CalendarRoot.vue` помилок немає. Лишаються помилки в `app/pages/calendar-test.vue` і `app/pages/schedule/index.vue` — їх лагодить Task 7.

- [ ] **Step 6: Закомітити**

```bash
npx eslint app/components/calendar/CalendarRoot.vue --fix
git add app/components/calendar/CalendarRoot.vue app/components/calendar/CalendarEventForm.vue
git commit -m "$(cat <<'EOF'
refactor(calendar): hand the editor out of CalendarRoot via open-editor

CalendarRoot більше не володіє формою і не робить upsert над неповним
об'єктом. Драфт редагування тепер несе meta, тож редагування перестає
губити group_id/student_id.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 7: Складальник і сторінки

**Files:**
- Create: `app/components/schedule/LessonCalendar.vue`
- Modify: `app/pages/calendar-test.vue` (повний перепис)
- Modify: `app/pages/schedule/index.vue` (повний перепис: лишаються заголовок і фільтри)

**Interfaces:**
- Consumes: `CalendarRoot` (Task 6), `CalendarLessonSheet` (Task 5), мутації (Task 3), `useScheduleQuery` (наявна)
- Produces: компонент `LessonCalendar` з пропсами `{ groupId?: string, studentId?: string, locale?: string }`

- [ ] **Step 1: Створити `app/components/schedule/LessonCalendar.vue`**

```vue
<script setup lang="ts">
import type { CalendarEvent, CalendarEventAction, EventColor, EventDraft } from 'vue-calendar-core'
import type { LessonInput, LessonWithTarget } from '~~/types'
import { getLocalTimeZone } from '@internationalized/date'
import { computed, ref, shallowRef } from 'vue'
import { provideCalendarMessages, ukCalendarMessages } from 'vue-calendar-core'
import { toast } from 'vue-sonner'
import CalendarLessonSheet from '@/components/calendar/CalendarLessonSheet.vue'
import CalendarRoot from '@/components/calendar/CalendarRoot.vue'

const props = withDefaults(
  defineProps<{
    groupId?: string
    studentId?: string
    locale?: string
  }>(),
  { groupId: undefined, studentId: undefined, locale: 'uk-UA' },
)

const timeZone = getLocalTimeZone()

// Шторка — сусід CalendarRoot, а не його нащадок, тож CalendarDateInput/
// CalendarTimeInput усередині неї беруть словник саме звідси. Самому ж
// CalendarRoot словник треба передати пропом: він безумовно re-provide-ить
// власний, змерджений з англійськими дефолтами, і цей provide перекриває
provideCalendarMessages(() => ukCalendarMessages)

const dateRange = ref({
  from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
  to: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString(),
})

const scheduleParams = computed(() => ({
  ...dateRange.value,
  group_id: props.groupId || undefined,
  student_id: props.studentId || undefined,
  limit: 500,
}))

const { data: lessons } = useScheduleQuery(scheduleParams)
const createLesson = useCreateLessonMutation()
const updateLesson = useUpdateLessonMutation()
const cancelLesson = useCancelLessonMutation()

const isSubmitting = computed(() => createLesson.isPending.value || updateLesson.isPending.value)

const events = computed<CalendarEvent<LessonWithTarget>[]>(() =>
  (lessons.value ?? []).map(lessonToEvent))

function lessonToEvent(lesson: LessonWithTarget): CalendarEvent<LessonWithTarget> {
  return {
    id: lesson.id,
    title: lesson.title
      ?? lesson.group?.name
      ?? (lesson.student ? `${lesson.student.first_name} ${lesson.student.last_name}` : 'Заняття'),
    start: lesson.start_time,
    end: lesson.end_time,
    allDay: false,
    // group.color у БД — вільний hex, а CalendarEvent приймає лише фіксований
    // набір; нормальний мапінг hex→EventColor — окрема задача
    color: 'blue' as EventColor,
    location: lesson.location ?? undefined,
    meta: lesson,
  }
}

const isEditorOpen = shallowRef(false)
const editorDraft = shallowRef<EventDraft<LessonWithTarget> | null>(null)

function onOpenEditor(draft: EventDraft<LessonWithTarget>) {
  editorDraft.value = draft
  isEditorOpen.value = true
}

function onRangeChange({ from, to }: { from: Date, to: Date }) {
  dateRange.value = { from: from.toISOString(), to: to.toISOString() }
}

async function onSubmit({ id, values }: { id?: string, values: LessonInput }) {
  try {
    if (id)
      await updateLesson.mutateAsync({ id, ...values })
    else
      await createLesson.mutateAsync(values)

    isEditorOpen.value = false
    toast.success(id ? 'Заняття збережено' : 'Заняття створено')
  }
  catch (error) {
    toast.error(error instanceof Error ? error.message : 'Не вдалося зберегти заняття')
  }
}

async function onMove({ id, startMs, endMs, commit, reject }: {
  id: string
  startMs: number
  endMs: number
  commit: () => void
  reject: () => void
}) {
  try {
    await updateLesson.mutateAsync({
      id,
      start_time: new Date(startMs).toISOString(),
      end_time: new Date(endMs).toISOString(),
    })
    commit()
  }
  catch {
    reject()
  }
}

async function onRemove(payload: string | { id: string, commit: () => void, reject: () => void }) {
  // подія приходить і зі шторки (просто id), і з календаря (з commit/reject)
  const id = typeof payload === 'string' ? payload : payload.id
  try {
    await cancelLesson.mutateAsync(id)
    if (typeof payload !== 'string')
      payload.commit()
    isEditorOpen.value = false
    toast.success('Заняття скасовано')
  }
  catch {
    if (typeof payload !== 'string')
      payload.reject()
    else toast.error('Не вдалося скасувати заняття')
  }
}

function onError({ message }: { action: CalendarEventAction, message: string }) {
  toast.error(message)
}
</script>

<template>
  <ClientOnly>
    <CalendarRoot
      :events="events"
      :locale="locale"
      :time-zone="timeZone"
      :messages="ukCalendarMessages"
      @open-editor="onOpenEditor"
      @range-change="onRangeChange"
      @move="onMove"
      @remove="onRemove"
      @error="onError"
    />

    <CalendarLessonSheet
      v-model:open="isEditorOpen"
      :draft="editorDraft"
      :time-zone="timeZone"
      :locale="locale"
      :is-submitting="isSubmitting"
      @submit="onSubmit"
      @remove="onRemove"
    />
  </ClientOnly>
</template>
```

- [ ] **Step 2: Переписати `app/pages/calendar-test.vue`**

```vue
<script setup lang="ts">
import LessonCalendar from '@/components/schedule/LessonCalendar.vue'

useHead({ title: 'Календар' })

const filterGroupId = ref('')
const filterStudentId = ref('')
</script>

<template>
  <LessonCalendar
    :group-id="filterGroupId || undefined"
    :student-id="filterStudentId || undefined"
    locale="uk-UA"
  />
</template>
```

- [ ] **Step 3: Перевести `app/pages/schedule/index.vue` на `LessonCalendar`**

Замінити вміст файлу цілком:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import LessonCalendar from '~/components/schedule/LessonCalendar.vue'

definePageMeta({ middleware: ['subscription'] })
useHead({ title: 'Розклад' })

const filterGroupId = ref('')
const filterStudentId = ref('')

const groups = useGroupsQuery(ref({}))
const students = useStudentsQuery(ref({ limit: 200 }))
</script>

<template>
  <div class="space-y-6">
    <h1 class="text-3xl font-bold">
      Розклад
    </h1>

    <div class="flex gap-4">
      <div class="flex-1">
        <label class="mb-1 block text-sm font-medium">Група</label>
        <select
          v-model="filterGroupId"
          class="w-full rounded-md border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800"
        >
          <option value="">
            Всі групи
          </option>
          <option v-for="group in groups.data.value ?? []" :key="group.id" :value="group.id">
            {{ group.name }}
          </option>
        </select>
      </div>
      <div class="flex-1">
        <label class="mb-1 block text-sm font-medium">Учень</label>
        <select
          v-model="filterStudentId"
          class="w-full rounded-md border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800"
        >
          <option value="">
            Всі учні
          </option>
          <option
            v-for="student in students.data.value?.data ?? []"
            :key="student.id"
            :value="student.id"
          >
            {{ student.first_name }} {{ student.last_name }}
          </option>
        </select>
      </div>
    </div>

    <LessonCalendar
      :group-id="filterGroupId || undefined"
      :student-id="filterStudentId || undefined"
      locale="uk-UA"
    />
  </div>
</template>
```

Що зникає і чому:

- **Кнопка «+ Нове заняття»** — її замінює кнопка «Створити» у шапці самого календаря (`onCreateFromHeader`), яка ще й підставляє розумний час.
- **`ScheduleCalendar.vue`** більше не використовується цією сторінкою (це її єдиний споживач у проєкті), але сам компонент не видаляємо — це поза скоупом цієї роботи.
- **`filteredLessons`** — фільтрація дублювала серверну: `useScheduleQuery` уже приймає `group_id`/`student_id`, і `LessonCalendar` передає їх туди.
- **`onLessonSubmit` із приведеннями `as any`** — тепер сабміт іде через `LessonCalendar`, а типи сходяться без приведень.
- **Блоки «Завантаження розкладу…» і «Помилка»** — вони спиралися на дубльований `useScheduleQuery` на рівні сторінки. Свідомий компроміс: поки запит іде, користувач бачить порожню сітку календаря замість тексту. Якщо це заважатиме — індикатор варто додати всередину `LessonCalendar`, де живе сам запит, а не відновлювати дубль на сторінці.

- [ ] **Step 4: Перевірити типи й тести**

```bash
npx vue-tsc -p .nuxt/tsconfig.app.json --noEmit
npm test
```

Очікувано: у `vue-tsc` не лишилося жодної помилки у файлах цієї роботи — ні в `LessonForm.vue`, ні в `schedule/index.vue`, ні в `calendar-test.vue`, ні в `CalendarRoot.vue`, ні в `types/index.ts`. Базові помилки з `tsc-baseline.txt` (`ui/chart`, `ui/date-picker`, `ui/native-select`, `useGroupsQuery.ts`) лишаються — вони поза скоупом. Усі тести проходять.

- [ ] **Step 5: Закомітити**

```bash
npx eslint app/components/schedule/LessonCalendar.vue app/pages/calendar-test.vue app/pages/schedule/index.vue --fix
git add app/components/schedule/LessonCalendar.vue app/pages/calendar-test.vue app/pages/schedule/index.vue
git commit -m "$(cat <<'EOF'
feat(schedule): add LessonCalendar and move pages onto it

Складальник тримає календар, шторку й мутації; сторінки худнуть до
фільтрів. Самописний модал на fixed inset-0 зі /schedule видалено.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
EOF
)"
```

---

### Task 8: Наскрізна перевірка

**Files:** без змін коду (за винятком точкових виправлень, якщо щось спливе)

- [ ] **Step 1: Прогнати весь набір перевірок**

```bash
npm test
npx eslint app types --max-warnings 0
npx vue-tsc -p .nuxt/tsconfig.app.json --noEmit 2>&1 | grep -vFf .superpowers/sdd/2026-08-14-calendar-lesson-form/tsc-baseline.txt
```

Очікувано: тести зелені, ESLint чистий, а третя команда не друкує **жодного** рядка — це означає «нових помилок типів немає понад базові». Будь-яка помилка — фікс у цій же задачі, окремим комітом.

- [ ] **Step 2: Ручний прогін на `/calendar-test`**

```bash
npm run dev
```

Перевірити по списку, кожен пункт — окремо:

1. **Створення зі слота.** Протягнути по порожньому місцю → відкривається шторка з підставленими датою й часом → обрати «Групове» + групу → «Створити». Заняття з'являється в сітці **одразу**, до завершення запиту.
2. **Валідація XOR.** Створити заняття, не обравши групу → під селектом «Оберіть групу», сабміт не проходить.
3. **Валідація часу.** Виставити кінець раніше за початок → «Кінець має бути після початку» під полем часу завершення.
4. **Редагування зберігає тип заняття** (перевірка D2). Відкрити наявне *групове* заняття через попап → «Редагувати». Радіо має стояти на «Групове», у селекті — правильна група. Змінити тему → «Зберегти» → тип заняття не змінився.
5. **Повторне відкриття** (перевірка D4). Відкрити заняття A, закрити, відкрити заняття B → у формі дані B, не A.
6. **Повторення тільки при створенні.** У режимі створення блок «Повторення» видно; обравши «Щотижня», з'являється поле «Повторювати до», і без нього сабміт не проходить. У режимі редагування блоку немає.
7. **Перетягування.** Перетягнути заняття на іншу годину → воно лишається на новому місці після рефетчу.
8. **Скасування.** Кошик у шторці → заняття зникає, тост «Заняття скасовано».
9. **Відкат.** У DevTools → Network поставити offline, створити заняття → воно з'являється й **зникає**, з'являється тост з помилкою.

- [ ] **Step 3: Ручний прогін на `/schedule`**

Відкрити `/schedule` → календар рендериться, створення й редагування працюють так само. Старого модала на весь екран немає.

- [ ] **Step 4: Закомітити виправлення, якщо були**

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

## Мапа «дефект → задача»

| Дефект зі спеки | Закривається |
|-----------------|--------------|
| D1 `Invalid Date` при створенні | Task 1 (схема віддає ISO) + Task 3 (мутація не парсить час) |
| D2 втрата `meta` при редагуванні | Task 6 (Step 2) |
| D3 `upsert` зіпсованого запису | Task 6 (Step 2, `onSubmitEvent` видалено) |
| D4 `initialValues` не оновлюються | Task 4 (`watch` + `resetForm`) |
| D5 `lessonType` окремим `ref` | Task 1 (`lesson_type` у схемі) + Task 4 |
| D6 XOR без перевірки | Task 1 (`superRefine`) |
| D7 відсутнє `recurrence_end_date` | Task 4 (поле в шаблоні) |
| D8 подвійне збереження при збої серії | Task 3 (Step 1, окреме повідомлення) |
