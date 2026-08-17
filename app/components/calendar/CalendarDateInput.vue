<script setup lang="ts">
import type { DateValue } from 'reka-ui'
import { parseDate } from '@internationalized/date'
import { CalendarDays } from '@lucide/vue'
import { computed, shallowRef } from 'vue'
import { getFormatter, useCalendarMessages } from 'vue-calendar-core'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

const props = defineProps<{
  /** Дата у форматі `YYYY-MM-DD` — те саме, що дає `<input type="date">`. */
  modelValue?: string
  locale: string
  label: string
  class?: string
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const messages = useCalendarMessages()
const isOpen = shallowRef(false)

const value = computed<DateValue | undefined>(() =>
  props.modelValue ? parseDate(props.modelValue) : undefined,
)

/**
 * Підпис форматується в UTC над `CalendarDate`, у якого часу немає взагалі.
 *
 * Без явної зони рушій підставив би свою, і дата на кнопці могла б розійтися
 * з обраною на добу — саме та помилка, від якої ми ховаємося в решті коду.
 */
const displayValue = computed(() => {
  if (!value.value)
    return messages.value.pickDate
  return getFormatter(props.locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(value.value.toDate('UTC'))
})

function onSelect(next: DateValue | undefined) {
  if (!next)
    return
  emit('update:modelValue', next.toString())
  isOpen.value = false
}
</script>

<template>
  <Popover v-model:open="isOpen">
    <PopoverTrigger as-child>
      <Button
        type="button"
        variant="outline"
        :aria-label="label"
        :class="cn(
          'w-full justify-start gap-2 px-3 font-normal',
          !value && 'text-muted-foreground',
          props.class,
        )"
      >
        <CalendarDays class="size-4 shrink-0 opacity-60" />
        <span class="truncate">{{ displayValue }}</span>
      </Button>
    </PopoverTrigger>
    <PopoverContent class="w-auto p-0" align="start">
      <Calendar
        :model-value="value"
        :locale="locale"
        initial-focus
        @update:model-value="onSelect"
      />
    </PopoverContent>
  </Popover>
</template>
