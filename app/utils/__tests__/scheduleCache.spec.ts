import type { Lesson } from '~~/types'
import { QueryClient } from '@tanstack/vue-query'
import { describe, expect, it } from 'vitest'
import { queryKeys } from '~/composables/queries/keys'
import {
  byStartTime,
  matchesScheduleFilters,
  patchScheduleCaches,
  restoreScheduleCaches,
} from '../scheduleCache'

function makeLesson(overrides: Partial<Lesson> = {}): Lesson {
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
  } as Lesson
}

describe('matchesScheduleFilters', () => {
  it('пропускає все без фільтрів', () => {
    expect(matchesScheduleFilters(makeLesson(), undefined)).toBe(true)
    expect(matchesScheduleFilters(makeLesson(), {})).toBe(true)
  })

  it('відсіює чужу групу', () => {
    expect(matchesScheduleFilters(makeLesson(), { group_id: 'group-1' })).toBe(true)
    expect(matchesScheduleFilters(makeLesson(), { group_id: 'group-2' })).toBe(false)
  })

  it('відсіює чужого учня', () => {
    const lesson = makeLesson({ group_id: null, student_id: 'student-1' })
    expect(matchesScheduleFilters(lesson, { student_id: 'student-1' })).toBe(true)
    expect(matchesScheduleFilters(lesson, { student_id: 'student-2' })).toBe(false)
  })

  it('відсіює заняття поза діапазоном дат', () => {
    const lesson = makeLesson()
    expect(matchesScheduleFilters(lesson, {
      from: '2026-06-01T00:00:00.000Z',
      to: '2026-06-30T00:00:00.000Z',
    })).toBe(true)
    expect(matchesScheduleFilters(lesson, { from: '2026-07-01T00:00:00.000Z' })).toBe(false)
    expect(matchesScheduleFilters(lesson, { to: '2026-06-01T00:00:00.000Z' })).toBe(false)
  })

  it('ховає скасовані, поки їх не попросили явно', () => {
    const cancelled = makeLesson({ is_cancelled: true })
    expect(matchesScheduleFilters(cancelled, {})).toBe(false)
    expect(matchesScheduleFilters(cancelled, { include_cancelled: true })).toBe(true)
  })
})

describe('byStartTime', () => {
  it('сортує за часом початку за зростанням', () => {
    const later = makeLesson({ id: 'b', start_time: '2026-06-15T09:00:00.000Z' })
    const earlier = makeLesson({ id: 'a', start_time: '2026-06-15T07:00:00.000Z' })

    expect([later, earlier].sort(byStartTime).map(l => l.id)).toEqual(['a', 'b'])
  })
})

describe('patchScheduleCaches', () => {
  it('патчить кожен кеш розкладу, віддаючи його фільтри', () => {
    const queryClient = new QueryClient()
    const groupFilters = { group_id: 'group-1' }
    const otherFilters = { group_id: 'group-2' }
    queryClient.setQueryData(queryKeys.schedule.list(groupFilters), [])
    queryClient.setQueryData(queryKeys.schedule.list(otherFilters), [])

    const lesson = makeLesson()
    patchScheduleCaches(queryClient, (lessons, filters) =>
      matchesScheduleFilters(lesson, filters) ? [...lessons, lesson] : lessons)

    expect(queryClient.getQueryData(queryKeys.schedule.list(groupFilters))).toHaveLength(1)
    expect(queryClient.getQueryData(queryKeys.schedule.list(otherFilters))).toHaveLength(0)
  })

  it('не чіпає кеші поза розкладом', () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(queryKeys.groups.lists(), ['untouched'])
    queryClient.setQueryData(queryKeys.schedule.list({}), [])

    patchScheduleCaches(queryClient, () => [makeLesson()])

    expect(queryClient.getQueryData(queryKeys.groups.lists())).toEqual(['untouched'])
  })

  it('повертає snapshot, який відновлює вихідний стан', () => {
    const queryClient = new QueryClient()
    const filters = { group_id: 'group-1' }
    const original = [makeLesson({ id: 'original' })]
    queryClient.setQueryData(queryKeys.schedule.list(filters), original)

    const snapshot = patchScheduleCaches(queryClient, lessons => [
      ...lessons,
      makeLesson({ id: 'optimistic' }),
    ])
    expect(queryClient.getQueryData(queryKeys.schedule.list(filters))).toHaveLength(2)

    restoreScheduleCaches(queryClient, snapshot)

    expect(queryClient.getQueryData(queryKeys.schedule.list(filters))).toEqual(original)
  })

  it('мовчки нічого не робить на порожньому snapshot', () => {
    const queryClient = new QueryClient()
    expect(() => restoreScheduleCaches(queryClient, null)).not.toThrow()
    expect(() => restoreScheduleCaches(queryClient, undefined)).not.toThrow()
  })

  it('не чіпає кеші розкладу з іншою формою ключа', () => {
    const queryClient = new QueryClient()
    const byGroup = queryKeys.schedule.byGroup('group-2')
    queryClient.setQueryData(byGroup, [])
    queryClient.setQueryData(queryKeys.schedule.list({}), [])

    // ключи byGroup/byStudent/range не несуть фільтрів у третьому сегменті,
    // тож патчити їх наосліп означало б класти заняття в чужий кеш
    patchScheduleCaches(queryClient, lessons => [...lessons, makeLesson()])

    expect(queryClient.getQueryData(byGroup)).toHaveLength(0)
    expect(queryClient.getQueryData(queryKeys.schedule.list({}))).toHaveLength(1)
  })
})

describe('withoutDeletedLessons', () => {
  const head = makeLesson({ id: 'head', recurrence: 'weekly' })
  const child = makeLesson({ id: 'child', parent_lesson_id: 'head' })
  const other = makeLesson({ id: 'other' })

  it('прибирає лише вказане заняття у scope single', () => {
    const result = withoutDeletedLessons([head, child, other], { id: 'child', scope: 'single' })
    expect(result.map(l => l.id)).toEqual(['head', 'other'])
  })

  it('лишає дітей живими, коли видаляють саму голову як одне заняття', () => {
    const result = withoutDeletedLessons([head, child, other], { id: 'head', scope: 'single' })
    expect(result.map(l => l.id)).toEqual(['child', 'other'])
  })

  it('прибирає всю серію по голові у scope series', () => {
    const result = withoutDeletedLessons([head, child, other], { id: 'head', scope: 'series' })
    expect(result.map(l => l.id)).toEqual(['other'])
  })

  it('знаходить голову серії по дитині', () => {
    const result = withoutDeletedLessons([head, child, other], {
      id: 'child',
      scope: 'series',
      parent_lesson_id: 'head',
    })
    expect(result.map(l => l.id)).toEqual(['other'])
  })
})
