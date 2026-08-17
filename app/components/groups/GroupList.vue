<script setup lang="ts">
import type { GroupWithMembers } from '~~/types'
import { Archive, Eye } from '@lucide/vue'
import EmptyState from '~/components/shared/EmptyState.vue'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Checkbox } from '~/components/ui/checkbox'
import { Input } from '~/components/ui/input'

interface Props {
  groups: GroupWithMembers[]
  isLoading?: boolean
  error?: Error | null
}

interface Emits {
  (e: 'archive', groupId: string): void
  (e: 'update:search', value: string): void
  (e: 'update:include-archived', value: boolean): void
}

const props = withDefaults(defineProps<Props>(), {
  isLoading: false,
  error: null,
})

const emit = defineEmits<Emits>()

const search = ref('')
const includeArchived = ref(false)

// Client-side filtering of groups
const filteredGroups = computed(() => {
  let filtered = props.groups

  // Filter by search term (case-insensitive)
  if (search.value) {
    const term = search.value.toLowerCase()
    filtered = filtered.filter(group =>
      group.name.toLowerCase().includes(term)
      || (group.subject?.toLowerCase().includes(term) ?? false),
    )
  }

  // Filter by archived status
  if (!includeArchived.value) {
    filtered = filtered.filter(group => !group.is_archived)
  }

  return filtered
})

// Watch search and includeArchived to emit changes to parent
watch(search, (value) => {
  emit('update:search', value)
})

watch(includeArchived, (value) => {
  emit('update:include-archived', value)
})

function handleArchive(groupId: string) {
  emit('archive', groupId)
}
</script>

<template>
  <div class="space-y-4">
    <!-- Search and Filter Controls -->
    <div class="flex items-center gap-4">
      <Input
        v-model="search"
        placeholder="Пошук за назвою або предметом..."
        class="max-w-xs"
      />
      <label class="flex items-center gap-2 text-sm whitespace-nowrap">
        <Checkbox v-model="includeArchived" />
        Показати архівовані
      </label>
    </div>

    <!-- Loading State -->
    <div v-if="isLoading" class="flex items-center justify-center py-12">
      <div class="text-center">
        <div class="h-8 w-8 rounded-full border-2 border-muted border-t-primary animate-spin mx-auto mb-4" />
        <p class="text-sm text-muted-foreground">
          Завантаження групи...
        </p>
      </div>
    </div>

    <!-- Error State -->
    <div v-else-if="error" class="rounded-lg border border-destructive bg-destructive/10 p-4">
      <p class="text-sm text-destructive font-medium">
        Помилка завантаження груп
      </p>
      <p class="text-xs text-destructive/80 mt-1">
        {{ error.message }}
      </p>
    </div>

    <!-- Empty State -->
    <div v-else-if="!filteredGroups.length">
      <EmptyState
        :title="search ? 'Нічого не знайдено' : 'Ще немає груп'"
        :description="search
          ? 'Спробуйте змінити пошуковий запит'
          : 'Створіть першу групу, щоб почати роботу'"
      />
    </div>

    <!-- Groups Table -->
    <div v-else class="rounded-lg border overflow-hidden">
      <table class="w-full">
        <thead>
          <tr class="border-b bg-muted/50">
            <th class="px-4 py-3 text-left text-sm font-semibold">
              Назва
            </th>
            <th class="px-4 py-3 text-left text-sm font-semibold">
              Предмет
            </th>
            <th class="px-4 py-3 text-left text-sm font-semibold">
              Учні
            </th>
            <th class="px-4 py-3 text-right text-sm font-semibold">
              Дії
            </th>
          </tr>
        </thead>
        <tbody class="divide-y">
          <tr
            v-for="group in filteredGroups"
            :key="group.id"
            class="hover:bg-muted/50 transition-colors"
          >
            <!-- Name with Color Circle -->
            <td class="px-4 py-3">
              <div class="flex items-center gap-3">
                <div
                  class="h-3 w-3 rounded-full flex-shrink-0"
                  :style="{ backgroundColor: group.color }"
                  :title="`Колір: ${group.color}`"
                />
                <div class="flex-1 min-w-0">
                  <p class="font-medium text-sm truncate">
                    {{ group.name }}
                  </p>
                  <p v-if="group.description" class="text-xs text-muted-foreground truncate">
                    {{ group.description }}
                  </p>
                </div>
              </div>
            </td>

            <!-- Subject -->
            <td class="px-4 py-3">
              <span v-if="group.subject" class="text-sm">{{ group.subject }}</span>
              <span v-else class="text-sm text-muted-foreground">—</span>
            </td>

            <!-- Member Count -->
            <td class="px-4 py-3">
              <Badge variant="outline" class="text-sm">
                {{ group.member_count ?? 0 }}
              </Badge>
            </td>

            <!-- Actions -->
            <td class="px-4 py-3">
              <div class="flex justify-end gap-1">
                <NuxtLink :to="`/groups/${group.id}`">
                  <Button
                    variant="ghost"
                    size="icon"
                    class="h-8 w-8"
                    title="Переглянути"
                  >
                    <Eye class="h-4 w-4" />
                  </Button>
                </NuxtLink>
                <Button
                  variant="ghost"
                  size="icon"
                  class="h-8 w-8"
                  title="Архівувати"
                  @click.stop="handleArchive(group.id)"
                >
                  <Archive class="h-4 w-4" />
                </Button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
