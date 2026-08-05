# Composables Structure Specification

## Overview

TanStack Query (`@peterbud/nuxt-query`) для data fetching/caching/mutations. Немає
поділу teacher/student — один набір composables на весь домен.

## Directory Structure

```
composables/
├── auth/
│   ├── useLogin.ts
│   ├── useLogout.ts
│   ├── usePasswordReset.ts
│   └── useRegister.ts
├── queries/
│   ├── keys.ts
│   ├── useGroupsQuery.ts
│   ├── useGroupDetailQuery.ts
│   ├── useStudentsQuery.ts
│   ├── useStudentDetailQuery.ts
│   ├── useScheduleQuery.ts
│   ├── useHomeworkQuery.ts
│   ├── useHomeworkDetailQuery.ts
│   ├── useSubscriptionQuery.ts
│   └── useSubscriptionPaymentsQuery.ts
├── mutations/
│   ├── useCreateGroupMutation.ts
│   ├── useUpdateGroupMutation.ts
│   ├── useArchiveGroupMutation.ts
│   ├── useCreateStudentMutation.ts
│   ├── useUpdateStudentMutation.ts
│   ├── useArchiveStudentMutation.ts
│   ├── useAddStudentToGroupMutation.ts
│   ├── useRemoveStudentFromGroupMutation.ts
│   ├── useUpdateLessonsBalanceMutation.ts
│   ├── useCreateLessonMutation.ts
│   ├── useUpdateLessonMutation.ts
│   ├── useCancelLessonMutation.ts
│   ├── useCreateHomeworkMutation.ts
│   ├── useUpdateHomeworkStatusMutation.ts
│   └── useCreateSubscriptionPaymentMutation.ts
└── shared/
    ├── useProfile.ts        # поточний teacher + subscriptionStatus
    ├── usePagination.ts
    └── useError.ts
```

Прибрано повністю: `queries/student/*`, `mutations/student/*`, `realtime/*`
(notifications), усе `materials`-related, `useFileUpload.ts` (немає Storage в MVP).

## Query Key Factory (composables/queries/keys.ts)

```typescript
export const queryKeys = {
  groups: {
    all: ['groups'] as const,
    lists: () => [...queryKeys.groups.all, 'list'] as const,
    list: (filters?: Record<string, unknown>) => [...queryKeys.groups.lists(), filters] as const,
    detail: (id: string) => [...queryKeys.groups.all, 'detail', id] as const,
  },
  students: {
    all: ['students'] as const,
    lists: () => [...queryKeys.students.all, 'list'] as const,
    list: (filters?: Record<string, unknown>) => [...queryKeys.students.lists(), filters] as const,
    detail: (id: string) => [...queryKeys.students.all, 'detail', id] as const,
  },
  schedule: {
    all: ['schedule'] as const,
    range: (from: string, to: string) => [...queryKeys.schedule.all, { from, to }] as const,
    byGroup: (groupId: string) => [...queryKeys.schedule.all, 'group', groupId] as const,
    byStudent: (studentId: string) => [...queryKeys.schedule.all, 'student', studentId] as const,
  },
  homework: {
    all: ['homework'] as const,
    lists: () => [...queryKeys.homework.all, 'list'] as const,
    list: (filters?: Record<string, unknown>) => [...queryKeys.homework.lists(), filters] as const,
    detail: (id: string) => [...queryKeys.homework.all, 'detail', id] as const,
  },
  subscription: {
    current: () => ['subscription', 'current'] as const,
    payments: () => ['subscription', 'payments'] as const,
  },
  profile: {
    current: () => ['profile', 'current'] as const,
  },
}
```

## Queries (приклади)

### useGroupsQuery.ts

```typescript
import type { GroupWithMembers } from '~~/types'
import { queryKeys } from './keys'

export function useGroupsQuery(params?: Ref<{ search?: string; include_archived?: boolean }>) {
  const client = useSupabaseClient()

  return useQuery({
    queryKey: computed(() => queryKeys.groups.list(params?.value)),
    queryFn: async (): Promise<GroupWithMembers[]> => {
      let query = client
        .from('groups')
        .select('*, members:group_students(*, student:students(*))')
        .order('created_at', { ascending: false })

      if (!params?.value.include_archived) query = query.eq('is_archived', false)
      if (params?.value.search) query = query.ilike('name', `%${params.value.search}%`)

      const { data, error } = await query
      if (error) throw error
      return data as GroupWithMembers[]
    },
  })
}
```

### useScheduleQuery.ts

```typescript
import type { LessonWithTarget, DateRangeParams } from '~~/types'
import { queryKeys } from './keys'

export function useScheduleQuery(params: Ref<DateRangeParams & { group_id?: string; student_id?: string }>) {
  const client = useSupabaseClient()

  return useQuery({
    queryKey: computed(() => queryKeys.schedule.range(params.value.from!, params.value.to!)),
    queryFn: async (): Promise<LessonWithTarget[]> => {
      let query = client
        .from('lessons')
        .select('*, group:groups(id, name, color), student:students(id, first_name, last_name)')
        .gte('start_time', params.value.from!)
        .lte('start_time', params.value.to!)
        .eq('is_cancelled', false)
        .order('start_time', { ascending: true })

      if (params.value.group_id) query = query.eq('group_id', params.value.group_id)
      if (params.value.student_id) query = query.eq('student_id', params.value.student_id)

      const { data, error } = await query
      if (error) throw error
      return data as LessonWithTarget[]
    },
    enabled: computed(() => !!params.value.from && !!params.value.to),
  })
}
```

### useHomeworkDetailQuery.ts (матриця статусів)

```typescript
import type { HomeworkWithStatuses } from '~~/types'
import { queryKeys } from './keys'

export function useHomeworkDetailQuery(homeworkId: Ref<string>) {
  const client = useSupabaseClient()

  return useQuery({
    queryKey: computed(() => queryKeys.homework.detail(homeworkId.value)),
    queryFn: async (): Promise<HomeworkWithStatuses> => {
      const { data, error } = await client
        .from('homework')
        .select('*, statuses:homework_statuses(*, student:students(*))')
        .eq('id', homeworkId.value)
        .single()

      if (error) throw error

      const statuses = data.statuses ?? []
      return {
        ...data,
        stats: {
          total: statuses.length,
          done: statuses.filter((s: any) => s.status === 'done').length,
          needs_review: statuses.filter((s: any) => s.status === 'needs_review').length,
        },
      } as HomeworkWithStatuses
    },
    enabled: computed(() => !!homeworkId.value),
  })
}
```

### useSubscriptionQuery.ts

```typescript
import type { Subscription } from '~~/types'
import { queryKeys } from './keys'

export function useSubscriptionQuery() {
  const client = useSupabaseClient()
  const user = useSupabaseUser()

  return useQuery({
    queryKey: queryKeys.subscription.current(),
    queryFn: async (): Promise<Subscription> => {
      const { data, error } = await client
        .from('subscriptions')
        .select('*')
        .eq('teacher_id', user.value!.sub)
        .single()
      if (error) throw error
      return data
    },
    enabled: computed(() => !!user.value),
  })
}
```

## Mutations (приклади)

### useUpdateLessonsBalanceMutation.ts

```typescript
import type { UpdateLessonsBalancePayload } from '~~/types'
import { queryKeys } from '../queries/keys'

export function useUpdateLessonsBalanceMutation() {
  const client = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: UpdateLessonsBalancePayload) => {
      if (payload.group_student_id) {
        const { error } = await client
          .from('group_students')
          .update({ lessons_balance: payload.balance })
          .eq('id', payload.group_student_id)
        if (error) throw error
      } else if (payload.student_id) {
        const { error } = await client
          .from('students')
          .update({ individual_lessons_balance: payload.balance })
          .eq('id', payload.student_id)
        if (error) throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.groups.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.students.all })
    },
  })
}
```

### useUpdateHomeworkStatusMutation.ts

```typescript
import type { UpdateHomeworkStatusPayload } from '~~/types'
import { queryKeys } from '../queries/keys'

export function useUpdateHomeworkStatusMutation() {
  const client = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: UpdateHomeworkStatusPayload) => {
      const { data, error } = await client
        .from('homework_statuses')
        .update({ status: payload.status, note: payload.note })
        .eq('id', payload.homework_status_id)
        .select()
        .single()
      if (error) throw error
      return data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.homework.detail(data.homework_id) })
    },
  })
}
```

### useCreateLessonMutation.ts

```typescript
import type { CreateLessonPayload, Lesson } from '~~/types'
import { queryKeys } from '../queries/keys'

export function useCreateLessonMutation() {
  const client = useSupabaseClient()
  const queryClient = useQueryClient()
  const user = useSupabaseUser()

  return useMutation({
    mutationFn: async (payload: CreateLessonPayload): Promise<Lesson> => {
      const { data, error } = await client
        .from('lessons')
        .insert({ ...payload, teacher_id: user.value!.sub })
        .select()
        .single()
      if (error) throw error

      // якщо recurrence != 'none' — викликати /api/schedule/generate для розкладення повторень
      if (payload.recurrence && payload.recurrence !== 'none') {
        await $fetch('/api/schedule/generate', {
          method: 'POST',
          body: { lesson_id: data.id },
        })
      }

      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.schedule.all })
    },
  })
}
```

### useCreateSubscriptionPaymentMutation.ts

```typescript
import type { CreateSubscriptionPaymentPayload } from '~~/types'

export function useCreateSubscriptionPaymentMutation() {
  return useMutation({
    mutationFn: async (payload: CreateSubscriptionPaymentPayload) => {
      return await $fetch('/api/subscriptions/create', {
        method: 'POST',
        body: payload,
      })
    },
  })
}
```

## Shared

### useProfile.ts

```typescript
export function useProfile() {
  const { currentTeacher } = useAuth()
  return {
    teacher: computed(() => currentTeacher.value?.teacher ?? null),
    subscriptionStatus: computed(() => currentTeacher.value?.subscriptionStatus ?? 'expired'),
  }
}
```

`usePagination.ts` — без змін відносно попередньої версії.
