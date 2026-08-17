import type { LessonRecurrence } from '~~/types'
import { fromDate, toCalendarDateTime } from '@internationalized/date'

/** Скільки і чого додавати за крок. Місяць — саме місяць, а не 30 діб. */
const STEP: Record<Exclude<LessonRecurrence, 'none'>, { days?: number, months?: number }> = {
  daily: { days: 1 },
  weekly: { days: 7 },
  biweekly: { days: 14 },
  monthly: { months: 1 },
}

/**
 * Моменти початку повторюваних занять — без самої голови серії.
 *
 * Рахує в календарі таймзони вчителя, а не в абсолютних мілісекундах:
 * `startMs + 7 * 24 * 60 * 60 * 1000` зсуває заняття на годину в добу переходу
 * на зимовий чи літній час, бо доба переходу має 23 або 25 годин. Вчитель
 * очікує «щотижня о 10:00», а не «щотижня рівно через 168 годин».
 *
 * `until` не включається: серія діє до цієї миті, не разом із нею.
 */
export function occurrences(params: {
  startMs: number
  recurrence: Exclude<LessonRecurrence, 'none'>
  untilMs: number
  timeZone: string
}): number[] {
  const { startMs, recurrence, untilMs, timeZone } = params
  const step = STEP[recurrence]
  const start = toCalendarDateTime(fromDate(new Date(startMs), timeZone))
  const result: number[] = []

  // Кожне повторення рахується від ПОЧАТКОВОЇ дати, а не від попереднього.
  // Накопичувальне додавання втрачає якір числа: 31 січня + місяць = 28 лютого
  // (притискання коректне), але 28 лютого + місяць = 28 березня, і серія
  // назавжди з'їжджає на 28-ме. Від початку ж 31 січня + 2 місяці = 31 березня
  for (let index = 1; ; index++) {
    const current = start.add({
      days: (step.days ?? 0) * index,
      months: (step.months ?? 0) * index,
    })
    const ms = current.toDate(timeZone).getTime()
    if (ms >= untilMs)
      break
    result.push(ms)
  }

  return result
}
