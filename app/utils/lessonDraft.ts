import type { EventDraft } from 'vue-calendar-core'
import type { LessonFormValues, LessonWithTarget } from '~~/types'
import { toDateInputValue, toTimeInputValue } from 'vue-calendar-core'

/**
 * Драфт календаря → значення форми.
 *
 * Винесено з компонента чистою функцією саме заради тесту: тут живе єдина
 * нетривіальна логіка шторки — визначення типу заняття і переклад мілісекунд
 * у пару «дата + час» у таймзоні календаря.
 */
export function draftToFormValues(
  draft: EventDraft<LessonWithTarget>,
  timeZone: string,
): Partial<LessonFormValues> {
  const lesson = draft.meta

  return {
    lesson_type: lesson?.group_id ? 'group' : 'student',
    group_id: lesson?.group_id ?? null,
    student_id: lesson?.student_id ?? null,
    // draft.title — це підпис для сітки календаря, у нього вже «зашиті»
    // запасні варіанти (назва групи, ім'я учня, «Заняття»). Якщо його читати
    // першим, збереження заняття без теми запише цю заглушку в БД як справжню
    // тему. Тому коли є meta (редагування існуючого заняття), тема береться
    // виключно з неї — навіть якщо там null (теми немає) — і `??` тут не
    // підходить: meta.title === null теж «nullish», і `lesson?.title ?? draft.title`
    // знову підхопив би підпис. draft.title лишається фолбеком лише для
    // драфтів без meta (створення перетягуванням по сітці)
    title: lesson ? (lesson.title ?? '') : (draft.title ?? ''),
    start_date: toDateInputValue(draft.startMs, timeZone),
    start_time: toTimeInputValue(draft.startMs, timeZone),
    end_date: toDateInputValue(draft.endMs, timeZone),
    end_time: toTimeInputValue(draft.endMs, timeZone),
    location: draft.location ?? null,
    is_online: lesson?.is_online ?? true,
    recurrence: 'none',
    recurrence_end_date: null,
  }
}
