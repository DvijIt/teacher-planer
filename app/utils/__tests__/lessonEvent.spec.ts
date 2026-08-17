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
