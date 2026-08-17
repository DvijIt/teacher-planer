import type { QueryClient, QueryKey } from '@tanstack/vue-query'
import type { DeleteLessonPayload, Lesson, ScheduleQueryParams } from '~~/types'
import { queryKeys } from '~/composables/queries/keys'

export type ScheduleSnapshot = [QueryKey, Lesson[] | undefined][]

/**
 * Чи належить заняття кешу з такими фільтрами.
 *
 * Дзеркалить умови `useScheduleQuery`: без цього оптимістично вставлене заняття
 * з'являлося б і у вкладках, відфільтрованих по іншій групі.
 */
export function matchesScheduleFilters(lesson: Lesson, filters?: ScheduleQueryParams): boolean {
  if (!filters)
    return true
  if (filters.group_id && lesson.group_id !== filters.group_id)
    return false
  if (filters.student_id && lesson.student_id !== filters.student_id)
    return false
  if (filters.from && lesson.start_time < filters.from)
    return false
  if (filters.to && lesson.start_time > filters.to)
    return false
  if (!filters.include_cancelled && lesson.is_cancelled)
    return false
  return true
}

/** Той самий порядок, що й `order('start_time')` у `useScheduleQuery`. */
export function byStartTime(a: Lesson, b: Lesson): number {
  return a.start_time.localeCompare(b.start_time)
}

/**
 * Ключ розкладу — `['schedule', 'list', filters]`; фільтри дістаємо з третього
 * сегмента, щоб `patch` міг вирішити, чи стосується його заняття цього кешу.
 */
function filtersFromKey(key: QueryKey): ScheduleQueryParams | undefined {
  const segment = key[2]
  return typeof segment === 'object' && segment !== null
    ? segment as ScheduleQueryParams
    : undefined
}

/** Патчить усі кеші розкладу і повертає snapshot для відкату. */
export function patchScheduleCaches(
  queryClient: QueryClient,
  patch: (lessons: Lesson[], filters?: ScheduleQueryParams) => Lesson[],
): ScheduleSnapshot {
  // шукаємо тільки за префіксом list, бо фільтри лежать у третьому сегменті ключа
  // тільки для schedule.list(*); range/byGroup/byStudent мають інші форми ключів
  const snapshot = queryClient.getQueriesData<Lesson[]>({ queryKey: queryKeys.schedule.lists() })

  for (const [key, lessons] of snapshot) {
    if (!lessons)
      continue
    queryClient.setQueryData<Lesson[]>(key, patch(lessons, filtersFromKey(key)))
  }

  return snapshot
}

export function restoreScheduleCaches(
  queryClient: QueryClient,
  snapshot: ScheduleSnapshot | null | undefined,
): void {
  if (!snapshot)
    return
  for (const [key, lessons] of snapshot)
    queryClient.setQueryData(key, lessons)
}

/**
 * The cache without the deleted lessons.
 *
 * For a series the head is resolved exactly as `delete_lesson` does in the
 * database: a child keeps it in `parent_lesson_id`, a head is its own. Any
 * other rule would let the optimistic cache and the RPC result diverge, and
 * the series would flicker until invalidation.
 */
export function withoutDeletedLessons(
  lessons: Lesson[],
  { id, scope, parent_lesson_id }: DeleteLessonPayload,
): Lesson[] {
  if (scope === 'single')
    return lessons.filter(lesson => lesson.id !== id)

  const headId = parent_lesson_id ?? id
  return lessons.filter(lesson => lesson.id !== headId && lesson.parent_lesson_id !== headId)
}
