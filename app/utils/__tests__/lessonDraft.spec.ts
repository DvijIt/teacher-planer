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

  it('бере тему з meta, а не з підпису події', () => {
    // draft.title — це підпис для сітки, у ньому вже «зашиті» запасні варіанти
    // (назва групи, ім'я учня, «Заняття»). Якби форма читала його, збереження
    // заняття без теми записало б заглушку в базу як справжню тему.
    const values = draftToFormValues(
      makeDraft({
        id: 'lesson-1',
        title: 'Заняття',
        meta: { group_id: 'group-1', title: null } as LessonWithTarget,
      }),
      TZ,
    )

    expect(values.title).toBe('')
  })
})
