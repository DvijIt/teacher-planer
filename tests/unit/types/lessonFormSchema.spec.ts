import { describe, expect, it } from 'vitest'
import { createLessonFormSchema, lessonFormValuesToInput } from '~~/types'

const TZ = 'Europe/Kyiv'

function baseValues(overrides: Record<string, unknown> = {}) {
  return {
    lesson_type: 'group',
    group_id: '11111111-1111-4111-8111-111111111111',
    student_id: null,
    title: '  Дроби  ',
    start_date: '2026-06-15',
    start_time: '10:00',
    end_date: '2026-06-15',
    end_time: '11:30',
    location: 'Zoom',
    is_online: true,
    recurrence: 'none',
    recurrence_end_date: null,
    ...overrides,
  }
}

describe('createLessonFormSchema', () => {
  const schema = createLessonFormSchema(TZ)

  it('не змінює форму значень при розборі', () => {
    // Це головна вимога до схеми, а не косметика. VeeValidate у resetForm
    // викликає schema.cast, а cast у Zod-адаптері — це schema.parse. Якби
    // схема трансформувала об'єкт, кожне повторне відкриття валідної форми
    // клало б у її стан вихід схеми: вибір дати ставав би порожнім, а поле
    // часу показувало б повний ISO замість «10:00».
    const result = schema.safeParse(baseValues())

    expect(result.success).toBe(true)
    expect(result.data!.start_date).toBe('2026-06-15')
    expect(result.data!.start_time).toBe('10:00')
    expect(result.data!.end_date).toBe('2026-06-15')
    expect(result.data!.end_time).toBe('11:30')
    expect(Object.keys(result.data!).sort()).toEqual(Object.keys(baseValues()).sort())
  })

  it('обрізає пробіли в темі', () => {
    expect(schema.safeParse(baseValues()).data!.title).toBe('Дроби')
  })

  it('вимагає групу для групового заняття', () => {
    const result = schema.safeParse(baseValues({ group_id: null }))

    expect(result.success).toBe(false)
    expect(result.error!.issues[0]!.path).toEqual(['group_id'])
    expect(result.error!.issues[0]!.message).toBe('Оберіть групу')
  })

  it('вимагає учня для індивідуального заняття', () => {
    const result = schema.safeParse(baseValues({
      lesson_type: 'student',
      group_id: null,
      student_id: null,
    }))

    expect(result.success).toBe(false)
    expect(result.error!.issues[0]!.path).toEqual(['student_id'])
    expect(result.error!.issues[0]!.message).toBe('Оберіть учня')
  })

  it('не пускає кінець раніше або одночасно з початком', () => {
    const earlier = schema.safeParse(baseValues({ end_time: '09:00' }))
    expect(earlier.success).toBe(false)
    expect(earlier.error!.issues[0]!.path).toEqual(['end_time'])

    const equal = schema.safeParse(baseValues({ end_time: '10:00' }))
    expect(equal.success).toBe(false)
    expect(equal.error!.issues[0]!.path).toEqual(['end_time'])
  })

  it('вимагає дату завершення для повторюваного заняття', () => {
    const result = schema.safeParse(baseValues({ recurrence: 'weekly' }))

    expect(result.success).toBe(false)
    expect(result.error!.issues[0]!.path).toEqual(['recurrence_end_date'])
  })

  it('підставляє дефолти для полів, яких немає у вводі', () => {
    const result = schema.safeParse({
      lesson_type: 'group',
      group_id: '11111111-1111-4111-8111-111111111111',
      start_date: '2026-06-15',
      start_time: '10:00',
      end_date: '2026-06-15',
      end_time: '11:30',
    })

    expect(result.success).toBe(true)
    expect(result.data!.is_online).toBe(true)
    expect(result.data!.recurrence).toBe('none')
    expect(result.data!.location).toBeNull()
    expect(result.data!.title).toBeUndefined()
  })
})

describe('lessonFormValuesToInput', () => {
  const schema = createLessonFormSchema(TZ)

  function toInput(overrides: Record<string, unknown> = {}) {
    const parsed = schema.safeParse(baseValues(overrides))
    expect(parsed.success).toBe(true)
    return lessonFormValuesToInput(parsed.data!, TZ)
  }

  it('склеює дату й час у ISO в заданій таймзоні', () => {
    const input = toInput()

    // Kyiv влітку = UTC+3
    expect(input.start_time).toBe('2026-06-15T07:00:00.000Z')
    expect(input.end_time).toBe('2026-06-15T08:30:00.000Z')
  })

  it('коректно рахує тривалість у добу переходу на літній час', () => {
    // 29.03.2026 Київ переводить 03:00 -> 04:00, тож 02:30..04:30 — це одна година
    const input = toInput({
      start_date: '2026-03-29',
      start_time: '02:30',
      end_date: '2026-03-29',
      end_time: '04:30',
    })

    expect(input.start_time).toBe('2026-03-29T00:30:00.000Z')
    expect(input.end_time).toBe('2026-03-29T01:30:00.000Z')
    expect(Date.parse(input.end_time) - Date.parse(input.start_time)).toBe(60 * 60 * 1000)
  })

  it('зануляє порожню тему', () => {
    expect(toInput().title).toBe('Дроби')
    expect(toInput({ title: '   ' }).title).toBeNull()
  })

  it('зануляє student_id, коли заняття групове', () => {
    const input = toInput({ student_id: '22222222-2222-4222-8222-222222222222' })

    expect(input.group_id).toBe('11111111-1111-4111-8111-111111111111')
    expect(input.student_id).toBeNull()
  })

  it('зануляє group_id, коли заняття індивідуальне', () => {
    const input = toInput({
      lesson_type: 'student',
      student_id: '22222222-2222-4222-8222-222222222222',
    })

    expect(input.student_id).toBe('22222222-2222-4222-8222-222222222222')
    expect(input.group_id).toBeNull()
  })

  it('зануляє дату завершення, коли повторення вимкнене', () => {
    expect(toInput({ recurrence: 'none', recurrence_end_date: '2026-09-01' })
      .recurrence_end_date).toBeNull()
  })
})
