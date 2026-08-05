# Students + Groups CRUD — Design

## Context

First feature plan built on top of the Foundation migration (`docs/superpowers/plans/2026-08-05-foundation-migration.md`). Implements roadmap Phase 1.3 (`specs/12-tasks-roadmap.md`) + 1.4 — the two P0 items that block everything else (Schedule, Homework, and Billing all reference groups/students).

Domain model, RLS, and composable naming already fixed by `specs/01-database-schema.md`, `specs/02-type-definitions.md`, `specs/04-composables-structure.md`. This document only covers the delta: page-level UX flows, component responsibilities, and the decisions specific to this plan.

## Scope

In scope: `/students`, `/students/[id]`, `/groups`, `/groups/[id]` — list, create, edit, archive, group membership management, manual `lessons_balance` editing.

Out of scope (separate future plans): Schedule tab content, Homework tab content, any payment ledger beyond the raw `lessons_balance` counter, Dashboard aggregation.

## Pages & Components

### `/students` (`app/pages/students/index.vue`)

- Table via `@tanstack/vue-table` + shadcn `Table`. Columns: Ім'я (link to detail), Телефон, Групи (badges, from `group_students` join), Баланс (`individual_lessons_balance`, colored red when ≤ 0), Статус (архівний/активний badge).
- Server-side search: text input, 300ms debounce, drives `StudentsQueryParams.search` → Supabase `.ilike` filter using the existing `idx_students_name_trgm` index.
- "Показати архівні" checkbox toggles `include_archived`.
- Pagination via `usePagination` + shadcn `Pagination` (page size 20).
- "Додати учня" button → `StudentForm.vue` modal (create mode).
- Row actions (`DropdownMenu`): Редагувати (opens `StudentForm.vue` in edit mode), Архівувати/Розархівувати (confirm via existing `ConfirmDialog`).

### `/students/[id]` (`app/pages/students/[id].vue`)

- Header: name, archive-status badge, edit button (opens `StudentForm.vue`).
- Contact card: phone, email, parent_contact, notes (read view + edit via same form).
- `StudentBalanceEditor.vue` bound to `individual_lessons_balance` — number input with +/- buttons, saves on change via `useUpdateLessonsBalanceMutation({ student_id })`.
- "Групи" section: badges linking to each group the student belongs to (via `group_students` where `is_active = true`).

### `/groups` (`app/pages/groups/index.vue`)

- Table via `@tanstack/vue-table`. Columns: colored dot + Назва (link), Предмет, К-сть активних учнів, Статус.
- Same search/archive-filter/pagination pattern as Students.
- "Створити групу" → `GroupForm.vue` modal: name, subject, description, color (preset swatch picker, 8 fixed colors including the schema default `#6366F1` — no free-form color input, keeps the calendar palette consistent for the future Schedule plan).
- Row actions: Редагувати, Архівувати/Розархівувати.

### `/groups/[id]` (`app/pages/groups/[id].vue`)

- No tab shell yet (Schedule/Homework tabs are added when their plans land — building empty placeholder tabs now would just be thrown away).
- Header: name, subject, color swatch, edit button.
- `GroupStudentsTab.vue` (name kept per `specs/00-project-structure.md`, but rendered directly, not inside a `Tabs` component): table of current members — name (link to `/students/[id]`), `lessons_balance` (via `StudentBalanceEditor.vue`, scoped to `group_student_id`), "Прибрати" action.
- "Додати учня" → `AddStudentToGroupModal.vue`:
  - `Combobox` searching existing non-member students (server-side, same `.ilike` pattern).
  - "Створити нового учня" button inside the same modal reveals `StudentForm.vue` inline; on submit, the new student is created then immediately added to the group in one flow (two sequential mutations: `useCreateStudentMutation` → `useAddStudentToGroupMutation`).
- "Прибрати з групи": sets `group_students.is_active = false, left_at = now()` — **not** a hard delete, per the schema's existing `left_at`/`is_active` columns, which exist specifically to preserve history once Schedule/Homework reference group membership.

## Composables (new)

Per `specs/04-composables-structure.md`, all under `app/composables/queries/` and `app/composables/mutations/`:

`useStudentsQuery`, `useStudentDetailQuery`, `useCreateStudentMutation`, `useUpdateStudentMutation`, `useArchiveStudentMutation`, `useGroupsQuery`, `useGroupDetailQuery`, `useCreateGroupMutation`, `useUpdateGroupMutation`, `useArchiveGroupMutation`, `useAddStudentToGroupMutation`, `useRemoveStudentFromGroupMutation`, `useUpdateLessonsBalanceMutation` (already typed via `UpdateLessonsBalancePayload` — accepts either `group_student_id` or `student_id`, exactly one).

## States

Every list/detail view: loading (`LoadingState`), empty — two distinct messages ("немає учнів/груп" vs "нічого не знайдено за пошуком/фільтром", since these call for different user actions), error (`ErrorState`), has-data. Mutations report via `vue-sonner` toast (success/error), matching the existing auth-page pattern.

## Decisions confirmed with user (2026-08-05)

1. Group detail page ships with only the students section now; the Schedule/Homework tabs are added by their own future plans rather than stubbed here.
2. Both Students and Groups lists use `@tanstack/vue-table`, not cards — one consistent pattern.
3. Search is server-side against Supabase (uses the trgm index already in the schema), not a client-side filter over a fully-loaded list.
4. The "add student to group" modal supports creating a brand-new student inline, not just picking from existing ones.
