import type { Lesson } from '~~/types'
import { parseDate } from '@internationalized/date'
import { occurrences } from '../../utils/recurrence'
import { getServerUser, useServerSupabase } from '../../utils/supabase'

const YEAR_MS = 365 * 24 * 60 * 60 * 1000

export default defineEventHandler(async (event) => {
  const { lesson_id } = await readBody<{ lesson_id?: string }>(event)

  if (!lesson_id)
    throw createError({ statusCode: 400, statusMessage: 'lesson_id required' })

  // useServerSupabase ходить із service-role ключем і обходить RLS, тож
  // власника треба перевіряти руками — інакше будь-хто, знаючи UUID, зміг би
  // перебудувати (і повидаляти) чужий розклад
  const user = await getServerUser(event)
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
  if (head.teacher_id !== user.id)
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })

  const { data: teacher, error: teacherError } = await supabase
    .from('teachers')
    .select('timezone')
    .eq('id', head.teacher_id)
    .single()

  if (teacherError)
    throw teacherError

  const timeZone = teacher.timezone
  const nowIso = new Date().toISOString()

  // Діти серії, що ще попереду. `updated_at = created_at` означає «його ніхто
  // не редагував»: тригер update_lessons_updated_at піднімає updated_at на
  // будь-який UPDATE, а скасування — це теж UPDATE, тож скасовані заняття
  // самі собою потрапляють у недоторканні
  const { data: future, error: futureError } = await supabase
    .from('lessons')
    .select('id, start_time, created_at, updated_at')
    .eq('parent_lesson_id', head.id)
    .gt('start_time', nowIso)

  if (futureError)
    throw futureError

  const disposable = (future ?? []).filter(row => row.updated_at === row.created_at)
  const kept = (future ?? []).filter(row => row.updated_at !== row.created_at)

  if (disposable.length > 0) {
    const { error: deleteError } = await supabase
      .from('lessons')
      .delete()
      .in('id', disposable.map(row => row.id))

    if (deleteError)
      throw deleteError
  }

  if (head.recurrence === 'none') {
    return { created: 0, deleted: disposable.length, kept: kept.length }
  }

  const startMs = Date.parse(head.start_time)
  const durationMs = Date.parse(head.end_time) - startMs
  // Межа рахується в зоні вчителя: `recurrence_end_date` — це календарна дата
  // без часу, і серія має діяти всю цю добу. UTC-північ тут відрізала б
  // останнє повторення у вечірніх занять або прихопила б зайве наступної доби
  const untilMs = head.recurrence_end_date
    ? parseDate(head.recurrence_end_date).add({ days: 1 }).toDate(timeZone).getTime()
    : startMs + YEAR_MS

  // Миті, на яких уже стоїть вціліле заняття серії. Без цього поруч зі
  // скасованим заняттям 20-го числа виріс би новий дублікат на те саме число,
  // і кожне повторне збереження множило б серію
  const taken = new Set(kept.map(row => Date.parse(row.start_time)))
  const nowMs = Date.parse(nowIso)

  const rows = occurrences({ startMs, recurrence: head.recurrence, untilMs, timeZone })
    // Межа `ms > nowMs` — не оптимізація, а суть фічі. `occurrences` рахує від
    // старту голови, а голова усталеної серії лежить у минулому: без цієї межі
    // кожен виклик вставляв би заново всю вже проведену історію серії, бо
    // `taken` знає лише про майбутні заняття
    .filter(ms => ms > nowMs && !taken.has(ms))
    .map(ms => ({
      teacher_id: head.teacher_id,
      group_id: head.group_id,
      student_id: head.student_id,
      title: head.title,
      start_time: new Date(ms).toISOString(),
      end_time: new Date(ms + durationMs).toISOString(),
      location: head.location,
      is_online: head.is_online,
      recurrence: 'none' as const,
      parent_lesson_id: head.id,
      is_cancelled: false,
    }))

  if (rows.length > 0) {
    // Помилка вставки більше не ковтається console.error-ом, як у старому
    // generate: серія має або зійтися, або запит має чесно впасти
    const { error: insertError } = await supabase.from('lessons').insert(rows)
    if (insertError)
      throw insertError
  }

  return { created: rows.length, deleted: disposable.length, kept: kept.length }
})
