<script setup lang="ts">
import type { GroupWithMembers } from '~~/types'
import { refDebounced } from '@vueuse/core'
import { toast } from 'vue-sonner'
import GroupForm from '~/components/groups/GroupForm.vue'
import GroupList from '~/components/groups/GroupList.vue'
import { Button } from '~/components/ui/button'
import { useArchiveGroupMutation } from '~/composables/mutations/useArchiveGroupMutation'
import { useGroupsQuery } from '~/composables/queries/useGroupsQuery'
import { useConfirm } from '~/composables/shared/useConfirm'

definePageMeta({ middleware: ['auth', 'subscription'] })
useHead({ title: 'Групи' })

// Search and archive state
const search = ref('')
const debouncedSearch = refDebounced(search, 300)
const includeArchived = ref(false)

// Reset to first page when search/archive filter changes
const params = computed(() => ({
  search: debouncedSearch.value || undefined,
  include_archived: includeArchived.value,
}))

// Query groups with reactive params
const { data, isLoading, isError, refetch } = useGroupsQuery(params)

// Form state
const isFormOpen = ref(false)
const editingGroup = ref<GroupWithMembers | null>(null)

function openCreate() {
  editingGroup.value = null
  isFormOpen.value = true
}

// Archive mutation
const { confirm } = useConfirm()
const { mutate: archiveGroup } = useArchiveGroupMutation()

async function handleArchive(groupId: string) {
  const group = data.value?.find(g => g.id === groupId)
  if (!group)
    return

  const willArchive = !group.is_archived
  const ok = await confirm({
    title: willArchive ? 'Архівувати групу?' : 'Розархівувати групу?',
    description: willArchive
      ? `Група "${group.name}" зникне зі списку активних груп.`
      : `Група "${group.name}" знову з'явиться у списку активних груп.`,
    variant: willArchive ? 'destructive' : 'default',
  })
  if (!ok)
    return

  archiveGroup(
    { id: groupId, is_archived: willArchive },
    {
      onSuccess: () => toast.success(willArchive ? 'Групу архівовано' : 'Групу розархівовано'),
      onError: (error: any) => toast.error(error.message || 'Помилка'),
    },
  )
}

function handleSuccess() {
  isFormOpen.value = false
  refetch()
}
</script>

<template>
  <div class="space-y-4">
    <!-- Header with Create Button -->
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">
        Групи
      </h1>
      <Button @click="openCreate">
        Додати групу
      </Button>
    </div>

    <!-- Error State -->
    <div v-if="isError" class="rounded-lg border border-destructive bg-destructive/10 p-4">
      <p class="text-sm text-destructive font-medium">
        Помилка завантаження груп
      </p>
      <Button
        variant="outline"
        size="sm"
        class="mt-2"
        @click="refetch"
      >
        Спробувати ще раз
      </Button>
    </div>

    <!-- Group List Component -->
    <GroupList
      v-else
      :groups="data ?? []"
      :is-loading="isLoading"
      :error="null"
      @archive="handleArchive"
      @update:search="search = $event"
      @update:include-archived="includeArchived = $event"
    />

    <!-- Group Form Dialog -->
    <GroupForm
      v-model:open="isFormOpen"
      :group="editingGroup"
      @success="handleSuccess"
    />
  </div>
</template>
