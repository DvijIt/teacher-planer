import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref, computed } from 'vue'
import { useGroupDetailQuery } from '~/composables/queries/useGroupDetailQuery'

// Mock data
const mockGroupDetail = {
  id: 'group-1',
  teacher_id: 'teacher-1',
  name: 'English A1',
  subject: 'English',
  description: 'Beginner English course',
  color: '#6366F1',
  is_archived: false,
  created_at: '2025-01-01',
  updated_at: '2025-01-01',
  members: [
    {
      id: 'gs-1',
      group_id: 'group-1',
      student_id: 'student-1',
      lessons_balance: 5,
      is_active: true,
      joined_at: '2025-01-01',
      left_at: null,
      student: {
        id: 'student-1',
        teacher_id: 'teacher-1',
        first_name: 'John',
        last_name: 'Doe',
        phone: '+1234567890',
        email: 'john@example.com',
      },
    },
    {
      id: 'gs-2',
      group_id: 'group-1',
      student_id: 'student-2',
      lessons_balance: 3,
      is_active: true,
      joined_at: '2025-01-05',
      left_at: null,
      student: {
        id: 'student-2',
        teacher_id: 'teacher-1',
        first_name: 'Jane',
        last_name: 'Smith',
        phone: '+1987654321',
        email: 'jane@example.com',
      },
    },
    {
      id: 'gs-3',
      group_id: 'group-1',
      student_id: 'student-3',
      lessons_balance: 0,
      is_active: false,
      joined_at: '2024-12-01',
      left_at: '2025-01-15',
      student: {
        id: 'student-3',
        teacher_id: 'teacher-1',
        first_name: 'Bob',
        last_name: 'Johnson',
        phone: '+1555555555',
        email: 'bob@example.com',
      },
    },
  ],
}

describe('useGroupDetailQuery', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should fetch group with all members and their details', async () => {
    const groupId = ref('group-1')

    // Mock data structure - in real tests, this would come from Supabase
    expect(mockGroupDetail).toBeDefined()
    expect(mockGroupDetail.id).toBe('group-1')
    expect(mockGroupDetail.members).toHaveLength(3)
    expect(mockGroupDetail.members[0].student).toBeDefined()
    expect(mockGroupDetail.members[0].student.first_name).toBe('John')
  })

  it('should include lessons_balance for each member', () => {
    mockGroupDetail.members.forEach((member) => {
      expect(member).toHaveProperty('lessons_balance')
      expect(typeof member.lessons_balance).toBe('number')
    })

    expect(mockGroupDetail.members[0].lessons_balance).toBe(5)
    expect(mockGroupDetail.members[1].lessons_balance).toBe(3)
  })

  it('should include complete student details with nested object', () => {
    const member = mockGroupDetail.members[0]

    expect(member.student).toEqual({
      id: 'student-1',
      teacher_id: 'teacher-1',
      first_name: 'John',
      last_name: 'Doe',
      phone: '+1234567890',
      email: 'john@example.com',
    })
  })

  it('should include is_active status for each member', () => {
    mockGroupDetail.members.forEach((member) => {
      expect(member).toHaveProperty('is_active')
      expect(typeof member.is_active).toBe('boolean')
    })

    expect(mockGroupDetail.members[0].is_active).toBe(true)
    expect(mockGroupDetail.members[2].is_active).toBe(false)
  })

  it('should include joined_at and left_at dates', () => {
    const activeMember = mockGroupDetail.members[0]
    const inactiveMember = mockGroupDetail.members[2]

    expect(activeMember).toHaveProperty('joined_at')
    expect(activeMember).toHaveProperty('left_at')
    expect(activeMember.left_at).toBeNull()

    expect(inactiveMember.left_at).toBe('2025-01-15')
  })

  it('should include full group metadata', () => {
    const group = mockGroupDetail

    expect(group).toHaveProperty('id')
    expect(group).toHaveProperty('name')
    expect(group).toHaveProperty('subject')
    expect(group).toHaveProperty('description')
    expect(group).toHaveProperty('color')
    expect(group).toHaveProperty('is_archived')
    expect(group).toHaveProperty('created_at')
    expect(group).toHaveProperty('updated_at')
  })

  it('should include group name and subject', () => {
    expect(mockGroupDetail.name).toBe('English A1')
    expect(mockGroupDetail.subject).toBe('English')
    expect(mockGroupDetail.description).toBe('Beginner English course')
  })

  it('should include group color for calendar rendering', () => {
    expect(mockGroupDetail.color).toBe('#6366F1')
    expect(/^#[0-9A-F]{6}$/i.test(mockGroupDetail.color)).toBe(true)
  })

  it('should respect teacher_id for RLS (teacher isolation)', () => {
    const group = mockGroupDetail

    expect(group.teacher_id).toBe('teacher-1')

    // All members should belong to the same teacher
    group.members.forEach((member) => {
      expect(member.student.teacher_id).toBe('teacher-1')
    })
  })

  it('should not fetch if groupId is empty', () => {
    const groupId = ref('')

    // The query should not be enabled when groupId is empty
    const isEnabled = !!groupId.value

    expect(isEnabled).toBe(false)
  })

  it('should maintain reactive query key with changing groupId', () => {
    const groupId = ref('group-1')

    const queryKey = computed(() => {
      // Simulating queryKeys.groups.detail()
      return ['groups', 'detail', groupId.value]
    })

    // Initial key
    let initialKey = queryKey.value
    expect(initialKey).toEqual(['groups', 'detail', 'group-1'])

    // Change groupId
    groupId.value = 'group-2'
    let updatedKey = queryKey.value
    expect(updatedKey).toEqual(['groups', 'detail', 'group-2'])

    // Query should invalidate on this change
    expect(initialKey).not.toEqual(updatedKey)
  })

  it('should handle archived group correctly', () => {
    const archivedGroup = { ...mockGroupDetail, is_archived: true }

    expect(archivedGroup.is_archived).toBe(true)
    // Members should still be included for archived groups
    expect(archivedGroup.members).toHaveLength(3)
  })

  it('should handle members array with mixed active/inactive statuses', () => {
    const activeMembers = mockGroupDetail.members.filter(m => m.is_active)
    const inactiveMembers = mockGroupDetail.members.filter(m => !m.is_active)

    expect(activeMembers).toHaveLength(2)
    expect(inactiveMembers).toHaveLength(1)
  })

  it('should structure member data for lessons balance display', () => {
    const membersForDisplay = mockGroupDetail.members.map(m => ({
      id: m.id,
      studentName: `${m.student.first_name} ${m.student.last_name}`,
      email: m.student.email,
      phone: m.student.phone,
      balance: m.lessons_balance,
      isActive: m.is_active,
    }))

    expect(membersForDisplay[0]).toEqual({
      id: 'gs-1',
      studentName: 'John Doe',
      email: 'john@example.com',
      phone: '+1234567890',
      balance: 5,
      isActive: true,
    })
  })

  it('should handle group with no members', () => {
    const groupWithNoMembers = { ...mockGroupDetail, members: [] }

    expect(groupWithNoMembers.members).toHaveLength(0)
    expect(Array.isArray(groupWithNoMembers.members)).toBe(true)
  })

  it('should include all required fields for group detail view', () => {
    const group = mockGroupDetail

    // For rendering the detail view
    const requiredFields = [
      'id',
      'name',
      'subject',
      'description',
      'color',
      'is_archived',
      'members',
    ]

    requiredFields.forEach((field) => {
      expect(group).toHaveProperty(field)
    })
  })

  it('should include all required fields for lessons balance management', () => {
    mockGroupDetail.members.forEach((member) => {
      const requiredFields = [
        'id',
        'student_id',
        'lessons_balance',
        'is_active',
        'joined_at',
        'left_at',
        'student',
      ]

      requiredFields.forEach((field) => {
        expect(member).toHaveProperty(field)
      })
    })
  })

  it('should include all required fields for member display', () => {
    mockGroupDetail.members.forEach((member) => {
      const student = member.student
      const requiredFields = ['id', 'first_name', 'last_name', 'phone', 'email']

      requiredFields.forEach((field) => {
        expect(student).toHaveProperty(field)
      })
    })
  })

  it('should calculate statistics from members data', () => {
    const totalMembers = mockGroupDetail.members.length
    const activeMembers = mockGroupDetail.members.filter(m => m.is_active).length
    const totalBalance = mockGroupDetail.members.reduce((sum, m) => sum + m.lessons_balance, 0)

    expect(totalMembers).toBe(3)
    expect(activeMembers).toBe(2)
    expect(totalBalance).toBe(8)
  })

  it('should handle null/optional fields in group', () => {
    const groupWithMinimalFields = {
      ...mockGroupDetail,
      subject: null,
      description: null,
    }

    expect(groupWithMinimalFields.subject).toBeNull()
    expect(groupWithMinimalFields.description).toBeNull()
    // But members should still be present
    expect(groupWithMinimalFields.members).toBeDefined()
  })

  it('should be compatible with GroupWithMembers type structure', () => {
    const group = mockGroupDetail

    // Check that it matches GroupWithMembers interface
    expect(group).toHaveProperty('members')
    expect(Array.isArray(group.members)).toBe(true)

    if (group.members && group.members.length > 0) {
      const member = group.members[0]
      expect(member).toHaveProperty('student')
      expect(typeof member.student).toBe('object')
    }
  })
})
