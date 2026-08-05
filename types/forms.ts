import { z } from 'zod'

export const studentSchema = z.object({
  first_name: z.string().min(2, 'Мінімум 2 символи').max(100),
  last_name: z.string().min(2, 'Мінімум 2 символи').max(100),
  phone: z.string().regex(/^\+?[0-9]{10,15}$/, 'Невірний формат телефону').optional().or(z.literal('')),
  email: z.string().email('Невірний email').optional().or(z.literal('')),
  parent_contact: z.string().max(255).optional(),
  notes: z.string().max(2000).optional(),
})
export type StudentFormData = z.infer<typeof studentSchema>

export const groupSchema = z.object({
  name: z.string().min(1, 'Назва групи обов\'язкова').max(200, 'Максимум 200 символів'),
  subject: z.string().max(100, 'Максимум 100 символів').optional().or(z.literal('')),
  description: z.string().max(1000, 'Максимум 1000 символів').optional().or(z.literal('')),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Невірний формат кольору').default('#6366F1'),
})
export type GroupFormData = z.infer<typeof groupSchema>

export const lessonSchema = z.object({
  group_id: z.string().uuid().optional(),
  student_id: z.string().uuid().optional(),
  title: z.string().max(300).optional(),
  start_time: z.string(),
  end_time: z.string(),
  location: z.string().max(500).optional(),
  is_online: z.boolean().default(true),
  recurrence: z.enum(['none', 'daily', 'weekly', 'biweekly', 'monthly']).default('none'),
  recurrence_end_date: z.string().optional(),
}).refine((data) => Boolean(data.group_id) !== Boolean(data.student_id), {
  message: 'Оберіть або групу, або учня',
  path: ['group_id'],
}).refine((data) => new Date(data.end_time) > new Date(data.start_time), {
  message: 'Час закінчення має бути після початку',
  path: ['end_time'],
})
export type LessonFormData = z.infer<typeof lessonSchema>

export const homeworkSchema = z.object({
  group_id: z.string().uuid().optional(),
  student_id: z.string().uuid().optional(),
  title: z.string().min(3, 'Мінімум 3 символи').max(300),
  description: z.string().max(5000).optional(),
  due_date: z.string().optional(),
}).refine((data) => Boolean(data.group_id) !== Boolean(data.student_id), {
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
}).refine((data) => data.password === data.confirm_password, {
  message: 'Паролі не співпадають',
  path: ['confirm_password'],
})
export type RegisterFormData = z.infer<typeof registerSchema>
