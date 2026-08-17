<script setup lang="ts">
import { ClipboardList } from '@lucide/vue'
import { format } from 'date-fns'
import { uk } from 'date-fns/locale'
import { useHomeworkQuery } from '~/composables/queries/useHomeworkQuery'

const props = defineProps<{
  groupId: string
}>()

const params = computed(() => ({
  group_id: props.groupId,
  limit: 10,
}))

const { data: homeworkList, isLoading, isError, refetch } = useHomeworkQuery(params)

function formatDueDate(dueDate: string | null) {
  if (!dueDate)
    return 'Без терміну'
  return format(new Date(dueDate), 'd MMMM yyyy', { locale: uk })
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <p class="text-sm text-muted-foreground">
        Домашні завдання групи
      </p>
      <NuxtLink :to="`/homework?group_id=${groupId}`">
        <Button variant="outline" size="sm">
          Переглянути всі ДЗ
        </Button>
      </NuxtLink>
    </div>

    <LoadingState v-if="isLoading" text="Завантаження домашніх завдань..." size="sm" />
    <ErrorState v-else-if="isError" retryable @retry="refetch" />

    <EmptyState
      v-else-if="!homeworkList?.length"
      :icon="ClipboardList"
      title="Немає домашніх завдань"
      description="Для цієї групи ще не додано жодного домашнього завдання"
    />

    <div v-else class="rounded-lg border divide-y">
      <NuxtLink
        v-for="homework in homeworkList"
        :key="homework.id"
        :to="`/homework/${homework.id}`"
        class="flex items-center justify-between px-4 py-3 hover:bg-muted/50 transition-colors"
      >
        <span class="font-medium text-sm">{{ homework.title }}</span>
        <span class="text-sm text-muted-foreground">{{ formatDueDate(homework.due_date) }}</span>
      </NuxtLink>
    </div>
  </div>
</template>
