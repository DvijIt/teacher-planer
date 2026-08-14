<script setup lang="ts">
import type { NormalizedEvent } from 'vue-calendar-core'
import { MapPin, Pencil, Trash2 } from '@lucide/vue'
import { computed } from 'vue'
import { formatTimeRange, getFormatter, useCalendarMessages } from 'vue-calendar-core'
import { Button } from '@/components/ui/button'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'

const props = defineProps<{
  event: NormalizedEvent | null
  /** Прямокутник картки на екрані — до нього прив'язується поповер. */
  anchor: { top: number, left: number, width: number, height: number } | null
  locale: string
  timeZone: string
}>()

const emit = defineEmits<{
  edit: [event: NormalizedEvent]
  remove: [id: string]
}>()

const messages = useCalendarMessages()

const open = defineModel<boolean>('open', { required: true })

/**
 * Прив'язка до порожнього елемента, а не до картки.
 *
 * Карток багато, і вішати поповер на кожну означало б тримати сотні
 * прихованих екземплярів. Замість цього один поповер тягнеться за
 * невидимим якорем, який ставимо на місце обраної події.
 */
const anchorStyle = computed(() => {
  const rect = props.anchor
  if (!rect)
    return { display: 'none' }
  return {
    position: 'fixed' as const,
    top: `${rect.top}px`,
    left: `${rect.left}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    pointerEvents: 'none' as const,
  }
})

const dayLabel = computed(() => {
  if (!props.event)
    return ''
  return getFormatter(props.locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: props.timeZone,
  }).format(new Date(props.event.startMs))
})

const timeLabel = computed(() =>
  props.event
    ? formatTimeRange(props.event.startMs, props.event.endMs, props.locale, props.timeZone)
    : '',
)
</script>

<template>
  <Popover v-model:open="open">
    <PopoverAnchor :style="anchorStyle" />
    <PopoverContent
      v-if="event"
      class="w-80"
      align="start"
      :side-offset="8"
    >
      <div class="flex items-start gap-2">
        <span
          class="mt-1.5 size-2.5 shrink-0 rounded-full"
          :style="{ backgroundColor: `var(--event-${event.color ?? 'slate'})` }"
        />
        <div class="min-w-0 flex-1">
          <h3 class="text-sm font-semibold leading-snug">
            {{ event.title }}
          </h3>
          <p class="mt-0.5 text-xs text-muted-foreground first-letter:uppercase">
            {{ dayLabel }} · {{ timeLabel }}
          </p>
        </div>
      </div>

      <p v-if="event.location" class="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
        <MapPin class="size-3.5 shrink-0" />
        {{ event.location }}
      </p>

      <p v-if="event.description" class="mt-2 whitespace-pre-line text-xs text-muted-foreground">
        {{ event.description }}
      </p>

      <div class="mt-4 flex items-center gap-2">
        <Button size="sm" variant="outline" @click="emit('edit', event)">
          <Pencil class="size-3.5" />
          {{ messages.edit }}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          class="ms-auto text-destructive hover:text-destructive"
          @click="emit('remove', event.id)"
        >
          <Trash2 class="size-3.5" />
          {{ messages.remove }}
        </Button>
      </div>
    </PopoverContent>
  </Popover>
</template>
