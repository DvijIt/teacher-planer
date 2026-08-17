import type { CalendarEvent, EventColor } from 'vue-calendar-core'
import type { LessonWithTarget } from '~~/types'

export function lessonTitle(lesson: LessonWithTarget): string {
  return lesson.title
    ?? lesson.group?.name
    ?? (lesson.student ? `${lesson.student.first_name} ${lesson.student.last_name}` : 'Заняття')
}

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

export function isCancelledEvent(event: { meta?: LessonWithTarget | null }): boolean {
  return Boolean(event.meta?.is_cancelled)
}
