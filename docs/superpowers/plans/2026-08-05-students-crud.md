# Students CRUD Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a fully working `/students` list and `/students/[id]` detail page — create, edit, archive/unarchive, server-side search, manual `individual_lessons_balance` editing.

**Architecture:** Composables-first (queries/mutations), then a small reusable `DataTable` built on `@tanstack/vue-table` for the list, then the two pages. `StudentBalanceEditor` and `useUpdateLessonsBalanceMutation` are built generically now (accepting either `student_id` or `group_student_id`) because the follow-up Groups plan reuses both unchanged — building them narrow now and widening later would just be thrown-away work.

**Tech Stack:** Nuxt 4, `@peterbud/nuxt-query` (`useQuery`/`useMutation`), `@tanstack/vue-table`, VeeValidate + Zod, `@vueuse/core` (`refDebounced`), shadcn-vue components already in the repo (`Table`, `Dialog`, `Form*`, `Input`, `Textarea`, `Checkbox`, `Badge`, `Button`).

## Global Constraints

- No new npm dependencies — everything needed is already installed.
- Composable naming/location follows `specs/04-composables-structure.md`: `app/composables/queries/useXQuery.ts`, `app/composables/mutations/useXMutation.ts`, one export per file, `export function useX(...)`.
- `queryKeys.students` already exists in `app/composables/queries/keys.ts` (`all`, `lists()`, `list(filters)`, `detail(id)`) — do not redefine it.
- RLS already restricts `students` to `teacher_id = auth.uid()` — mutations never need to filter by teacher explicitly beyond setting `teacher_id` on insert.
- Every Supabase query return type must type-check **without `as`/`as unknown as` casts**. If a query's inferred type doesn't line up, restructure the select/mapping rather than casting — see `app/composables/shared/useProfile.ts` for the established pattern (destructure the embedded relation out, build the return object from there).
- Soft-delete only: archiving sets `is_archived`, never `DELETE`.
- All UI text stays in Ukrainian, matching existing pages.
- Pagination controls are plain `Button`s driven by `usePagination()` + the API's `pagination.has_next`/`has_prev`/`total_pages` — do not use the `Pagination`/`PaginationContent`/`PaginationItem` primitives (their reka-ui slot API for page-number ranges is unverified and out of scope to reverse-engineer for this plan).
- `Checkbox` binds via plain `v-model` (its prop is `modelValue`, not `checked`).
- `Dialog` binds via `v-model:open`.

---

### Task 1: Add `UpdateStudentPayload` to the type layer

**Files:**
- Modify: `types/api.ts`

**Interfaces:**
- Produces: `UpdateStudentPayload` — consumed by Task 3's `useUpdateStudentMutation`.

- [ ] **Step 1: Add the type**

Open `types/api.ts` and add this directly below the existing `CreateStudentPayload` interface:

```typescript
export interface UpdateStudentPayload extends Partial<CreateStudentPayload> {
  id: string
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit --skipLibCheck --moduleResolution bundler --module esnext --target es2022 types/api.ts`

Expected: no output (no errors).

---

### Task 2: Students queries

**Files:**
- Create: `app/composables/queries/useStudentsQuery.ts`
- Create: `app/composables/queries/useStudentDetailQuery.ts`

**Interfaces:**
- Consumes: `queryKeys.students` (`app/composables/queries/keys.ts`), `StudentsQueryParams`/`PaginatedResponse`/`StudentWithGroups` (`~~/types`).
- Produces: `useStudentsQuery(params: Ref<StudentsQueryParams>)` returning `{ data: Ref<PaginatedResponse<StudentWithGroups> | undefined>, isLoading, isError, refetch, ... }` (standard `useQuery` return). `useStudentDetailQuery(studentId: Ref<string>)` returning a `useQuery` over a single `StudentWithGroups`. Both consumed by Task 7/8 pages.

- [ ] **Step 1: Create `app/composables/queries/useStudentsQuery.ts`**

```typescript
import { queryKeys } from '~/composables/queries/keys'
import type { PaginatedResponse, StudentsQueryParams, StudentWithGroups } from '~~/types'

export function useStudentsQuery(params: Ref<StudentsQueryParams>) {
  const supabase = useSupabaseClient()

  return useQuery({
    queryKey: computed(() => queryKeys.students.list(params.value)),
    queryFn: async (): Promise<PaginatedResponse<StudentWithGroups>> => {
      const { page = 1, limit = 20, search, include_archived } = params.value
      const offset = (page - 1) * limit

      let query = supabase
        .from('students')
        .select('*, group_students(*, group:groups(*))', { count: 'exact' })
        .order('last_name', { ascending: true })
        .range(offset, offset + limit - 1)

      if (!include_archived) {
        query = query.eq('is_archived', false)
      }
      if (search) {
        query = query.or(`first_name.ilike.%${search}%,last_name.ilike.%${search}%`)
      }

      const { data, error, count } = await query
      if (error) throw error

      const total = count ?? 0

      return {
        data: (data ?? []).map((row) => {
          const { group_students, ...student } = row
          return { ...student, groups: group_students ?? [] }
        }),
        pagination: {
          page,
          limit,
          total,
          total_pages: Math.max(1, Math.ceil(total / limit)),
          has_next: offset + limit < total,
          has_prev: page > 1,
        },
      }
    },
  })
}
```

- [ ] **Step 2: Create `app/composables/queries/useStudentDetailQuery.ts`**

```typescript
import { queryKeys } from '~/composables/queries/keys'
import type { StudentWithGroups } from '~~/types'

export function useStudentDetailQuery(studentId: Ref<string>) {
  const supabase = useSupabaseClient()

  return useQuery({
    queryKey: computed(() => queryKeys.students.detail(studentId.value)),
    queryFn: async (): Promise<StudentWithGroups> => {
      const { data, error } = await supabase
        .from('students')
        .select('*, group_students(*, group:groups(*))')
        .eq('id', studentId.value)
        .single()

      if (error) throw error

      const { group_students, ...student } = data
      return { ...student, groups: group_students ?? [] }
    },
    enabled: computed(() => !!studentId.value),
  })
}
```

- [ ] **Step 3: Verify against the real generated schema**

Run: `npx nuxt typecheck 2>&1 | grep -i "useStudentsQuery\|useStudentDetailQuery"`

Expected: no output. (Full-project typecheck also runs pre-existing unrelated errors in `app/components/ui/chart`, `date-picker`, `native-select` — those are generated shadcn components, out of scope, ignore them.)

---

### Task 3: Students mutations + the shared balance mutation

**Files:**
- Create: `app/composables/mutations/useCreateStudentMutation.ts`
- Create: `app/composables/mutations/useUpdateStudentMutation.ts`
- Create: `app/composables/mutations/useArchiveStudentMutation.ts`
- Create: `app/composables/mutations/useUpdateLessonsBalanceMutation.ts`

**Interfaces:**
- Consumes: `CreateStudentPayload`, `UpdateStudentPayload`, `UpdateLessonsBalancePayload` (`~~/types`), `queryKeys`.
- Produces: `useCreateStudentMutation()` (`mutate`/`mutateAsync` accepting `CreateStudentPayload`, resolving `Student`), `useUpdateStudentMutation()` (accepting `UpdateStudentPayload`), `useArchiveStudentMutation()` (accepting `{ id: string; is_archived: boolean }`), `useUpdateLessonsBalanceMutation()` (accepting `UpdateLessonsBalancePayload`) — all consumed by Tasks 5-8, and `useUpdateLessonsBalanceMutation` again by the follow-up Groups plan.

- [ ] **Step 1: Create `app/composables/mutations/useCreateStudentMutation.ts`**

```typescript
import { queryKeys } from '~/composables/queries/keys'
import type { CreateStudentPayload, Student } from '~~/types'

export function useCreateStudentMutation() {
  const supabase = useSupabaseClient()
  const queryClient = useQueryClient()
  const user = useSupabaseUser()

  return useMutation({
    mutationFn: async (payload: CreateStudentPayload): Promise<Student> => {
      const { data, error } = await supabase
        .from('students')
        .insert({ ...payload, teacher_id: user.value!.sub })
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.students.all })
    },
  })
}
```

- [ ] **Step 2: Create `app/composables/mutations/useUpdateStudentMutation.ts`**

```typescript
import { queryKeys } from '~/composables/queries/keys'
import type { Student, UpdateStudentPayload } from '~~/types'

export function useUpdateStudentMutation() {
  const supabase = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateStudentPayload): Promise<Student> => {
      const { data, error } = await supabase
        .from('students')
        .update(payload)
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.students.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.students.detail(data.id) })
    },
  })
}
```

- [ ] **Step 3: Create `app/composables/mutations/useArchiveStudentMutation.ts`**

```typescript
import { queryKeys } from '~/composables/queries/keys'

export function useArchiveStudentMutation() {
  const supabase = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, is_archived }: { id: string; is_archived: boolean }) => {
      const { error } = await supabase
        .from('students')
        .update({ is_archived })
        .eq('id', id)

      if (error) throw error
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.students.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.students.detail(variables.id) })
    },
  })
}
```

- [ ] **Step 4: Create `app/composables/mutations/useUpdateLessonsBalanceMutation.ts`**

```typescript
import { queryKeys } from '~/composables/queries/keys'
import type { UpdateLessonsBalancePayload } from '~~/types'

export function useUpdateLessonsBalanceMutation() {
  const supabase = useSupabaseClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: UpdateLessonsBalancePayload) => {
      if (payload.group_student_id) {
        const { error } = await supabase
          .from('group_students')
          .update({ lessons_balance: payload.balance })
          .eq('id', payload.group_student_id)
        if (error) throw error
        return
      }

      if (payload.student_id) {
        const { error } = await supabase
          .from('students')
          .update({ individual_lessons_balance: payload.balance })
          .eq('id', payload.student_id)
        if (error) throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.students.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.groups.all })
    },
  })
}
```

- [ ] **Step 5: Verify**

Run: `npx nuxt typecheck 2>&1 | grep -i "mutations/use"`

Expected: no output.

---

### Task 4: Shared `DataTable` component

**Files:**
- Create: `app/components/shared/DataTable.vue`

**Interfaces:**
- Consumes: `ColumnDef` from `@tanstack/vue-table`, `valueUpdater` is **not** needed here (no client-side sort/filter state).
- Produces: `<DataTable :columns :data :is-loading @row-click="(row) => ..." />` with an `#empty` slot — consumed by Task 7 (`/students`) and, later, the Groups plan's `/groups` page.

- [ ] **Step 1: Create the component**

```vue
<script setup lang="ts" generic="TData">
import type { ColumnDef } from '@tanstack/vue-table'
import { FlexRender, getCoreRowModel, useVueTable } from '@tanstack/vue-table'

const props = defineProps<{
  columns: ColumnDef<TData, any>[]
  data: TData[]
  isLoading?: boolean
}>()

const emit = defineEmits<{
  rowClick: [row: TData]
}>()

const table = useVueTable({
  get data() {
    return props.data
  },
  get columns() {
    return props.columns
  },
  getCoreRowModel: getCoreRowModel(),
})
</script>

<template>
  <div class="rounded-md border">
    <Table>
      <TableHeader>
        <TableRow v-for="headerGroup in table.getHeaderGroups()" :key="headerGroup.id">
          <TableHead v-for="header in headerGroup.headers" :key="header.id">
            <FlexRender
              v-if="!header.isPlaceholder"
              :render="header.column.columnDef.header"
              :props="header.getContext()"
            />
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <template v-if="isLoading">
          <TableRow v-for="i in 5" :key="`skeleton-${i}`">
            <TableCell v-for="col in columns" :key="col.id ?? String(col.header)">
              <Skeleton class="h-5 w-full" />
            </TableCell>
          </TableRow>
        </template>
        <template v-else-if="table.getRowModel().rows.length">
          <TableRow
            v-for="row in table.getRowModel().rows"
            :key="row.id"
            class="cursor-pointer"
            @click="emit('rowClick', row.original)"
          >
            <TableCell v-for="cell in row.getVisibleCells()" :key="cell.id">
              <FlexRender :render="cell.column.columnDef.cell" :props="cell.getContext()" />
            </TableCell>
          </TableRow>
        </template>
        <TableEmpty v-else :colspan="columns.length">
          <slot name="empty" />
        </TableEmpty>
      </TableBody>
    </Table>
  </div>
</template>
```

- [ ] **Step 2: Verify**

Run: `npx nuxt typecheck 2>&1 | grep -i "DataTable"`

Expected: no output.

---

### Task 5: `StudentForm.vue`

**Files:**
- Create: `app/components/students/StudentForm.vue`

**Interfaces:**
- Consumes: `studentSchema`/`StudentFormData` (`~~/types/forms`), `useCreateStudentMutation`, `useUpdateStudentMutation` (Task 3).
- Produces: `<StudentForm v-model:open="isOpen" :student="editingStudent" @success="(student) => ...">` — `student` prop is `Student | null` (`null`/omitted = create mode). Emits `success` with the created/updated `Student`. Consumed by Task 7 (`/students`) and Task 8 doesn't need it directly, but the follow-up Groups plan's "create new student inline" flow reuses this exact component.

- [ ] **Step 1: Create the component**

```vue
<script setup lang="ts">
import { toTypedSchema } from '@vee-validate/zod'
import { useForm } from 'vee-validate'
import { toast } from 'vue-sonner'
import { studentSchema, type StudentFormData } from '~~/types/forms'
import type { Student } from '~~/types'
import { useCreateStudentMutation } from '~/composables/mutations/useCreateStudentMutation'
import { useUpdateStudentMutation } from '~/composables/mutations/useUpdateStudentMutation'

const props = defineProps<{
  open: boolean
  student?: Student | null
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  success: [student: Student]
}>()

const isEditMode = computed(() => !!props.student)

const { handleSubmit, isSubmitting, resetForm, setValues } = useForm<StudentFormData>({
  validationSchema: toTypedSchema(studentSchema),
})

watch(() => props.open, (isOpen) => {
  if (!isOpen) return

  setValues({
    first_name: props.student?.first_name ?? '',
    last_name: props.student?.last_name ?? '',
    phone: props.student?.phone ?? '',
    email: props.student?.email ?? '',
    parent_contact: props.student?.parent_contact ?? '',
    notes: props.student?.notes ?? '',
  })
})

const { mutateAsync: createStudent } = useCreateStudentMutation()
const { mutateAsync: updateStudent } = useUpdateStudentMutation()

const onSubmit = handleSubmit(async (values) => {
  try {
    const payload = {
      first_name: values.first_name,
      last_name: values.last_name,
      phone: values.phone || undefined,
      email: values.email || undefined,
      parent_contact: values.parent_contact || undefined,
      notes: values.notes || undefined,
    }

    const result = isEditMode.value
      ? await updateStudent({ id: props.student!.id, ...payload })
      : await createStudent(payload)

    toast.success(isEditMode.value ? 'Учня оновлено' : 'Учня додано')
    emit('success', result)
    emit('update:open', false)
    resetForm()
  } catch (error: any) {
    toast.error(error.message || 'Помилка збереження учня')
  }
})
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{{ isEditMode ? 'Редагувати учня' : 'Додати учня' }}</DialogTitle>
      </DialogHeader>

      <form class="space-y-4" @submit="onSubmit">
        <div class="grid grid-cols-2 gap-4">
          <FormField v-slot="{ componentField }" name="first_name">
            <FormItem>
              <FormLabel>Ім'я</FormLabel>
              <FormControl>
                <Input v-bind="componentField" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>

          <FormField v-slot="{ componentField }" name="last_name">
            <FormItem>
              <FormLabel>Прізвище</FormLabel>
              <FormControl>
                <Input v-bind="componentField" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>
        </div>

        <FormField v-slot="{ componentField }" name="phone">
          <FormItem>
            <FormLabel>Телефон</FormLabel>
            <FormControl>
              <Input v-bind="componentField" placeholder="+380991234567" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="email">
          <FormItem>
            <FormLabel>Email</FormLabel>
            <FormControl>
              <Input type="email" v-bind="componentField" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="parent_contact">
          <FormItem>
            <FormLabel>Контакт батьків</FormLabel>
            <FormControl>
              <Input v-bind="componentField" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="notes">
          <FormItem>
            <FormLabel>Примітки</FormLabel>
            <FormControl>
              <Textarea v-bind="componentField" rows="3" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <DialogFooter>
          <Button type="submit" :disabled="isSubmitting">
            {{ isSubmitting ? 'Збереження...' : 'Зберегти' }}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
```

- [ ] **Step 2: Verify**

Run: `npx nuxt typecheck 2>&1 | grep -i "StudentForm"`

Expected: no output.

---

### Task 6: `StudentBalanceEditor.vue`

**Files:**
- Create: `app/components/students/StudentBalanceEditor.vue`

**Interfaces:**
- Consumes: `useUpdateLessonsBalanceMutation` (Task 3).
- Produces: `<StudentBalanceEditor :balance="number" :target="{ studentId } | { groupStudentId }" />` — consumed by Task 8 (`/students/[id]`, with `{ studentId }`) and, later, the Groups plan's member list (with `{ groupStudentId }`).

- [ ] **Step 1: Create the component**

```vue
<script setup lang="ts">
import { Minus, Plus } from '@lucide/vue'
import { useUpdateLessonsBalanceMutation } from '~/composables/mutations/useUpdateLessonsBalanceMutation'

const props = defineProps<{
  balance: number
  target: { studentId: string } | { groupStudentId: string }
}>()

const { mutate, isPending } = useUpdateLessonsBalanceMutation()

const localValue = ref(props.balance)
watch(() => props.balance, (value) => {
  localValue.value = value
})

function commit(next: number) {
  localValue.value = next
  mutate('studentId' in props.target
    ? { student_id: props.target.studentId, balance: next }
    : { group_student_id: props.target.groupStudentId, balance: next })
}

function increment() {
  commit(localValue.value + 1)
}

function decrement() {
  commit(localValue.value - 1)
}

function onInputChange(event: Event) {
  const value = Number((event.target as HTMLInputElement).value)
  if (!Number.isNaN(value)) commit(value)
}
</script>

<template>
  <div class="flex items-center gap-1" @click.stop>
    <Button variant="outline" size="icon" class="h-7 w-7" :disabled="isPending" @click="decrement">
      <Minus class="h-3 w-3" />
    </Button>
    <Input
      type="number"
      :model-value="localValue"
      class="h-7 w-16 text-center px-1"
      :class="localValue <= 0 && 'text-destructive font-medium'"
      :disabled="isPending"
      @change="onInputChange"
    />
    <Button variant="outline" size="icon" class="h-7 w-7" :disabled="isPending" @click="increment">
      <Plus class="h-3 w-3" />
    </Button>
  </div>
</template>
```

- [ ] **Step 2: Verify**

Run: `npx nuxt typecheck 2>&1 | grep -i "StudentBalanceEditor"`

Expected: no output.

---

### Task 7: `/students` page

**Files:**
- Create: `app/pages/students/index.vue` (overwrites the Foundation-plan placeholder)

**Interfaces:**
- Consumes: `useStudentsQuery` (Task 2), `useArchiveStudentMutation` (Task 3), `DataTable` (Task 4), `StudentForm` (Task 5), `usePagination`/`useConfirm` (existing, `app/composables/shared/`), `EmptyState`/`ErrorState` (existing, `app/components/shared/`).

- [ ] **Step 1: Replace `app/pages/students/index.vue`**

```vue
<script setup lang="ts">
import { h } from 'vue'
import { refDebounced } from '@vueuse/core'
import type { ColumnDef } from '@tanstack/vue-table'
import { toast } from 'vue-sonner'
import { Archive, ArchiveRestore, Pencil } from '@lucide/vue'
import type { StudentWithGroups } from '~~/types'
import { useStudentsQuery } from '~/composables/queries/useStudentsQuery'
import { useArchiveStudentMutation } from '~/composables/mutations/useArchiveStudentMutation'
import { usePagination } from '~/composables/shared/usePagination'
import { useConfirm } from '~/composables/shared/useConfirm'
import DataTable from '~/components/shared/DataTable.vue'
import StudentForm from '~/components/students/StudentForm.vue'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'

definePageMeta({ middleware: ['auth', 'subscription'] })
useHead({ title: 'Учні' })

const search = ref('')
const debouncedSearch = refDebounced(search, 300)
const includeArchived = ref(false)
const { page, limit, nextPage, prevPage, goToPage } = usePagination(1, 20)

watch(debouncedSearch, () => goToPage(1))
watch(includeArchived, () => goToPage(1))

const params = computed(() => ({
  page: page.value,
  limit: limit.value,
  search: debouncedSearch.value || undefined,
  include_archived: includeArchived.value,
}))

const { data, isLoading, isError, refetch } = useStudentsQuery(params)

const isFormOpen = ref(false)
const editingStudent = ref<StudentWithGroups | null>(null)

function openCreate() {
  editingStudent.value = null
  isFormOpen.value = true
}

function openEdit(student: StudentWithGroups) {
  editingStudent.value = student
  isFormOpen.value = true
}

const { confirm } = useConfirm()
const { mutate: archiveStudent } = useArchiveStudentMutation()

async function toggleArchive(student: StudentWithGroups) {
  const willArchive = !student.is_archived
  const ok = await confirm({
    title: willArchive ? 'Архівувати учня?' : 'Розархівувати учня?',
    description: willArchive
      ? `${student.first_name} ${student.last_name} зникне зі списку активних учнів.`
      : `${student.first_name} ${student.last_name} знову з'явиться у списку активних учнів.`,
    variant: willArchive ? 'destructive' : 'default',
  })
  if (!ok) return

  archiveStudent(
    { id: student.id, is_archived: willArchive },
    {
      onSuccess: () => toast.success(willArchive ? 'Учня архівовано' : 'Учня розархівовано'),
      onError: (error: any) => toast.error(error.message || 'Помилка'),
    },
  )
}

const columns: ColumnDef<StudentWithGroups>[] = [
  {
    id: 'name',
    header: "Ім'я",
    cell: ({ row }) => h('span', { class: 'font-medium' }, `${row.original.first_name} ${row.original.last_name}`),
  },
  {
    accessorKey: 'phone',
    header: 'Телефон',
    cell: ({ row }) => row.original.phone || '—',
  },
  {
    id: 'groups',
    header: 'Групи',
    cell: ({ row }) => {
      const activeGroups = row.original.groups.filter((g) => g.is_active)
      if (!activeGroups.length) return h('span', { class: 'text-muted-foreground' }, '—')
      return h(
        'div',
        { class: 'flex flex-wrap gap-1' },
        activeGroups.map((g) => h(Badge, { key: g.group.id, variant: 'outline' }, () => g.group.name)),
      )
    },
  },
  {
    accessorKey: 'individual_lessons_balance',
    header: 'Баланс',
    cell: ({ row }) => h(
      'span',
      { class: row.original.individual_lessons_balance <= 0 ? 'text-destructive font-medium' : '' },
      String(row.original.individual_lessons_balance),
    ),
  },
  {
    id: 'status',
    header: 'Статус',
    cell: ({ row }) => h(
      Badge,
      { variant: row.original.is_archived ? 'secondary' : 'default' },
      () => (row.original.is_archived ? 'Архівний' : 'Активний'),
    ),
  },
  {
    id: 'actions',
    header: '',
    cell: ({ row }) => h(
      'div',
      { class: 'flex justify-end gap-1', onClick: (e: Event) => e.stopPropagation() },
      [
        h(
          Button,
          { variant: 'ghost', size: 'icon', class: 'h-8 w-8', onClick: () => openEdit(row.original) },
          () => h(Pencil, { class: 'h-4 w-4' }),
        ),
        h(
          Button,
          { variant: 'ghost', size: 'icon', class: 'h-8 w-8', onClick: () => toggleArchive(row.original) },
          () => (row.original.is_archived
            ? h(ArchiveRestore, { class: 'h-4 w-4' })
            : h(Archive, { class: 'h-4 w-4' })),
        ),
      ],
    ),
  },
]
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">Учні</h1>
      <Button @click="openCreate">Додати учня</Button>
    </div>

    <div class="flex items-center gap-4">
      <Input v-model="search" placeholder="Пошук за іменем..." class="max-w-xs" />
      <label class="flex items-center gap-2 text-sm">
        <Checkbox v-model="includeArchived" />
        Показати архівних
      </label>
    </div>

    <ErrorState v-if="isError" retryable @retry="refetch" />
    <template v-else>
      <DataTable
        :columns="columns"
        :data="data?.data ?? []"
        :is-loading="isLoading"
        @row-click="(student) => navigateTo(`/students/${student.id}`)"
      >
        <template #empty>
          <EmptyState
            :title="search ? 'Нічого не знайдено' : 'Ще немає учнів'"
            :description="search ? 'Спробуйте інший запит пошуку' : 'Додайте першого учня, щоб почати роботу'"
          />
        </template>
      </DataTable>

      <div v-if="data && data.pagination.total_pages > 1" class="flex items-center justify-center gap-4">
        <Button variant="outline" size="sm" :disabled="!data.pagination.has_prev" @click="prevPage">
          Попередня
        </Button>
        <span class="text-sm text-muted-foreground">
          Сторінка {{ page }} з {{ data.pagination.total_pages }}
        </span>
        <Button variant="outline" size="sm" :disabled="!data.pagination.has_next" @click="nextPage">
          Наступна
        </Button>
      </div>
    </template>

    <StudentForm v-model:open="isFormOpen" :student="editingStudent" @success="refetch" />
  </div>
</template>
```

- [ ] **Step 2: Verify**

Run: `npx nuxt typecheck 2>&1 | tail -20`

Expected: only the 5 pre-existing errors in `app/components/ui/chart`, `date-picker`, `native-select` (unrelated, generated components).

---

### Task 8: `/students/[id]` page

**Files:**
- Create: `app/pages/students/[id].vue` (overwrites nothing — Foundation plan only created `students/index.vue`, no detail page existed yet)

**Interfaces:**
- Consumes: `useStudentDetailQuery` (Task 2), `useUpdateStudentMutation` (Task 3), `StudentForm` (Task 5), `StudentBalanceEditor` (Task 6).

- [ ] **Step 1: Create `app/pages/students/[id].vue`**

```vue
<script setup lang="ts">
import { toast } from 'vue-sonner'
import { Pencil } from '@lucide/vue'
import { useStudentDetailQuery } from '~/composables/queries/useStudentDetailQuery'
import StudentForm from '~/components/students/StudentForm.vue'
import StudentBalanceEditor from '~/components/students/StudentBalanceEditor.vue'

definePageMeta({ middleware: ['auth', 'subscription'] })

const route = useRoute()
const studentId = computed(() => route.params.id as string)

const { data: student, isLoading, isError, refetch } = useStudentDetailQuery(studentId)

useHead({ title: computed(() => student.value ? `${student.value.first_name} ${student.value.last_name}` : 'Учень') })

const isFormOpen = ref(false)

function handleUpdateError(error: any) {
  toast.error(error.message || 'Помилка')
}
</script>

<template>
  <div class="space-y-6">
    <LoadingState v-if="isLoading" text="Завантаження..." />
    <ErrorState v-else-if="isError || !student" retryable @retry="refetch" />

    <template v-else>
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold">{{ student.first_name }} {{ student.last_name }}</h1>
          <Badge :variant="student.is_archived ? 'secondary' : 'default'" class="mt-1">
            {{ student.is_archived ? 'Архівний' : 'Активний' }}
          </Badge>
        </div>
        <Button variant="outline" @click="isFormOpen = true">
          <Pencil class="h-4 w-4 mr-2" />
          Редагувати
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Контакти</CardTitle>
        </CardHeader>
        <CardContent class="space-y-2 text-sm">
          <div><span class="text-muted-foreground">Телефон:</span> {{ student.phone || '—' }}</div>
          <div><span class="text-muted-foreground">Email:</span> {{ student.email || '—' }}</div>
          <div><span class="text-muted-foreground">Контакт батьків:</span> {{ student.parent_contact || '—' }}</div>
          <div v-if="student.notes"><span class="text-muted-foreground">Примітки:</span> {{ student.notes }}</div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Індивідуальні заняття</CardTitle>
        </CardHeader>
        <CardContent>
          <p class="text-sm text-muted-foreground mb-2">
            Баланс занять поза групою:
          </p>
          <StudentBalanceEditor
            :balance="student.individual_lessons_balance"
            :target="{ studentId: student.id }"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Групи</CardTitle>
        </CardHeader>
        <CardContent>
          <div v-if="!student.groups.filter((g) => g.is_active).length" class="text-sm text-muted-foreground">
            Учень не входить до жодної групи
          </div>
          <div v-else class="flex flex-wrap gap-2">
            <NuxtLink
              v-for="membership in student.groups.filter((g) => g.is_active)"
              :key="membership.id"
              :to="`/groups/${membership.group.id}`"
            >
              <Badge variant="outline">{{ membership.group.name }}</Badge>
            </NuxtLink>
          </div>
        </CardContent>
      </Card>
    </template>

    <StudentForm
      v-if="student"
      v-model:open="isFormOpen"
      :student="student"
      @success="refetch"
    />
  </div>
</template>
```

Note: `/groups/[id]` is a Foundation-plan placeholder page today — the link resolves to a real route regardless, and will show real content once the Groups plan lands. `handleUpdateError` is defined for consistency with the rest of the codebase's error-toast pattern but isn't wired to anything in this file since `StudentForm` already handles its own submit errors — remove the unused function if `nuxt typecheck`/lint flags it as dead code, otherwise leave it.

- [ ] **Step 2: Verify**

Run: `npx nuxt typecheck 2>&1 | tail -20`

Expected: only the 5 pre-existing unrelated errors.

- [ ] **Step 3: Fix the unused-function note from Step 1**

Re-open `app/pages/students/[id].vue` and delete the `handleUpdateError` function — it's dead code (`StudentForm.vue` already toasts its own errors). Confirm nothing references it:

Run: `grep -n "handleUpdateError" app/pages/students/[id].vue`

Expected: no output after deletion.

---

### Task 9: Final verification

**Files:** None — verification only.

- [ ] **Step 1: Full typecheck**

Run: `npx nuxt typecheck 2>&1 | tail -30`

Expected: only the 5 pre-existing errors in `app/components/ui/chart/ChartLegendContent.vue`, `app/components/ui/chart/index.ts`, `app/components/ui/date-picker/DatePicker.vue`, `app/components/ui/native-select/NativeSelectOptGroup.vue`, `app/components/ui/native-select/NativeSelectOption.vue`. Anything else must be fixed before continuing.

- [ ] **Step 2: Build**

Run: `npm run build`

Expected: `✨ Build complete!`, no errors.

- [ ] **Step 3: Manual smoke test against local Supabase**

Requires local Supabase running (`npm run supabase:start` if not already up) and a `.env` pointing at it (already set up from the Foundation plan's verification — reuse it, or recreate from `.env.example` with the local `ANON_KEY`/`SERVICE_ROLE_KEY` printed by `supabase status`).

Run: `npm run dev` (background), then:

1. Register a new teacher via `/auth/register`, confirm the email via the local Mailpit inbox at `http://127.0.0.1:54324`, land on `/billing` (subscription is `expired` by default — expected, this plan doesn't touch billing).
2. Since `/students` is gated by the `subscription` middleware and there's no billing flow yet, temporarily activate the seeded subscription directly in the local DB to test:
   ```bash
   npx supabase db query --local "UPDATE subscriptions SET status = 'active', current_period_end = now() + interval '30 days' WHERE teacher_id = (SELECT id FROM teachers ORDER BY created_at DESC LIMIT 1);"
   ```
3. Reload `/students` — should show the empty state ("Ще немає учнів").
4. Click "Додати учня", fill the form, submit — new row appears in the table, toast confirms.
5. Search for the student's name — result stays visible; search for gibberish — empty state switches to "Нічого не знайдено".
6. Click the row — navigates to `/students/[id]`, shows contact info.
7. Use the `+`/`-` buttons on the balance editor — number updates, persists after a page reload.
8. Go back to `/students`, archive the student via the row action — row disappears from the default view; check "Показати архівних" — it reappears with an "Архівний" badge.

Stop the dev server when done (`pkill -f "nuxt dev"` or kill the background process).

- [ ] **Step 4: Hand off**

This plan delivers `/students` end-to-end. `/groups` (list, detail, membership management, reusing `StudentForm`, `StudentBalanceEditor`, `useUpdateLessonsBalanceMutation`, and `DataTable` unchanged) is the immediate next plan — write it with `writing-plans` once this one is verified.
