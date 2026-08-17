import { parseDateTime } from '@internationalized/date'
import { z } from 'zod'

export const studentSchema = z.object({
  first_name: z.string().min(2, 'Мінімум 2 символи').max(100),
  last_name: z.string().min(2, 'Мінімум 2 символи').max(100),
  phone: z.string().regex(/^\+?\d{10,15}$/, 'Невірний формат телефону').optional().or(z.literal('')),
  email: z.string().email('Невірний email').optional().or(z.literal('')),
  parent_contact: z.string().max(255).optional(),
  notes: z.string().max(2000).optional(),
})
export type StudentFormData = z.infer<typeof studentSchema>

export const groupSchema = z.object({
  name: z.string().min(1, 'Назва групи обов\'язкова').max(200, 'Максимум 200 символів'),
  subject: z.string().max(100, 'Максимум 100 символів').optional().or(z.literal('')),
  description: z.string().max(1000, 'Максимум 1000 символів').optional().or(z.literal('')),
  color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Невірний формат кольору').default('#6366F1'),
})
export type GroupFormData = z.infer<typeof groupSchema>

const LESSON_RECURRENCES = ['none', 'daily', 'weekly', 'biweekly', 'monthly'] as const

/**
 * Схема — фабрика, бо для склеювання дати й часу в ISO потрібна таймзона
 * календаря, а вона приходить пропом. `parseDateTime(...).toDate(tz)` коректно
 * переживає переходи на літній/зимовий час — `new Date('2026-03-29T02:30')`
 * трактував би рядок у зоні рушія й зсував подію на годину.
 */
export function createLessonFormSchema(timeZone: string) {
  const toIso = (date: string, time: string) =>
    parseDateTime(`${date}T${time}`).toDate(timeZone).toISOString()

  return z
    .object({
      lesson_type: z.enum(['group', 'student']),
      group_id: z.string().uuid('Невірний ID групи').nullable().default(null),
      student_id: z.string().uuid('Невірний ID учня').nullable().default(null),
      title: z.string().trim().max(300, 'Тема — до 300 символів').optional(),
      start_date: z.string().min(1, 'Вкажіть дату'),
      start_time: z.string().min(1, 'Вкажіть час'),
      end_date: z.string().min(1, 'Вкажіть дату'),
      end_time: z.string().min(1, 'Вкажіть час'),
      location: z.string().trim().max(500, 'Локація — до 500 символів').nullable().default(null),
      is_online: z.boolean().default(true),
      recurrence: z.enum(LESSON_RECURRENCES).default('none'),
      recurrence_end_date: z.string().date().nullable().default(null),
    })
    .superRefine((values, ctx) => {
      if (values.lesson_type === 'group' && !values.group_id) {
        ctx.addIssue({ code: 'custom', path: ['group_id'], message: 'Оберіть групу' })
      }
      if (values.lesson_type === 'student' && !values.student_id) {
        ctx.addIssue({ code: 'custom', path: ['student_id'], message: 'Оберіть учня' })
      }
      if (toIso(values.end_date, values.end_time) <= toIso(values.start_date, values.start_time)) {
        ctx.addIssue({ code: 'custom', path: ['end_time'], message: 'Кінець має бути після початку' })
      }
      if (values.recurrence !== 'none' && !values.recurrence_end_date) {
        ctx.addIssue({
          code: 'custom',
          path: ['recurrence_end_date'],
          message: 'Вкажіть дату завершення',
        })
      }
    })
}

type LessonFormSchema = ReturnType<typeof createLessonFormSchema>

/** Значення, які редагує UI: дата й час окремими полями. */
export type LessonFormValues = z.input<LessonFormSchema>

/** Нормалізований payload: те саме, що приймають мутації. */
export interface LessonInput {
  title: string | null
  group_id: string | null
  student_id: string | null
  start_time: string
  end_time: string
  location: string | null
  is_online: boolean
  recurrence: typeof LESSON_RECURRENCES[number]
  recurrence_end_date: string | null
}

/**
 * Значення форми → payload мутації.
 *
 * Свідомо окрема функція, а не `.transform` у схемі. VeeValidate у `resetForm`
 * проганяє значення через `schema.cast`, а `cast` у Zod-адаптері — це просто
 * `schema.parse`. Зі схемою, що змінює форму об'єкта, кожне повторне відкриття
 * валідної форми клало б у її стан *вихід* схеми: `start_date` зникав би
 * зовсім, а `start_time` ставав би повним ISO. Саме так і виглядав баг —
 * порожній вибір дати й `2026-08-14T23:30:00.000Z` у полі часу.
 */
export function lessonFormValuesToInput(
  values: z.output<LessonFormSchema>,
  timeZone: string,
): LessonInput {
  const toIso = (date: string, time: string) =>
    parseDateTime(`${date}T${time}`).toDate(timeZone).toISOString()

  return {
    title: values.title || null,
    group_id: values.lesson_type === 'group' ? values.group_id : null,
    student_id: values.lesson_type === 'student' ? values.student_id : null,
    start_time: toIso(values.start_date, values.start_time),
    end_time: toIso(values.end_date, values.end_time),
    location: values.location || null,
    is_online: values.is_online,
    recurrence: values.recurrence,
    recurrence_end_date: values.recurrence !== 'none' ? values.recurrence_end_date : null,
  }
}

export type CreateLessonPayload = LessonInput
export type UpdateLessonPayload = { id: string } & Partial<LessonInput>
export type DeleteLessonScope = 'single' | 'series'

export interface DeleteLessonPayload {
  id: string
  scope: DeleteLessonScope
  parent_lesson_id?: string | null
}

export const homeworkSchema = z.object({
  group_id: z.string().uuid().optional(),
  student_id: z.string().uuid().optional(),
  title: z.string().min(3, 'Мінімум 3 символи').max(300),
  description: z.string().max(5000).optional(),
  due_date: z.string().optional(),
}).refine(data => Boolean(data.group_id) !== Boolean(data.student_id), {
  message: 'Оберіть або групу, або учня',
  path: ['group_id'],
})
export type HomeworkFormData = z.infer<typeof homeworkSchema>

export const loginSchema = z.object({
  email: z.string().email('Невірний email'),
  password: z.string().min(8, 'Мінімум 8 символів'),
})
export type LoginFormData = z.infer<typeof loginSchema>

export const registerSchema = z.object({
  email: z.string().email('Невірний email'),
  password: z.string().min(8, 'Мінімум 8 символів'),
  confirm_password: z.string(),
  first_name: z.string().min(2, 'Мінімум 2 символи'),
  last_name: z.string().min(2, 'Мінімум 2 символи'),
}).refine(data => data.password === data.confirm_password, {
  message: 'Паролі не співпадають',
  path: ['confirm_password'],
})
export type RegisterFormData = z.infer<typeof registerSchema>
