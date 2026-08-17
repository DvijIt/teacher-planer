import { describe, expect, it } from 'vitest'
import { occurrences } from '../recurrence'

const TZ = 'Europe/Kyiv'

/** Зручний вигляд для перевірок: локальні дата й час у таймзоні вчителя. */
function local(ms: number, timeZone = TZ): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(ms)).replace(' ', 'T')
}

describe('occurrences', () => {
  it('щодня — крок в одну добу, голова не входить', () => {
    const result = occurrences({
      startMs: Date.parse('2026-06-15T07:00:00.000Z'), // 10:00 Київ
      recurrence: 'daily',
      untilMs: Date.parse('2026-06-19T00:00:00.000Z'),
      timeZone: TZ,
    })

    expect(result.map(ms => local(ms))).toEqual([
      '2026-06-16T10:00',
      '2026-06-17T10:00',
      '2026-06-18T10:00',
    ])
  })

  it('щотижня — крок у сім діб', () => {
    const result = occurrences({
      startMs: Date.parse('2026-06-15T07:00:00.000Z'),
      recurrence: 'weekly',
      untilMs: Date.parse('2026-07-07T00:00:00.000Z'),
      timeZone: TZ,
    })

    expect(result.map(ms => local(ms))).toEqual([
      '2026-06-22T10:00',
      '2026-06-29T10:00',
      '2026-07-06T10:00',
    ])
  })

  it('раз на два тижні — крок у чотирнадцять діб', () => {
    const result = occurrences({
      startMs: Date.parse('2026-06-15T07:00:00.000Z'),
      recurrence: 'biweekly',
      untilMs: Date.parse('2026-07-30T00:00:00.000Z'),
      timeZone: TZ,
    })

    expect(result.map(ms => local(ms))).toEqual([
      '2026-06-29T10:00',
      '2026-07-13T10:00',
      '2026-07-27T10:00',
    ])
  })

  it('щомісяця тримає число, а не 30 діб', () => {
    const result = occurrences({
      startMs: Date.parse('2026-01-15T08:00:00.000Z'), // 10:00 Київ узимку (UTC+2)
      recurrence: 'monthly',
      untilMs: Date.parse('2026-04-20T00:00:00.000Z'),
      timeZone: TZ,
    })

    expect(result.map(ms => local(ms))).toEqual([
      '2026-02-15T10:00',
      '2026-03-15T10:00',
      '2026-04-15T10:00',
    ])
  })

  it('щомісяця притискає 31 число до кінця короткого місяця', () => {
    const result = occurrences({
      startMs: Date.parse('2026-01-31T08:00:00.000Z'), // 10:00 Київ
      recurrence: 'monthly',
      untilMs: Date.parse('2026-04-05T00:00:00.000Z'),
      timeZone: TZ,
    })

    expect(result.map(ms => local(ms))).toEqual([
      '2026-02-28T10:00',
      '2026-03-31T10:00',
    ])
  })

  it('тримає ту саму локальну годину через перехід на зимовий час', () => {
    // Київ переводить годинник назад в останню неділю жовтня (25.10.2026):
    // до переходу UTC+3, після — UTC+2. Локальна година має лишитись 10:00,
    // хоча абсолютний зсув змінюється — саме це ламає Date.setDate.
    const result = occurrences({
      startMs: Date.parse('2026-10-19T07:00:00.000Z'), // 10:00 Київ, UTC+3
      recurrence: 'weekly',
      untilMs: Date.parse('2026-11-10T00:00:00.000Z'),
      timeZone: TZ,
    })

    expect(result.map(ms => local(ms))).toEqual([
      '2026-10-26T10:00',
      '2026-11-02T10:00',
      '2026-11-09T10:00',
    ])
    // після переходу зсув UTC+2, тому в UTC це вже 08:00
    expect(result[0]).toBe(Date.parse('2026-10-26T08:00:00.000Z'))
  })

  it('не включає момент, що дорівнює until', () => {
    const result = occurrences({
      startMs: Date.parse('2026-06-15T07:00:00.000Z'),
      recurrence: 'weekly',
      untilMs: Date.parse('2026-06-22T07:00:00.000Z'),
      timeZone: TZ,
    })

    expect(result).toEqual([])
  })

  it('повертає порожньо, коли until раніше за перше повторення', () => {
    const result = occurrences({
      startMs: Date.parse('2026-06-15T07:00:00.000Z'),
      recurrence: 'weekly',
      untilMs: Date.parse('2026-06-16T00:00:00.000Z'),
      timeZone: TZ,
    })

    expect(result).toEqual([])
  })
})
