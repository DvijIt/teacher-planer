# Форма заняття в календарі — розбір `CalendarEventForm` на шари

**Date:** 2026-08-14
**Author:** Claude Code
**Status:** Design Approved
**Scope:** Доменна форма заняття для календаря: схема, компоненти, оптимістичні мутації

---

## 1. Проблема

`app/components/calendar/CalendarEventForm.vue` намагається бути трьома речами одночасно:
шторкою календаря (`Sheet` + `EventDraft`), доменною формою заняття (групи, учні,
повторення) і мапером часу (`startMs` ↔ `start_date` + `start_time`). Три причини для
змін в одному файлі — звідси й набір дефектів, зафіксованих нижче.

Паралельно в проєкті вже існує друга форма заняття —
`app/components/schedule/LessonForm.vue` (голі `<input>`, запис у `values` в обхід
VeeValidate) всередині самописного модала в `app/pages/schedule/index.vue`. Дві форми
для однієї сутності гарантовано розійдуться.

### 1.1 Дефекти, які закриває цей дизайн

| # | Де | Суть |
|---|----|------|
| D1 | `types/forms.ts` + `useCreateLessonMutation.ts` | Схема віддає `start_time: "09:30"`, мутація робить `new Date(payload.start_time)` → `Invalid Date`. Створення заняття з форми не працює. |
| D2 | `CalendarRoot.vue:140` | `onEditEvent` не переносить `meta` у драфт → `draft.meta.group_id` завжди `undefined`, редагування мовчки перетворює групове заняття на індивідуальне. Не спіймалось типами, бо `formDraft` оголошено як `EventDraft`, а не `EventDraft<TMeta>`. |
| D3 | `CalendarRoot.vue:158` | `onSubmitEvent` робить `events.upsert(merged)` над об'єктом без `id`/`start`/`end` — форма їх не емітить. У сітку пишеться зіпсований запис. |
| D4 | `CalendarEventForm.vue:78` | `useForm({ initialValues: initialValues.value })` обчислюється один раз при монтуванні — відкриття форми на другому занятті показує дані першого. |
| D5 | `CalendarEventForm.vue:112` | `lessonType` — окремий `ref`, ініціалізований з пропа один раз; не реагує на зміну драфта. `FormField name="lesson-type"` при цьому не є полем форми. |
| D6 | `types/forms.ts:24` | XOR `group_id`/`student_id` задекларований коментарем, але не перевіряється (на відміну від `homeworkSchema`, де є `.refine`). Компенсується ручним заниленням в `onSubmit`. |
| D7 | `CalendarEventForm.vue` | Поле `recurrence_end_date` є в схемі, але відсутнє в шаблоні — серію неможливо обмежити датою. |
| D8 | `useCreateLessonMutation.ts:38` | При `recurrence !== 'none'` помилка `/api/schedule/generate` кидається **після** успішного інсерту: заняття в БД є, користувач бачить «не вдалось» і тисне «зберегти» вдруге → дубль. |

---

## 2. Прийняті рішення

1. **`vue-shadcn-full-calendar` — заготовка під цей проєкт**, не публічна бібліотека.
   `app/components/calendar/*` вважаємо кодом застосунку; пакет `vue-calendar-core`
   (`file:../vue-shadcn-full-calendar/packages/core`) не чіпаємо — він і так нейтральний.
2. **Оптимізм живе в мутаціях** (`onMutate` + rollback), а не у внутрішньому сховищі
   `CalendarRoot`. Єдине джерело істини — кеш TanStack Query.
3. **Одна схема з `.transform`**: UI редагує дату й час окремо, на виході — ISO, рівно
   той тип, який їсть мутація.
4. **Повторення — тільки при створенні.** У режимі редагування блок `recurrence`
   прихований; редагується завжди одне заняття. Вибір «це заняття / вся серія» —
   поза скоупом.

---

## 3. Архітектура

Три шари відповідальності плюс тонкий компонент-складальник, кожен зі своїм контрактом:

| Шар | Файл | Знає про | Не знає про |
|-----|------|----------|-------------|
| Ядро календаря | `vue-calendar-core` (пакет) | сітку, жести, розкладку | домен |
| Міст | `app/components/calendar/CalendarLessonSheet.vue` | `EventDraft` ↔ `LessonFormValues` | Supabase |
| Домен | `app/components/schedule/LessonForm.vue` | поля заняття, валідацію | календар, `Sheet`, Supabase |
| Складання | `app/components/schedule/LessonCalendar.vue` | усе разом + мутації | — |

Док-коментар до `EventDraft.meta` у пакеті прямо описує цей сценарій:
*«Редактор, який дописав собі своє поле, кладе його значення сюди»* — тобто `meta` є
офіційним каналом для `Lesson`.

### 3.1 Потік даних

```
useScheduleQuery ──> lessonToEvent ──> CalendarRoot<LessonWithTarget>
                                            │ @open-editor(draft із meta: Lesson)
                                            ▼
                                   CalendarLessonSheet
                                      │        ▲
                       initialValues  ▼        │ LessonInput (ISO)
                                    LessonForm ┘
                                            │
      LessonCalendar ──> useCreateLessonMutation / useUpdateLessonMutation
                          (optimistic onMutate + rollback) ──> invalidate schedule
```

Ключовий принцип: **форма не володіє своєю обгорткою**. Саме через порушення цього
принципу поточний `CalendarEventForm` і став тришаровим.

---

## 4. Схема й типи

`types/forms.ts`. Схема стає фабрикою, бо для склеювання дати й часу в ISO потрібна
таймзона, а вона приходить пропом.

```ts
import { parseDateTime } from '@internationalized/date'

const RECURRENCES = ['none', 'daily', 'weekly', 'biweekly', 'monthly'] as const

export function createLessonFormSchema(timeZone: string) {
  const toIso = (date: string, time: string) =>
    parseDateTime(`${date}T${time}`).toDate(timeZone).toISOString()

  return z.object({
    lesson_type: z.enum(['group', 'student']),
    group_id: z.string().uuid().nullable().default(null),
    student_id: z.string().uuid().nullable().default(null),
    title: z.string().trim().max(300, 'Тема — до 300 символів').optional(),
    start_date: z.string().min(1, 'Вкажіть дату'),
    start_time: z.string().min(1, 'Вкажіть час'),
    end_date: z.string().min(1, 'Вкажіть дату'),
    end_time: z.string().min(1, 'Вкажіть час'),
    location: z.string().trim().max(500).nullable().default(null),
    is_online: z.boolean().default(true),
    recurrence: z.enum(RECURRENCES).default('none'),
    recurrence_end_date: z.string().date().nullable().default(null),
  })
    .superRefine((v, ctx) => {
      if (v.lesson_type === 'group' && !v.group_id)
        ctx.addIssue({ code: 'custom', path: ['group_id'], message: 'Оберіть групу' })
      if (v.lesson_type === 'student' && !v.student_id)
        ctx.addIssue({ code: 'custom', path: ['student_id'], message: 'Оберіть учня' })
      if (toIso(v.end_date, v.end_time) <= toIso(v.start_date, v.start_time))
        ctx.addIssue({ code: 'custom', path: ['end_time'], message: 'Кінець має бути після початку' })
      if (v.recurrence !== 'none' && !v.recurrence_end_date)
        ctx.addIssue({ code: 'custom', path: ['recurrence_end_date'], message: 'Вкажіть дату завершення' })
    })
    .transform(v => ({
      title: v.title || null,
      group_id: v.lesson_type === 'group' ? v.group_id : null,
      student_id: v.lesson_type === 'student' ? v.student_id : null,
      start_time: toIso(v.start_date, v.start_time),
      end_time: toIso(v.end_date, v.end_time),
      location: v.location || null,
      is_online: v.is_online,
      recurrence: v.recurrence,
      recurrence_end_date: v.recurrence !== 'none' ? v.recurrence_end_date : null,
    }))
}

type LessonFormSchema = ReturnType<typeof createLessonFormSchema>
export type LessonFormValues = z.input<LessonFormSchema>   // те, що редагує UI
export type LessonInput = z.output<LessonFormSchema>       // те, що їсть мутація

export type CreateLessonPayload = LessonInput
export type UpdateLessonPayload = { id: string } & Partial<LessonInput>
```

Що це закриває:

- **D1** — мутація фізично не бачить типу з полем `start_time: "09:30"`.
- **D6** — XOR перевіряється через дискримінант `lesson_type`, а `transform` зануляє
  «протилежний» id. Ручне занилення в `onSubmit` зникає.
- **D5** — `lesson_type` стає звичайним полем форми, яке підхоплює `resetForm`.
- `parseDateTime(...).toDate(tz)` коректно переживає переходи на літній/зимовий час,
  чого `new Date(\`${date}T${time}\`)` не робить.
- `teacher_id` зникає з `CreateLessonPayload` — його й так ставить мутація з
  `useSupabaseUser()`, у типі він лише вводив в оману.

---

## 5. Контракти компонентів

### 5.1 `app/components/schedule/LessonForm.vue`

Єдина причина для змін: «які поля має заняття і як вони валідуються».

```ts
const props = defineProps<{
  initialValues?: Partial<LessonFormValues>
  timeZone: string
  locale: string
  mode?: 'create' | 'edit'   // 'edit' ховає блок повторення
  formId?: string            // щоб кнопка ззовні могла сабмітити
}>()

const emit = defineEmits<{ submit: [payload: LessonInput] }>()
```

Три механізми:

1. **Реактивна схема:**
   `validationSchema: computed(() => toTypedSchema(createLessonFormSchema(props.timeZone)))`.
2. **Скидання при зміні драфта** (закриває D4):
   `watch(() => props.initialValues, values => resetForm({ values: withFormDefaults(values) }), { immediate: true })`,
   де `withFormDefaults` — локальна функція компонента, яка домішує дефолти до
   `Partial<LessonFormValues>` (порожній `title`, `is_online: true`, `recurrence: 'none'`),
   щоб `resetForm` завжди отримував повний набір полів.
   Саме `resetForm`, а не `:key` на компоненті — перемонтування скидає фокус і ламає
   анімацію шторки.
3. **Сабміт кнопкою ззовні:** форма рендерить `<form :id="formId">`, кнопка у футері
   `Sheet` — `<Button type="submit" :form="formId">`. Рідний HTML-механізм замість
   `defineExpose`; саме він дозволяє формі не володіти обгорткою.

Поля: `lesson_type` (RadioGroup) → `group_id` / `student_id` (Select, взаємовиключно) →
`title` → початок (дата + час) → кінець (дата + час) → `location` → `is_online` →
`recurrence`, і `recurrence_end_date` під умовою `recurrence !== 'none'` (закриває D7).

Стара реалізація на голих `<input>` видаляється: `v-model="values.group_id"` — це запис
у стан форми повз валідатор, через що `errors` і `touched` живуть окремо від значень.

### 5.2 `app/components/calendar/CalendarLessonSheet.vue`

Єдина причина для змін: «як драфт календаря перекладається у значення форми».

```ts
const props = defineProps<{
  draft: EventDraft<LessonWithTarget> | null
  timeZone: string
  locale: string
  isSubmitting?: boolean
}>()

const open = defineModel<boolean>('open', { required: true })

const emit = defineEmits<{
  submit: [payload: { id?: string, values: LessonInput }]
  remove: [id: string]
}>()
```

Уся змістовна робота — одна чиста функція, винесена з компонента заради тесту:

```ts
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
  }
}
```

Решта компонента — хром: `SheetHeader` із заголовком за `Boolean(draft?.id)`,
`SheetFooter` з кошиком / скасувати / зберегти.

### 5.3 Зміни в `app/components/calendar/CalendarRoot.vue`

1. **Перенести `meta` у драфт** (закриває D2) і уточнити тип `formDraft` до
   `EventDraft<TMeta>`:
   ```diff
    function onEditEvent(event: NormalizedEvent<TMeta>) {
      isPopoverOpen.value = false
      openForm({
        id: event.id,
        title: event.title,
        ...
   +    meta: event.meta,
      })
    }
   ```
2. **Календар перестає володіти редактором.** Проп `builtInEditor` і захардкоджений
   `CalendarEventForm` замінюються однією подією:
   ```ts
   'open-editor': [draft: EventDraft<TMeta>]  // draft.id є ⇒ редагування, немає ⇒ створення
   ```
   `onCreateInSlot`, `onCreateFromHeader`, `onEditEvent` емітять її замість `openForm`.
   `CalendarEventPopover` лишається всередині — він доменно-нейтральний і є частиною UX
   сітки.
3. **`onSubmitEvent` і подія `save` видаляються** (закриває D3). `move` і `remove` із
   `commit`/`reject` лишаються: там відкат стосується жесту перетягування, тобто
   внутрішнього стану сітки, і дублем до кешу не є.

`CalendarEventForm.vue` після цього видаляється.

### 5.4 `app/components/schedule/LessonCalendar.vue`

```vue
<CalendarRoot
  :events="events"
  :locale="locale"
  @open-editor="draft => { editorDraft = draft; isEditorOpen = true }"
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
```

`onSubmit({ id, values })` — це `id ? updateLesson({ id, ...values }) : createLesson(values)`,
без жодного мапінгу: `values` уже має рівно ту форму, яку їсть мутація.

Сторінки `calendar-test.vue` і `schedule/index.vue` худнуть до фільтрів +
`<LessonCalendar>`; самописний модал на `fixed inset-0` у `schedule/index.vue`
видаляється.

---

## 6. Оптимістичні мутації

### 6.1 `app/utils/scheduleCache.ts`

Кеш розкладу розбитий по ключах з фільтрами (`queryKeys.schedule.list(filters)`), тому
оптимістичний запис треба класти в кожен кеш, чиї фільтри цьому заняттю відповідають —
інакше створене заняття з'явиться у вкладці, відфільтрованій по іншій групі.

```ts
export function matchesScheduleFilters(lesson: Lesson, filters?: ScheduleQueryParams): boolean {
  if (!filters) return true
  if (filters.group_id && lesson.group_id !== filters.group_id) return false
  if (filters.student_id && lesson.student_id !== filters.student_id) return false
  if (filters.from && lesson.start_time < filters.from) return false
  if (filters.to && lesson.start_time > filters.to) return false
  if (!filters.include_cancelled && lesson.is_cancelled) return false
  return true
}

/** Патчить усі кеші розкладу і повертає snapshot для відкату. */
export function patchScheduleCaches(
  queryClient: QueryClient,
  patch: (lessons: Lesson[], filters?: ScheduleQueryParams) => Lesson[],
): [QueryKey, Lesson[] | undefined][]

export function restoreScheduleCaches(
  queryClient: QueryClient,
  snapshot: [QueryKey, Lesson[] | undefined][] | null | undefined,
): void
```

Порядок сортування дублює `useScheduleQuery` (`order('start_time')`), тому вставка
завершується `.sort(byStartTime)` — інакше нове заняття стрибне на місце після рефетчу.

Це чиста логіка без Vue, тому `app/utils/` (поруч із наявним `app/utils/__tests__`), а
не composable.

### 6.2 `useCreateLessonMutation`

```ts
onMutate: async (payload) => {
  // серії генерує сервер (/api/schedule/generate) — вгадувати їх на клієнті марно
  if (payload.recurrence !== 'none') return { snapshot: null }

  await queryClient.cancelQueries({ queryKey: queryKeys.schedule.all })

  const optimistic: Lesson = {
    id: crypto.randomUUID(),
    teacher_id: user.value!.sub,
    ...payload,
    is_cancelled: false,
    created_at: new Date().toISOString(),
  }

  const snapshot = patchScheduleCaches(queryClient, (lessons, filters) =>
    matchesScheduleFilters(optimistic, filters)
      ? [...lessons, optimistic].sort(byStartTime)
      : lessons)

  return { snapshot }
},
onError: (_err, _vars, ctx) => restoreScheduleCaches(queryClient, ctx?.snapshot),
onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.schedule.all }),
```

`cancelQueries` тут не косметика: без нього запит, що вже летить, приземлиться після
оптимістичного патча і затре його старими даними.

**D8:** повідомлення про помилку `/api/schedule/generate` має відрізнятись від помилки
інсерту — «заняття створено, але серію не згенеровано», інакше користувач тисне
«зберегти» вдруге й отримує дубль.

### 6.3 `useUpdateLessonMutation`

Payload розширюється до `UpdateLessonPayload`; додаються `group_id` і `student_id` — без
них перемикання групового заняття на індивідуальне у формі не доїде до БД. `onMutate`
мерджить поля у знайдене заняття; той самий `snapshot` / `onError` / `onSettled`.

### 6.4 `useCancelLessonMutation`

Додається такий самий оптимістичний блок — прибрати заняття з кешів. Це не конфліктує з
`commit`/`reject` у `CalendarRoot`: там відкочується внутрішнє сховище сітки після жесту,
тут — кеш запиту; після `invalidate` обидва сходяться в одну істину.

---

## 7. Тестування

Пріоритет за співвідношенням «цінність / крихкість» — від чистих функцій до компонентів.

**`tests/unit/types/lessonFormSchema.spec.ts`** — найцінніше, бо схема тепер несе всі
бізнес-правила:

- `lesson_type: 'group'` без `group_id` → issue на шляху `group_id`; те саме для учня;
- `transform` зануляє «протилежний» id (обрали групу → `student_id` став `null`);
- `end <= start` → issue на `end_time`; рівні дата-час теж помилка;
- `start_date: '2026-03-29'`, `start_time: '03:30'`, `Europe/Kyiv` — доба переходу на
  літній час: ISO на виході коректний, тривалість не поїхала на годину;
- `recurrence: 'weekly'` без `recurrence_end_date` → issue;
- `recurrence: 'none'` → `recurrence_end_date` занулюється.

**`app/utils/__tests__/scheduleCache.spec.ts`** — `matchesScheduleFilters` по кожному
фільтру окремо; `patchScheduleCaches` повертає snapshot, який відновлює вихідний стан
один-в-один.

**`draftToFormValues`** — драфт із `meta.group_id` → `lesson_type: 'group'`; драфт без
`meta` (створення зі слота) → дефолти; `startMs` → правильні `start_date` / `start_time`
у заданій таймзоні.

**`tests/unit/composables/`** — за зразком наявних `useCreateGroupMutation.spec.ts`:
успішний шлях і що `onError` повертає кеш у попередній стан.

Компонентні тести самої форми свідомо не пишемо: VeeValidate + shadcn дають високу
крихкість при низькій віддачі, а вся логіка з них винесена в чисті функції вище.

---

## 8. Зміни у файлах

| Дія | Файл |
|-----|------|
| Змінити | `types/forms.ts` — фабрика схеми, `LessonFormValues` / `LessonInput`, payload-типи |
| Переписати | `app/components/schedule/LessonForm.vue` — shadcn + VeeValidate, без обгортки |
| Створити | `app/components/calendar/CalendarLessonSheet.vue` |
| Створити | `app/components/schedule/LessonCalendar.vue` |
| Створити | `app/utils/scheduleCache.ts` |
| Змінити | `app/components/calendar/CalendarRoot.vue` — `meta` у драфт, `open-editor`, прибрати `save`/`builtInEditor` |
| Змінити | `app/composables/mutations/useCreateLessonMutation.ts`, `useUpdateLessonMutation.ts`, `useCancelLessonMutation.ts` |
| Змінити | `app/pages/calendar-test.vue`, `app/pages/schedule/index.vue` |
| Видалити | `app/components/calendar/CalendarEventForm.vue` |

---

## 9. Поза скоупом

- Вибір «це заняття / вся серія» при редагуванні повторюваного заняття (потребує
  поля-зв'язку серії в БД і доробки `useUpdateLessonMutation`).
- Мапінг `group.color` (вільний hex у БД) на фіксований `EventColor` календаря — зараз
  усі події сині через `resolveColor()`, це окрема задача.
- Прив'язка домашніх завдань до заняття у формі.
- `CalendarEventPopover` — лишається як є.

---

## 10. Ризики

**`.transform` у VeeValidate.** `handleSubmit` віддає вихідний (трансформований) тип, а
реактивний `values` лишається у вхідному — це очікувано, але про це треба пам'ятати при
читанні стану форми в шаблоні.

**Оптимістична вставка й фільтр діапазону.** Якщо користувач створює заняття поза
поточним видимим діапазоном, `matchesScheduleFilters` його відсіє й воно не з'явиться до
`invalidate`. Це правильна поведінка (заняття справді поза видимим тижнем), але виглядає
як «нічого не сталося» — варто лишити тост про успіх.

**Тимчасовий `id` при створенні.** Оптимістичний запис має `crypto.randomUUID()`, який не
збігається з реальним id із БД. Між `onMutate` і `onSettled` дії над цим записом
(перетягування, скасування) підуть у неіснуючий рядок. Вікно коротке; якщо стане
проблемою — блокувати взаємодію з подіями, що мають прапорець `isOptimistic`.
