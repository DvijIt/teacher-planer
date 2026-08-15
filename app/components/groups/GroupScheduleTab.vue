<script setup lang="ts">
import { CalendarDays, MapPin, Video } from '@lucide/vue'
import { format } from 'date-fns'
import { uk } from 'date-fns/locale'
import { useScheduleQuery } from '~/composables/queries/useScheduleQuery'

const props = defineProps<{
  groupId: string
}>()

const params = computed(() => ({
  group_id: props.groupId,
  from: new Date().toISOString(),
  limit: 5,
  include_cancelled: false,
}))

const { data: lessons, isLoading, isError, refetch } = useScheduleQuery(params)

function formatLessonTime(startTime: string, endTime: string) {
  const start = new Date(startTime)
  const end = new Date(endTime)
  return `${format(start, 'd MMMM, HH:mm', { locale: uk })}–${format(end, 'HH:mm', { locale: uk })}`
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <p class="text-sm text-muted-foreground">
        Найближчі заняття групи
      </p>
      <NuxtLink :to="`/schedule?group_id=${groupId}`">
        <Button variant="outline" size="sm">
          Переглянути весь розклад
        </Button>
      </NuxtLink>
    </div>

    <LoadingState v-if="isLoading" text="Завантаження розкладу..." size="sm" />
    <ErrorState v-else-if="isError" retryable @retry="refetch" />

    <EmptyState
      v-else-if="!lessons?.length"
      :icon="CalendarDays"
      title="Немає запланованих занять"
      description="Для цієї групи ще не заплановано жодного заняття"
    />

    <div v-else class="space-y-2">
      <Card v-for="lesson in lessons" :key="lesson.id">
        <CardContent class="flex items-center justify-between py-4">
          <div>
            <p class="font-medium text-sm">
              {{ lesson.title || 'Заняття' }}
            </p>
            <p class="text-sm text-muted-foreground">
              {{ formatLessonTime(lesson.start_time, lesson.end_time) }}
            </p>
          </div>
          <div class="flex items-center gap-2 text-sm text-muted-foreground">
            <template v-if="lesson.is_online">
              <Video class="h-4 w-4" />
              <span>Онлайн</span>
            </template>
            <template v-else>
              <MapPin class="h-4 w-4" />
              <span>{{ lesson.location || 'Не вказано' }}</span>
            </template>
          </div>
        </CardContent>
      </Card>
    </div>
  </div>
</template>
