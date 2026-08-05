import type {
  Group, GroupStudent, Student, Lesson, Homework, HomeworkStatusRow, Teacher,
} from './domain'
import type { SubscriptionStatus } from './enums'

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

export interface TeacherProfile extends Teacher {
  subscriptionStatus: SubscriptionStatus
}
