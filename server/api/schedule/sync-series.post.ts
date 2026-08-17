import type { Lesson } from '~~/types'
import { parseDate } from '@internationalized/date'
import { serverSupabaseUser } from '#supabase/server'
import { occurrences } from '../../utils/recurrence'
import { useServerSupabase } from '../../utils/supabase'

const YEAR_MS = 365 * 24 * 60 * 60 * 1000

export default defineEventHandler(async (event) => {
  const { lesson_id } = await readBody<{ lesson_id?: string }>(event)

  if (!lesson_id)
    throw createError({ statusCode: 400, statusMessage: 'lesson_id required' })

  // useServerSupabase ходить із service-role ключем і обходить RLS, тож
  // власника треба перевіряти руками — інакше будь-хто, знаючи UUID, зміг би
  // перебудувати (і повидаляти) чужий розклад.
  //
  // Сесія в проєкті живе в cookie (@nuxtjs/supabase), а не в заголовку
  // Authorization: клієнтський $fetch токен не додає, тож перевірка через
  // заголовок давала б 401 будь-якому залогіненому вчителю
  const user = await serverSupabaseUser(event)
  if (!user)
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })

  const supabase = useServerSupabase(event)

  const { data: head, error: headError } = await supabase
    .from('lessons')
    .select('*')
    .eq('id', lesson_id)
    .maybeSingle<Lesson>()

  if (headError)
    throw headError
  if (!head)
    throw createError({ statusCode: 404, statusMessage: 'Lesson not found' })
  // serverSupabaseUser віддає claims із JWT, де ідентифікатор — sub, не id
  if (head.teacher_id !== user.sub)
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })

  const { data: teacher, error: teacherError } = await supabase
    .from('teachers')
    .select('timezone')
    .eq('id', head.teacher_id)
    .single()

  if (teacherError)
    throw teacherError

  const timeZone = teacher.timezone

  const startMs = Date.parse(head.start_time)
  const untilMs = head.recurrence_end_date
    ? parseDate(head.recurrence_end_date).add({ days: 1 }).toDate(timeZone).getTime()
    : startMs + YEAR_MS

  // Для 'none' список порожній — функція тоді лише видалить чисті майбутні
  // заняття, що й означає «серію вимкнули»
  const moments = head.recurrence === 'none'
    ? []
    : occurrences({ startMs, recurrence: head.recurrence, untilMs, timeZone })

  const { data, error } = await supabase.rpc('sync_lesson_series', {
    p_lesson_id: head.id,
    p_occurrences: moments.map(ms => new Date(ms).toISOString()),
  })

  if (error)
    throw error

  const result = Array.isArray(data) ? data[0] : data

  return {
    created: result?.created ?? 0,
    deleted: result?.deleted ?? 0,
    kept: result?.kept ?? 0,
  }
})
