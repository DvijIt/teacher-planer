<script setup lang="ts">
import type { ColumnDef } from '@tanstack/vue-table'
import type { StudentWithGroups } from '~~/types'
import { Archive, ArchiveRestore, Pencil } from '@lucide/vue'
import { refDebounced } from '@vueuse/core'
import { h } from 'vue'
import { toast } from 'vue-sonner'
import DataTable from '~/components/shared/DataTable.vue'
import StudentForm from '~/components/students/StudentForm.vue'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { useArchiveStudentMutation } from '~/composables/mutations/useArchiveStudentMutation'
import { useStudentsQuery } from '~/composables/queries/useStudentsQuery'
import { useConfirm } from '~/composables/shared/useConfirm'
import { usePagination } from '~/composables/shared/usePagination'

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
  if (!ok)
    return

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
    header: 'Ім\'я',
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
      const activeGroups = row.original.groups.filter(g => g.is_active)
      if (!activeGroups.length)
        return h('span', { class: 'text-muted-foreground' }, '—')
      return h(
        'div',
        { class: 'flex flex-wrap gap-1' },
        activeGroups.map(g => h(Badge, { key: g.group.id, variant: 'outline' }, () => g.group.name)),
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
      <h1 class="text-2xl font-bold">
        Учні
      </h1>
      <Button @click="openCreate">
        Додати учня
      </Button>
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
        <Button
          variant="outline"
          size="sm"
          :disabled="!data.pagination.has_prev"
          @click="prevPage"
        >
          Попередня
        </Button>
        <span class="text-sm text-muted-foreground">
          Сторінка {{ page }} з {{ data.pagination.total_pages }}
        </span>
        <Button
          variant="outline"
          size="sm"
          :disabled="!data.pagination.has_next"
          @click="nextPage"
        >
          Наступна
        </Button>
      </div>
    </template>

    <StudentForm v-model:open="isFormOpen" :student="editingStudent" />
  </div>
</template>
