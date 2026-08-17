<script setup lang="ts">
import type { CalendarEvent, CalendarEventAction, EventDraft } from 'vue-calendar-core'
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

const calendarMessages = { ...ukCalendarMessages, createEvent: 'Заняття' }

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
  include_cancelled: true,
}))

const { data: lessons, error: scheduleError } = useScheduleQuery(scheduleParams)
const createLesson = useCreateLessonMutation()
const updateLesson = useUpdateLessonMutation()
const cancelLesson = useCancelLessonMutation()

watch(scheduleError, (err) => {
  if (err)
    toast.error('Не вдалося завантажити розклад')
})

const isSubmitting = computed(() => createLesson.isPending.value || updateLesson.isPending.value)

const events = computed<CalendarEvent<LessonWithTarget>[]>(() =>
  (lessons.value ?? []).map(lessonToEvent))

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
      await updateLesson.mutateAsync({ id, ...values })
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
      :is-event-read-only="isCancelledEvent"
      @open-editor="onOpenEditor"
      @range-change="onRangeChange"
      @move="onMove"
      @remove="onRemove"
      @error="onError"
    >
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
    </CalendarRoot>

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
