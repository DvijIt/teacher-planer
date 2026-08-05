# Type Definitions Specification

## Overview

TypeScript-типи для Teacher Planner. Генеруються з Supabase CLI + ручні розширення,
за тим самим підходом, що й раніше (`types/supabase.ts` авто, решта — вручну).

```bash
npx supabase gen types typescript --project-id <project-id> > types/supabase.ts
```

## Database Types (types/supabase.ts, скорочено — реальний файл генерується)

```typescript
export type Json =
  | string | number | boolean | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      teachers: {
        Row: {
          id: string
          email: string
          first_name: string
          last_name: string
          phone: string | null
          timezone: string
          locale: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          first_name?: string
          last_name?: string
          phone?: string | null
          timezone?: string
          locale?: string
        }
        Update: Partial<Database['public']['Tables']['teachers']['Insert']>
      }
      subscriptions: {
        Row: {
          id: string
          teacher_id: string
          plan: SubscriptionPlan
          status: SubscriptionStatus
          current_period_start: string | null
          current_period_end: string | null
          wayforpay_order_reference: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          teacher_id: string
          plan?: SubscriptionPlan
          status?: SubscriptionStatus
          current_period_start?: string | null
          current_period_end?: string | null
          wayforpay_order_reference?: string | null
        }
        Update: Partial<Database['public']['Tables']['subscriptions']['Insert']>
      }
      subscription_payments: {
        Row: {
          id: string
          teacher_id: string
          subscription_id: string
          plan: SubscriptionPlan
          amount: number
          currency: string
          wayforpay_order_reference: string | null
          wayforpay_transaction_status: string | null
          wayforpay_response: Json | null
          status: SubscriptionPaymentStatus
          paid_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          teacher_id: string
          subscription_id: string
          plan: SubscriptionPlan
          amount: number
          currency?: string
          wayforpay_order_reference?: string | null
        }
        Update: Partial<Database['public']['Tables']['subscription_payments']['Insert']>
      }
      students: {
        Row: {
          id: string
          teacher_id: string
          first_name: string
          last_name: string
          phone: string | null
          email: string | null
          parent_contact: string | null
          notes: string | null
          individual_lessons_balance: number
          is_archived: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          teacher_id: string
          first_name: string
          last_name: string
          phone?: string | null
          email?: string | null
          parent_contact?: string | null
          notes?: string | null
          individual_lessons_balance?: number
          is_archived?: boolean
        }
        Update: Partial<Database['public']['Tables']['students']['Insert']>
      }
      groups: {
        Row: {
          id: string
          teacher_id: string
          name: string
          subject: string | null
          description: string | null
          color: string
          is_archived: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          teacher_id: string
          name: string
          subject?: string | null
          description?: string | null
          color?: string
          is_archived?: boolean
        }
        Update: Partial<Database['public']['Tables']['groups']['Insert']>
      }
      group_students: {
        Row: {
          id: string
          group_id: string
          student_id: string
          joined_at: string
          left_at: string | null
          is_active: boolean
          lessons_balance: number
        }
        Insert: {
          id?: string
          group_id: string
          student_id: string
          is_active?: boolean
          lessons_balance?: number
        }
        Update: Partial<Database['public']['Tables']['group_students']['Insert']>
      }
      lessons: {
        Row: {
          id: string
          teacher_id: string
          group_id: string | null
          student_id: string | null
          title: string | null
          start_time: string
          end_time: string
          location: string | null
          is_online: boolean
          recurrence: LessonRecurrence
          recurrence_end_date: string | null
          parent_lesson_id: string | null
          is_cancelled: boolean
          cancelled_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          teacher_id: string
          group_id?: string | null
          student_id?: string | null
          title?: string | null
          start_time: string
          end_time: string
          location?: string | null
          is_online?: boolean
          recurrence?: LessonRecurrence
          recurrence_end_date?: string | null
          parent_lesson_id?: string | null
          is_cancelled?: boolean
        }
        Update: Partial<Database['public']['Tables']['lessons']['Insert']>
      }
      homework: {
        Row: {
          id: string
          teacher_id: string
          group_id: string | null
          student_id: string | null
          title: string
          description: string | null
          due_date: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          teacher_id: string
          group_id?: string | null
          student_id?: string | null
          title: string
          description?: string | null
          due_date?: string | null
        }
        Update: Partial<Database['public']['Tables']['homework']['Insert']>
      }
      homework_statuses: {
        Row: {
          id: string
          homework_id: string
          student_id: string
          status: HomeworkStatus
          note: string | null
          updated_at: string
        }
        Insert: {
          id?: string
          homework_id: string
          student_id: string
          status?: HomeworkStatus
          note?: string | null
        }
        Update: Partial<Database['public']['Tables']['homework_statuses']['Insert']>
      }
    }
    Enums: {
      subscription_plan: SubscriptionPlan
      subscription_status: SubscriptionStatus
      subscription_payment_status: SubscriptionPaymentStatus
      lesson_recurrence: LessonRecurrence
      homework_status: HomeworkStatus
    }
  }
}
```

## Enum Types (types/enums.ts)

```typescript
export type SubscriptionPlan = 'monthly' | 'yearly'
export type SubscriptionStatus = 'active' | 'expired' | 'canceled'
export type SubscriptionPaymentStatus = 'pending' | 'completed' | 'failed'

export type LessonRecurrence = 'none' | 'daily' | 'weekly' | 'biweekly' | 'monthly'

export type HomeworkStatus = 'not_done' | 'in_progress' | 'done' | 'needs_review'
```

## Domain Types (types/domain.ts)

```typescript
import type { Database } from './supabase'

export type Teacher = Database['public']['Tables']['teachers']['Row']
export type Subscription = Database['public']['Tables']['subscriptions']['Row']
export type SubscriptionPayment = Database['public']['Tables']['subscription_payments']['Row']
export type Student = Database['public']['Tables']['students']['Row']
export type Group = Database['public']['Tables']['groups']['Row']
export type GroupStudent = Database['public']['Tables']['group_students']['Row']
export type Lesson = Database['public']['Tables']['lessons']['Row']
export type Homework = Database['public']['Tables']['homework']['Row']
export type HomeworkStatusRow = Database['public']['Tables']['homework_statuses']['Row']

export type TeacherInsert = Database['public']['Tables']['teachers']['Insert']
export type StudentInsert = Database['public']['Tables']['students']['Insert']
export type GroupInsert = Database['public']['Tables']['groups']['Insert']
export type GroupStudentInsert = Database['public']['Tables']['group_students']['Insert']
export type LessonInsert = Database['public']['Tables']['lessons']['Insert']
export type HomeworkInsert = Database['public']['Tables']['homework']['Insert']
export type HomeworkStatusInsert = Database['public']['Tables']['homework_statuses']['Insert']

export type TeacherUpdate = Database['public']['Tables']['teachers']['Update']
export type StudentUpdate = Database['public']['Tables']['students']['Update']
export type GroupUpdate = Database['public']['Tables']['groups']['Update']
export type GroupStudentUpdate = Database['public']['Tables']['group_students']['Update']
export type LessonUpdate = Database['public']['Tables']['lessons']['Update']
export type HomeworkUpdate = Database['public']['Tables']['homework']['Update']
export type HomeworkStatusUpdate = Database['public']['Tables']['homework_statuses']['Update']
```

## Extended Types (types/extended.ts)

```typescript
import type {
  Group, GroupStudent, Student, Lesson, Homework, HomeworkStatusRow,
} from './domain'

export interface GroupStudentWithStudent extends GroupStudent {
  student: Student
}

export interface GroupWithMembers extends Group {
  members: GroupStudentWithStudent[]
}

export interface StudentWithGroups extends Student {
  groups: (GroupStudent & { group: Group })[]
}

export interface LessonWithTarget extends Lesson {
  group?: Pick<Group, 'id' | 'name' | 'color'>
  student?: Pick<Student, 'id' | 'first_name' | 'last_name'>
}

export interface HomeworkWithStatuses extends Homework {
  statuses: (HomeworkStatusRow & { student: Student })[]
  stats: {
    total: number
    done: number
    needs_review: number
  }
}

export interface CurrentTeacher {
  id: string
  email: string
  teacher: import('./domain').Teacher
  subscriptionStatus: import('./enums').SubscriptionStatus
}
```

## API Types (types/api.ts)

```typescript
export interface PaginationParams {
  page?: number
  limit?: number
}

export interface DateRangeParams {
  from?: string
  to?: string
}

export interface StudentsQueryParams extends PaginationParams {
  search?: string
  group_id?: string
  include_archived?: boolean
}

export interface ScheduleQueryParams extends DateRangeParams {
  group_id?: string
  student_id?: string
  include_cancelled?: boolean
}

export interface HomeworkQueryParams extends PaginationParams {
  group_id?: string
  student_id?: string
}

export interface ApiResponse<T> {
  data: T
  error: null
}

export interface ApiError {
  data: null
  error: {
    code: string
    message: string
    details?: Record<string, unknown>
  }
}

export type ApiResult<T> = ApiResponse<T> | ApiError

export interface PaginatedResponse<T> {
  data: T[]
  pagination: {
    page: number
    limit: number
    total: number
    total_pages: number
    has_next: boolean
    has_prev: boolean
  }
}

// Mutation payloads
export interface CreateStudentPayload {
  first_name: string
  last_name: string
  phone?: string
  email?: string
  parent_contact?: string
  notes?: string
}

export interface CreateGroupPayload {
  name: string
  subject?: string
  description?: string
  color?: string
}

export interface AddStudentToGroupPayload {
  group_id: string
  student_id: string
  lessons_balance?: number
}

export interface UpdateLessonsBalancePayload {
  group_student_id?: string   // для балансу в межах групи
  student_id?: string         // для individual_lessons_balance
  balance: number
}

export interface CreateLessonPayload {
  group_id?: string
  student_id?: string
  title?: string
  start_time: string
  end_time: string
  location?: string
  is_online?: boolean
  recurrence?: import('./enums').LessonRecurrence
  recurrence_end_date?: string
}

export interface CreateHomeworkPayload {
  group_id?: string
  student_id?: string
  title: string
  description?: string
  due_date?: string
}

export interface UpdateHomeworkStatusPayload {
  homework_status_id: string
  status: import('./enums').HomeworkStatus
  note?: string
}

export interface CreateSubscriptionPaymentPayload {
  plan: import('./enums').SubscriptionPlan
}
```

## Form Types (types/forms.ts)

```typescript
import { z } from 'zod'

export const studentSchema = z.object({
  first_name: z.string().min(2, 'Мінімум 2 символи').max(100),
  last_name: z.string().min(2, 'Мінімум 2 символи').max(100),
  phone: z.string().regex(/^\+?[0-9]{10,15}$/, 'Невірний формат телефону').optional(),
  email: z.string().email('Невірний email').optional().or(z.literal('')),
  parent_contact: z.string().max(255).optional(),
  notes: z.string().max(2000).optional(),
})
export type StudentFormData = z.infer<typeof studentSchema>

export const groupSchema = z.object({
  name: z.string().min(2, 'Мінімум 2 символи').max(200),
  subject: z.string().max(100).optional(),
  description: z.string().max(2000).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#6366F1'),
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
}).refine((data) => !!data.group_id !== !!data.student_id, {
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
}).refine((data) => !!data.group_id !== !!data.student_id, {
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
```

Прибрано з попередньої версії: `role` у `registerSchema` (єдина роль),
`teacherProfileSchema` (ринкові поля), `packageSchema` (пакети занять — не потрібні
для ручного обліку), `submissionSchema`/`gradingSchema` (немає здачі/оцінювання ДЗ).

## WayForPay Types (types/wayforpay.ts)

Без змін відносно структури форм запиту/відповіді WayForPay (лишається однаковим
API незалежно від того, хто мерчант). Різниця — використання: тепер один
платформовий `merchantAccount`/`merchantSecretKey` з env, а не з таблиці `teachers`.

```typescript
export interface WayForPayRequest {
  merchantAccount: string
  merchantDomainName: string
  orderReference: string
  orderDate: number
  amount: number
  currency: string
  productName: string[]
  productCount: number[]
  productPrice: number[]
  merchantSignature: string
  returnUrl?: string
  serviceUrl?: string
  language?: 'UA' | 'RU' | 'EN'
}

export type WayForPayTransactionStatus =
  | 'InProcessing' | 'WaitingAuthComplete' | 'Approved' | 'Pending'
  | 'Expired' | 'Refunded' | 'Voided' | 'Declined' | 'RefundInProcessing'

export interface WayForPayWebhookPayload {
  merchantAccount: string
  orderReference: string
  merchantSignature: string
  amount: number
  currency: string
  authCode: string
  createdDate: number
  processingDate: number
  cardPan: string
  cardType: string
  transactionStatus: WayForPayTransactionStatus
  reason: string
  reasonCode: number
  fee?: number
  paymentSystem: string
}
```

## Index File (types/index.ts)

```typescript
export * from './supabase'
export * from './enums'
export * from './domain'
export * from './extended'
export * from './api'
export * from './forms'
export * from './wayforpay'

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './supabase'

export type TypedSupabaseClient = SupabaseClient<Database>
```
