import { serverSupabaseServiceRole } from '#supabase/server'
import type { Lesson } from '~~/types'

export default defineEventHandler(async (event) => {
  const body = await readBody<{ lesson_id: string }>(event)
  const { lesson_id } = body

  if (!lesson_id) {
    throw createError({
      statusCode: 400,
      statusMessage: 'lesson_id required',
    })
  }

  const supabase = serverSupabaseServiceRole

  // Fetch parent lesson
  const { data: parentLesson, error: fetchError } = await supabase
    .from('lessons')
    .select('*')
    .eq('id', lesson_id)
    .single<Lesson>()

  if (fetchError) throw fetchError
  if (!parentLesson) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Lesson not found',
    })
  }

  if (parentLesson.recurrence === 'none') {
    return { message: 'No recurrence to expand' }
  }

  // Generate child lessons based on recurrence
  const generated: string[] = []
  const startDate = new Date(parentLesson.start_time)
  const endDate = parentLesson.recurrence_end_date
    ? new Date(parentLesson.recurrence_end_date)
    : new Date(startDate.getTime() + 365 * 24 * 60 * 60 * 1000) // 1 year default

  let currentDate = new Date(startDate)
  const recurrenceMap: Record<string, number> = {
    daily: 1,
    weekly: 7,
    biweekly: 14,
    monthly: 30,
  }
  const increment = recurrenceMap[parentLesson.recurrence] || 7

  while (currentDate < endDate) {
    // Move to next occurrence
    currentDate.setDate(currentDate.getDate() + increment)

    if (currentDate >= endDate) break

    // Calculate time delta
    const timeDelta = new Date(parentLesson.end_time).getTime() - startDate.getTime()
    const nextEndTime = new Date(currentDate.getTime() + timeDelta)

    // Insert child lesson
    const { error } = await supabase
      .from('lessons')
      .insert({
        teacher_id: parentLesson.teacher_id,
        group_id: parentLesson.group_id,
        student_id: parentLesson.student_id,
        title: parentLesson.title,
        start_time: currentDate.toISOString(),
        end_time: nextEndTime.toISOString(),
        location: parentLesson.location,
        is_online: parentLesson.is_online,
        recurrence: 'none', // Child lessons don't recurse
        parent_lesson_id: lesson_id,
      })

    if (error) {
      console.error('Failed to generate lesson:', error)
      // Continue despite error
    } else {
      generated.push(currentDate.toISOString())
    }
  }

  return {
    message: `Generated ${generated.length} recurring lessons`,
    generated,
  }
})