<script setup lang="ts">
import type {
  CalendarOptions,
  DateSelectInfo,
  DatesSetInfo,
  EventClickInfo,
  EventDropInfo,
  EventResizeDoneInfo,
} from '@fullcalendar/vue3'

import type { Lesson } from '~~/types'
import FullCalendar from '@fullcalendar/vue3'
import dayGridPlugin from '@fullcalendar/vue3/daygrid'
import interactionPlugin from '@fullcalendar/vue3/interaction'
import listPlugin from '@fullcalendar/vue3/list'
import themePlugin from '@fullcalendar/vue3/themes/monarch'
import timeGridPlugin from '@fullcalendar/vue3/timegrid'

// stylesheets — required for v7 (CSS is no longer bundled automatically)
import '@fullcalendar/vue3/skeleton.css' // always needed
import '@fullcalendar/vue3/themes/monarch/palettes/purple.css' // theme's palette
import '@fullcalendar/vue3/themes/monarch/theme.css' // chosen theme

const props = defineProps<{
  lessons: Lesson[]
}>()

const emit = defineEmits<{
  'create': [
    payload: {
      startsAt: Date
      endsAt: Date
    },
  ]
  'edit': [lesson: Lesson]
  'move': [
    payload: {
      lesson: Lesson
      startsAt: Date
      endsAt: Date
      revert: () => void
    },
  ]
  'resize': [
    payload: {
      lesson: Lesson
      startsAt: Date
      endsAt: Date
      revert: () => void
    },
  ]
  'range-change': [
    payload: {
      start: Date
      end: Date
    },
  ]
}>()

const events = computed(() => {
  return props.lessons.map(lesson => ({
    id: lesson.id,
    title: lesson.title ?? undefined,
    start: lesson.start_time,
    end: lesson.end_time,
    extendedProps: {
      lesson,
    },
  }))
})

function handleSelect(info: DateSelectInfo) {
  emit('create', {
    startsAt: info.start,
    endsAt: info.end,
  })
}

function handleEventClick(info: EventClickInfo) {
  const lesson = info.event.extendedProps.lesson as Lesson
  emit('edit', lesson)
}

function handleEventDrop(info: EventDropInfo) {
  const lesson = info.event.extendedProps.lesson as Lesson

  if (!info.event.start || !info.event.end) {
    info.revert()
    return
  }

  emit('move', {
    lesson,
    startsAt: info.event.start,
    endsAt: info.event.end,
    revert: info.revert,
  })
}

function handleEventResize(info: EventResizeDoneInfo) {
  const lesson = info.event.extendedProps.lesson as Lesson

  if (!info.event.start || !info.event.end) {
    info.revert()
    return
  }

  emit('resize', {
    lesson,
    startsAt: info.event.start,
    endsAt: info.event.end,
    revert: info.revert,
  })
}

function handleDatesSet(info: DatesSetInfo) {
  emit('range-change', {
    start: info.start,
    end: info.end,
  })
}

const calendarOptions: CalendarOptions = {
  plugins: [
    themePlugin,
    interactionPlugin,
    dayGridPlugin,
    timeGridPlugin,
    listPlugin,
  ],
  initialView: 'timeGridWeek',
  locale: 'locale',
  firstDay: 1,
  nowIndicator: true,
  selectable: true,
  editable: true,
  eventResizableFromStart: true,

  height: 'auto',
  slotDuration: '00:30:00',
  snapDuration: '00:15:00',
  allDaySlot: false,
  headerToolbar: {
    left: 'prev,next today',
    center: 'title',
    right: 'dayGridMonth,timeGridWeek,timeGridDay,list',
  },
  select: handleSelect,
  eventClick: handleEventClick,
  eventDrop: handleEventDrop,
  eventResize: handleEventResize,
  datesSet: handleDatesSet,
  initialEvents: [
    {
      title: 'Reunión de proyecto',
      start: new Date(2026, 7, 17, 10, 0),
      end: new Date(2026, 7, 17, 12, 0),
      color: '#3788d8',
    },
    {
      title: 'Almuerzo con cliente',
      start: new Date(2026, 7, 18, 13, 0),
      end: new Date(2026, 7, 18, 14, 30),
      color: '#f08c00',
    },
    {
      title: 'Revisión de sprint',
      start: new Date(2026, 7, 19, 9, 0),
      end: new Date(2026, 7, 19, 11, 0),
      color: '#23c6c8',
    },
    {
      title: 'Presentación de producto',
      start: new Date(2026, 7, 20),
      allDay: true,
      color: '#1ab394',
    },
    {
      title: 'Capacitación equipo',
      start: new Date(2026, 7, 21, 14, 0),
      end: new Date(2026, 7, 21, 17, 0),
      color: '#9c27b0',
    },
    {
      title: 'Revisión de código',
      start: new Date(2026, 7, 15, 11, 0),
      end: new Date(2026, 7, 15, 12, 30),
      color: '#e91e63',
    },
    {
      title: 'Planificación semanal',
      start: new Date(2026, 7, 15, 9, 0),
      end: new Date(2026, 7, 15, 10, 30),
      color: '#673ab7',
    },
    {
      title: 'Conferencia desarrollo web',
      start: new Date(2026, 7, 22),
      end: new Date(2026, 7, 24),
      allDay: true,
      color: '#ff5722',
    },
    {
      title: 'Entrega de proyecto',
      start: new Date(2026, 7, 30),
      allDay: true,
      color: '#e53935',
    },
    {
      title: 'Reunión de departamento',
      start: new Date(2026, 7, 25, 15, 30),
      end: new Date(2026, 7, 25, 16, 30),
      color: '#4caf50',
    },
  ],
}
</script>

<template>
  <FullCalendar
    :options="{
      ...calendarOptions,
      events,
    }"
  />
</template>
