# Groups CRUD Implementation

## Overview

Complete CRUD implementation for teacher groups, including group management, student membership management, and manual lessons balance editing within groups.

## Pages

### `/groups` (Group List)
- **Component**: `app/pages/groups/index.vue`
- **Features**:
  - Paginated table using `@tanstack/vue-table`
  - Server-side search by group name (300ms debounce, uses Supabase trgm index)
  - Archive/unarchive toggle
  - Display: name (linked), subject, active member count, status badge
  - Actions: edit group, archive/unarchive
  - "Створити групу" button opens form modal

### `/groups/[id]` (Group Detail)
- **Component**: `app/pages/groups/[id].vue`
- **Features**:
  - Group header with name, subject, color swatch
  - `GroupStudentsTab` component: table of active group members
  - Member actions: edit `lessons_balance` inline, remove from group
  - "Додати учня" button opens modal to add existing or create new student

## Components

### `GroupForm.vue` (`app/components/groups/GroupForm.vue`)
Modal form for creating/editing groups.
- **Schema**: `groupSchema` (from `types/forms.ts`)
- **Fields**: name, subject, description, color (8 preset colors via swatch picker)
- **Mutations**: `useCreateGroupMutation`, `useUpdateGroupMutation`

### `GroupList.vue` (`app/components/groups/GroupList.vue`)
Reusable table component for displaying groups.
- **Props**: `groups: GroupWithMembers[]`
- **Features**: clickable rows (links to detail), row actions dropdown

### `GroupStudentsTab.vue` (`app/components/groups/GroupStudentsTab.vue`)
Table of group members with balance editing and removal.
- **Props**: `group: GroupWithMembers`
- **Features**:
  - Member table: name (links to student detail), `lessons_balance` with +/- buttons
  - "Прибрати" action (soft-delete: sets `group_students.is_active = false, left_at = now()`)

### `AddStudentToGroupModal.vue` (`app/components/groups/AddStudentToGroupModal.vue`)
Modal for adding students to a group.
- **Features**:
  - Combobox search existing non-member students (server-side, `.ilike` filter)
  - "Створити нового учня" button reveals inline `StudentForm` for quick creation
  - On submit: creates student if needed, then adds to group (sequential mutations)

## Composables

### Queries (`app/composables/queries/`)

- **`useGroupsQuery(params: Ref<GroupsQueryParams>)`**
  - Returns paginated list of groups with member counts
  - Supports: pagination, search, include_archived filter
  - Cache key: `queryKeys.groups.list(params)`

- **`useGroupDetailQuery(groupId: Ref<string>)`**
  - Returns single group with full member details
  - Cache key: `queryKeys.groups.detail(id)`

### Mutations (`app/composables/mutations/`)

- **`useCreateGroupMutation()`**
  - Payload: `CreateGroupPayload` (name, subject, description, color)
  - Invalidates: `queryKeys.groups.lists()`, `queryKeys.groups.all`

- **`useUpdateGroupMutation()`**
  - Payload: `UpdateGroupPayload` (extends `CreateGroupPayload`, includes `id`)
  - Invalidates: `queryKeys.groups.detail(id)`, `queryKeys.groups.lists()`

- **`useArchiveGroupMutation()`**
  - Payload: `{ id: string, is_archived: boolean }`
  - Invalidates: `queryKeys.groups.detail(id)`, `queryKeys.groups.lists()`

- **`useAddStudentToGroupMutation()`**
  - Payload: `{ group_id: string, student_id: string }`
  - Invalidates: `queryKeys.groups.detail(group_id)`

- **`useRemoveStudentFromGroupMutation()`**
  - Payload: `{ group_student_id: string }`
  - Soft-delete: sets `is_active = false, left_at = now()`
  - Invalidates: `queryKeys.groups.detail(group_id)` (inferred from context)

## Types

### From `types/extended.ts`
- **`GroupMember`**: `GroupStudent & { student: Student }`
- **`GroupWithMembers`**: `Group` + `members?: GroupMember[]` + `member_count?: number`

### From `types/forms.ts`
- **`groupSchema`**: Zod schema for group validation
- **`GroupFormData`**: Inferred type from `groupSchema`

### From `types/api.ts`
- **`CreateGroupPayload`**: `{ name: string, subject?: string, description?: string, color: string }`
- **`UpdateGroupPayload`**: `Partial<CreateGroupPayload> & { id: string }`

## Import Shortcuts

Thanks to barrel exports in `types/index.ts`, you can import group-related types directly:

```typescript
// Instead of:
import { GroupWithMembers, GroupMember } from '~~/types/extended'
import { groupSchema, type GroupFormData } from '~~/types/forms'

// You can now write:
import { GroupWithMembers, GroupMember, GroupFormSchema, GroupFormData } from '~~/types'
```

## RLS & Multi-tenancy

All queries/mutations are automatically scoped to `teacher_id = auth.uid()` via Supabase RLS policies on `groups`, `group_students`, and related tables.

## Archive Behavior

Groups and students use soft-delete via `is_archived` flag:
- Archive: `is_archived = true`
- Unarchive: `is_archived = false`
- List views have "Показати архівні" toggle

Group members use soft-delete via `group_students` row state:
- Remove: `is_active = false, left_at = now()`
- Preserves history for future Schedule/Homework integration

## Lessons Balance Management

Group members' individual lesson balances are edited inline via `StudentBalanceEditor` component in the member table. Updates go through `useUpdateLessonsBalanceMutation` with `group_student_id` parameter.
