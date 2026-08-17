import type {
  GroupsQueryParams,
  HomeworkQueryParams,
  ScheduleQueryParams,
  StudentsQueryParams,
} from '~~/types'

export const queryKeys = {
  groups: {
    all: ['groups'] as const,
    lists: () => [...queryKeys.groups.all, 'list'] as const,
    list: (filters?: GroupsQueryParams) => [...queryKeys.groups.lists(), filters] as const,
    detail: (id: string) => [...queryKeys.groups.all, 'detail', id] as const,
  },

  students: {
    all: ['students'] as const,
    lists: () => [...queryKeys.students.all, 'list'] as const,
    list: (filters?: StudentsQueryParams) => [...queryKeys.students.lists(), filters] as const,
    detail: (id: string) => [...queryKeys.students.all, 'detail', id] as const,
  },

  schedule: {
    all: ['schedule'] as const,
    lists: () => [...queryKeys.schedule.all, 'list'] as const,
    list: (filters?: ScheduleQueryParams) => [...queryKeys.schedule.lists(), filters] as const,
    range: (from: string, to: string) => [...queryKeys.schedule.all, { from, to }] as const,
    byGroup: (groupId: string) => [...queryKeys.schedule.all, 'group', groupId] as const,
    byStudent: (studentId: string) => [...queryKeys.schedule.all, 'student', studentId] as const,
  },

  homework: {
    all: ['homework'] as const,
    lists: () => [...queryKeys.homework.all, 'list'] as const,
    list: (filters?: HomeworkQueryParams) => [...queryKeys.homework.lists(), filters] as const,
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
