<script setup lang="ts">
import type { CalendarEvent, CalendarEventAction, EventDraft } from 'vue-calendar-core'
import type { DeleteLessonScope, LessonInput, LessonWithTarget } from '~~/types'
import { getLocalTimeZone } from '@internationalized/date'
import { Ban, Pencil, RotateCcw, Trash2 } from '@lucide/vue'
import { computed, ref, shallowRef, watch } from 'vue'
import { provideCalendarMessages, ukCalendarMessages } from 'vue-calendar-core'
import { toast } from 'vue-sonner'
import CalendarLessonSheet from '@/components/calendar/CalendarLessonSheet.vue'
import CalendarRoot from '@/components/calendar/CalendarRoot.vue'
import DeleteLessonDialog from './DeleteLessonDialog.vue'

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
const deleteLesson = useDeleteLessonMutation()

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

function onError({ message }: { action: CalendarEventAction, message: string }) {
  toast.error(message)
}

const isDeleteDialogOpen = shallowRef(false)
const lessonToDelete = shallowRef<LessonWithTarget | null>(null)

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
      @error="onError"
    >
      <template #event-content="{ event, timeLabel, isCompact, timeAttrs }">
        <span
          class="event-card__title min-w-0 truncate font-medium"
          :class="isCancelledEvent(event) ? 'line-through opacity-70' : undefined"
        >{{ event.title }}</span>
        <!-- Spreading timeAttrs is mandatory: while dragging, useEventDrag
             writes the time straight into this node, bypassing Vue -->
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
    </CalendarRoot>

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

    <DeleteLessonDialog
      v-model:open="isDeleteDialogOpen"
      :lesson="lessonToDelete"
      @confirm="onDeleteConfirm"
    />
  </ClientOnly>
</template>
