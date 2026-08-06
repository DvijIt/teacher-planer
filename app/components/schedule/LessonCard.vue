<script setup lang="ts">
import { format } from 'date-fns';
import type { Lesson } from '~~/types';

interface Props {
  lesson: Lesson
  groupColor?: string
}

defineProps<Props>()

defineEmits<{
  click: []
}>()

const formatTime = (dateStr: string) => {
  return format(new Date(dateStr), 'HH:mm')
}
</script>

<template>
  <div class="rounded-md p-2 text-xs cursor-pointer hover:shadow-md transition-shadow"
    :style="{ backgroundColor: groupColor || '#6366F1', opacity: lesson.is_cancelled ? 0.5 : 1 }"
    :class="lesson.is_cancelled && 'line-through'" @click="$emit('click')">
    <div class="font-medium text-white truncate">
      {{ lesson.title || 'Без назви' }}
    </div>
    <div class="text-white text-xs opacity-90 truncate">
      {{ formatTime(lesson.start_time) }} - {{ formatTime(lesson.end_time) }}
    </div>
  </div>
</template>