<script setup lang="ts">
import type { CalendarEvent, CalendarEventAction, EventColor } from 'vue-calendar-core'
import type { LessonWithTarget } from '~~/types'
import { toast } from 'vue-sonner'
import CalendarRoot from '@/components/calendar/CalendarRoot.vue'

useHead({ title: 'Календар' })

const filterGroupId = ref('')
const filterStudentId = ref('')

const dateRange = ref({
  from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
  to: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString(),
})

const scheduleParams = computed(() => ({
  ...dateRange.value,
  group_id: filterGroupId.value || undefined,
  student_id: filterStudentId.value || undefined,
  limit: 500,
}))

const { data: lessons } = useScheduleQuery(scheduleParams)
const { mutateAsync: createLesson } = useCreateLessonMutation()
const { mutateAsync: updateLesson } = useUpdateLessonMutation()
const { mutateAsync: cancelLesson } = useCancelLessonMutation()

const events = computed<CalendarEvent<LessonWithTarget>[]>(() => (lessons.value ?? []).map(lessonToEvent))

async function onRangeChange({ from, to }: { from: Date, to: Date }) {
  dateRange.value = { from: from.toISOString(), to: to.toISOString() }
}

// const VALID_COLORS: EventColor[] = ['blue', 'green', 'red', 'amber', 'violet', 'slate']
function resolveColor(_?: string | null): EventColor {
  // group.color в БД — вільний string (hex), а CalendarEvent приймає лише
  // фіксований набір — тому просто fallback, поки нема нормального мапінгу hex→EventColor
  return 'blue'
}

function lessonToEvent(lesson: LessonWithTarget): CalendarEvent<LessonWithTarget> {
  return {
    id: lesson.id,
    title: lesson.title
      ?? lesson.group?.name
      ?? (lesson.student ? `${lesson.student.first_name} ${lesson.student.last_name}` : 'Заняття'),
    start: lesson.start_time,
    end: lesson.end_time,
    allDay: false,
    color: resolveColor(lesson.group?.color),
    location: lesson.location ?? undefined,
    meta: lesson, // важливо — саме meta несе TMeta
  }
}

async function onSave({ event, isNew, commit, reject }: {
  event: CalendarEvent<LessonWithTarget>
  isNew: boolean
  commit: () => void
  reject: () => void
}) {
  try {
    if (isNew) {
      // CalendarEvent не знає, group_id це чи student_id — треба тягнути
      // з форми створення окремо (filterGroupId/filterStudentId тут лише як приклад)
      await createLesson({
        title: event.title,
        group_id: filterGroupId.value || undefined,
        student_id: filterStudentId.value || undefined,
        start_time: event.start,
        end_time: event.end,
        location: event.location,
      })
    }
    else {
      await updateLesson({
        id: event.id,
        title: event.title,
        location: event.location,
        start_time: event.start,
        end_time: event.end,
      })
    }
    commit()
  }
  catch { reject() }
}

async function onMove({ id, startMs, endMs, commit, reject }: {
  id: string
  startMs: number
  endMs: number
  commit: () => void
  reject: () => void
}) {
  try {
    await updateLesson({
      id,
      start_time: new Date(startMs).toISOString(),
      end_time: new Date(endMs).toISOString(),
    })
    commit()
  }
  catch { reject() }
}

async function onRemove({ id, commit, reject }: {
  id: string
  commit: () => void
  reject: () => void
}) {
  try {
    await cancelLesson(id) // ставить is_cancelled: true, не видаляє рядок
    commit()
  }
  catch { reject() }
}

function onError({ message }: { action: CalendarEventAction, message: string }) {
  toast.error(message)
}
</script>

<template>
  <ClientOnly>
    <CalendarRoot
      :events="events"
      locale="uk-UA"
      @range-change="onRangeChange"
      @save="onSave"
      @move="onMove"
      @remove="onRemove"
      @error="onError"
    />
  </ClientOnly>
</template>
