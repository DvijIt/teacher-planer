<script setup lang="ts">
import type { CalendarEvent, CalendarEventAction, EventColor, EventDraft } from 'vue-calendar-core'
import type { LessonInput, LessonWithTarget } from '~~/types'
import { getLocalTimeZone } from '@internationalized/date'
import { computed, ref, shallowRef, watch } from 'vue'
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

// Словник бібліотеки говорить про «події», а тут у вчителя тільки заняття —
// кнопка створення в шапці має називатися доменним словом, бо вона замінила
// сторінкову «+ Нове заняття» і лишилась єдиним способом створити заняття з тулбару
const calendarMessages = { ...ukCalendarMessages, createEvent: 'Заняття' }

// CalendarRoot перекриває повідомлення для свого піддерева власним provide,
// який мерджиться з англійськими дефолтами, — тому йому словник передається
// окремо пропом нижче. А цей provide покриває шторку: вона сусід CalendarRoot,
// а не його нащадок, і без цього рядка її поля дати/часу лишились би англійськими
provideCalendarMessages(() => calendarMessages)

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

const { data: lessons, error: scheduleError } = useScheduleQuery(scheduleParams)
const createLesson = useCreateLessonMutation()
const updateLesson = useUpdateLessonMutation()
const cancelLesson = useCancelLessonMutation()

// Помилку сторінкового рівня прибрали разом з дублем запиту раніше в цій
// гілці — без цього невдалий фетч мовчки малює порожній календар, і вчитель
// не відрізнить "немає занять" від "не вдалося завантажити"
watch(scheduleError, (err) => {
  if (err)
    toast.error('Не вдалося завантажити розклад')
})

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
    if (id) {
      // Форма ховає блок повторення в режимі редагування, але схема все одно
      // віддає ці поля зі значеннями за замовчуванням — відправити їх означало б
      // мовчки стерти серію. Правки серій — окрема задача.
      const { recurrence: _recurrence, recurrence_end_date: _recurrenceEndDate, ...fields } = values
      await updateLesson.mutateAsync({ id, ...fields })
    }
    else {
      await createLesson.mutateAsync(values)
    }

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
      :messages="calendarMessages"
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
