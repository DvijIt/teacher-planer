import type { EventDraft } from 'vue-calendar-core'
import type { LessonWithTarget } from '~~/types'
import { describe, expect, it } from 'vitest'
import { defaultRecurrenceEndDate, draftToFormValues } from '../lessonDraft'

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

describe('draftToFormValues — повторення', () => {
  it('бере ритм із meta, а не вважає його завжди відсутнім', () => {
    const values = draftToFormValues(
      makeDraft({
        id: 'lesson-1',
        meta: {
          group_id: 'group-1',
          recurrence: 'weekly',
          recurrence_end_date: '2026-09-01',
        } as LessonWithTarget,
      }),
      TZ,
    )

    expect(values.recurrence).toBe('weekly')
    expect(values.recurrence_end_date).toBe('2026-09-01')
  })

  it('підставляє рік для серії, у якої в базі немає дати завершення', () => {
    // Схема вимагає recurrence_end_date, коли ритм не «none», а сервер
    // дозволяв null і мовчки дефолтив рік. Без підстановки така серія
    // відкривалася б із порожнім обов'язковим полем і не давала б зберегти.
    const values = draftToFormValues(
      makeDraft({
        id: 'lesson-1',
        meta: {
          group_id: 'group-1',
          recurrence: 'weekly',
          recurrence_end_date: null,
        } as LessonWithTarget,
      }),
      TZ,
    )

    expect(values.recurrence).toBe('weekly')
    expect(values.recurrence_end_date).toBe('2027-06-15')
  })

  it('лишає повторення вимкненим для драфта без meta', () => {
    const values = draftToFormValues(makeDraft(), TZ)

    expect(values.recurrence).toBe('none')
    expect(values.recurrence_end_date).toBeNull()
  })
})

describe('defaultRecurrenceEndDate', () => {
  const startMs = Date.parse('2026-06-15T07:00:00.000Z') // 10:00 Київ

  it('повертає null, коли повторення немає', () => {
    expect(defaultRecurrenceEndDate(startMs, 'none', TZ)).toBeNull()
    expect(defaultRecurrenceEndDate(startMs, null, TZ)).toBeNull()
    expect(defaultRecurrenceEndDate(startMs, undefined, TZ)).toBeNull()
  })

  it('повертає дату через рік у таймзоні вчителя', () => {
    expect(defaultRecurrenceEndDate(startMs, 'weekly', TZ)).toBe('2027-06-15')
  })

  it('рахує дату в заданій таймзоні, а не в зоні рушія', () => {
    // 22:30 UTC — це вже наступна доба в Києві, тож рік від «16 червня»,
    // а не від «15 червня»
    const lateMs = Date.parse('2026-06-15T22:30:00.000Z')

    expect(defaultRecurrenceEndDate(lateMs, 'weekly', TZ)).toBe('2027-06-16')
  })
})
