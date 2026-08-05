import type { SubscriptionPlan, LessonRecurrence, HomeworkStatus } from './enums'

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
  limit?: number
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

export interface CreateStudentPayload {
  first_name: string
  last_name: string
  phone?: string
  email?: string
  parent_contact?: string
  notes?: string
}

export interface UpdateStudentPayload {
  id: string
  first_name?: string
  last_name?: string
  phone?: string | null
  email?: string | null
  parent_contact?: string | null
  notes?: string | null
}

export interface CreateGroupPayload {
  name: string
  subject?: string
  description?: string
  color?: string
}

export interface UpdateGroupPayload {
  id: string
  name?: string
  subject?: string | null
  description?: string | null
  color?: string
}

export interface AddStudentToGroupPayload {
  group_id: string
  student_id: string
  lessons_balance?: number
}

export interface RemoveStudentFromGroupPayload {
  group_id: string
  student_id: string
}

export interface UpdateGroupStudentBalancePayload {
  group_id: string
  student_id: string
  balance: number
}

export interface UpdateLessonsBalancePayload {
  group_student_id?: string
  student_id?: string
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
  recurrence?: LessonRecurrence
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
  status: HomeworkStatus
  note?: string
}

export interface CreateSubscriptionPaymentPayload {
  plan: SubscriptionPlan
}
