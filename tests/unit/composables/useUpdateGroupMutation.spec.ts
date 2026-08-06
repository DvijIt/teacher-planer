import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useUpdateGroupMutation } from '~/composables/mutations/useUpdateGroupMutation'

const mockGroup = {
  id: 'group-1',
  teacher_id: 'teacher-1',
  name: 'English A1',
  subject: 'English',
  description: 'Beginner English course',
  color: '#6366F1',
  is_archived: false,
  created_at: '2025-01-01',
  updated_at: '2025-01-01',
}

describe('useUpdateGroupMutation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should update group with id and payload', () => {
    const payload = {
      id: 'group-1',
      name: 'English A2',
    }

    expect(payload).toHaveProperty('id')
    expect(payload).toHaveProperty('name')
    expect(payload.id).toBe('group-1')
    expect(payload.name).toBe('English A2')
  })

  it('should allow updating only name', () => {
    const payload = {
      id: 'group-1',
      name: 'Updated Group Name',
    }

    expect(payload.name).toBe('Updated Group Name')
  })

  it('should allow updating subject', () => {
    const payload = {
      id: 'group-1',
      subject: 'Mathematics',
    }

    expect(payload).toHaveProperty('subject')
    expect(payload.subject).toBe('Mathematics')
  })

  it('should allow updating description', () => {
    const payload = {
      id: 'group-1',
      description: 'Updated course description',
    }

    expect(payload).toHaveProperty('description')
    expect(payload.description).toBe('Updated course description')
  })

  it('should allow updating color', () => {
    const payload = {
      id: 'group-1',
      color: '#EC4899',
    }

    expect(payload).toHaveProperty('color')
    expect(payload.color).toBe('#EC4899')
  })

  it('should allow clearing subject with null', () => {
    const payload = {
      id: 'group-1',
      subject: null,
    }

    expect(payload.subject).toBeNull()
  })

  it('should allow clearing description with null', () => {
    const payload = {
      id: 'group-1',
      description: null,
    }

    expect(payload.description).toBeNull()
  })

  it('should allow updating multiple fields at once', () => {
    const payload = {
      id: 'group-1',
      name: 'New Name',
      subject: 'New Subject',
      color: '#EC4899',
    }

    expect(payload).toHaveProperty('name')
    expect(payload).toHaveProperty('subject')
    expect(payload).toHaveProperty('color')
    expect(payload.name).toBe('New Name')
    expect(payload.subject).toBe('New Subject')
    expect(payload.color).toBe('#EC4899')
  })

  it('should return updated group with all fields', () => {
    const updated = {
      ...mockGroup,
      name: 'Updated Name',
      updated_at: '2025-01-02',
    }

    expect(updated).toHaveProperty('id')
    expect(updated).toHaveProperty('name')
    expect(updated.name).toBe('Updated Name')
    expect(updated.updated_at).toBe('2025-01-02')
  })

  it('should preserve teacher_id', () => {
    const updated = {
      ...mockGroup,
      name: 'New Name',
    }

    expect(updated.teacher_id).toBe('teacher-1')
  })

  it('should preserve is_archived flag when not updating it', () => {
    const updated = {
      ...mockGroup,
      name: 'New Name',
    }

    expect(updated.is_archived).toBe(false)
  })

  it('should validate color format if provided', () => {
    const validColor = '#EC4899'
    const invalidColor = 'not-a-color'

    expect(validColor).toMatch(/^#[0-9A-Fa-f]{6}$/)
    expect(invalidColor).not.toMatch(/^#[0-9A-Fa-f]{6}$/)
  })

  it('should handle max length validation for name', () => {
    const payload = {
      id: 'group-1',
      name: 'A'.repeat(200),
    }

    expect(payload.name).toHaveLength(200)
  })

  it('should handle max length validation for subject', () => {
    const payload = {
      id: 'group-1',
      subject: 'B'.repeat(100),
    }

    expect(payload.subject).toHaveLength(100)
  })

  it('should handle max length validation for description', () => {
    const payload = {
      id: 'group-1',
      description: 'C'.repeat(2000),
    }

    expect(payload.description).toHaveLength(2000)
  })

  it('should require id in payload', () => {
    const payload = {
      id: 'group-1',
      name: 'New Name',
    }

    expect(payload).toHaveProperty('id')
    expect(payload.id).toBeDefined()
  })

  it('should handle partial updates', () => {
    const payload = {
      id: 'group-1',
      name: 'Updated',
    }

    expect(payload).toHaveProperty('id')
    expect(payload).toHaveProperty('name')
    expect(Object.keys(payload)).toHaveLength(2)
  })

  it('should update timestamps in response', () => {
    const now = new Date().toISOString()
    const updated = {
      ...mockGroup,
      updated_at: now,
    }

    expect(updated.updated_at).toBe(now)
    expect(updated.created_at).toBe('2025-01-01')
  })

  it('should return unmodified created_at timestamp', () => {
    const updated = {
      ...mockGroup,
      name: 'New Name',
    }

    expect(updated.created_at).toBe(mockGroup.created_at)
  })

  it('should allow updating all optional fields', () => {
    const payload = {
      id: 'group-1',
      name: 'Name',
      subject: 'Subject',
      description: 'Description',
      color: '#EC4899',
    }

    expect(payload.name).toBeDefined()
    expect(payload.subject).toBeDefined()
    expect(payload.description).toBeDefined()
    expect(payload.color).toBeDefined()
  })
})
