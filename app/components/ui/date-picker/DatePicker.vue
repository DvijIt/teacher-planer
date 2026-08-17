<script setup lang="ts">
import type { DateValue } from '@internationalized/date'
import { DateFormatter, parseDate } from '@internationalized/date'
import { CalendarIcon } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

const props = defineProps<{
  modelValue?: string
  placeholder?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const isOpen = ref(false)

const dateFormatter = new DateFormatter('uk-UA', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const dateValue = computed<DateValue | undefined>({
  get: () => {
    if (!props.modelValue)
      return undefined
    try {
      const date = new Date(props.modelValue)
      return parseDate(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`)
    }
    catch {
      return undefined
    }
  },
  set: (val) => {
    if (!val) {
      emit('update:modelValue', '')
      isOpen.value = false
      return
    }
    const jsDate = new Date(val.year, val.month - 1, val.day)
    emit('update:modelValue', jsDate.toISOString().split('T')[0])
    isOpen.value = false
  },
})

const displayValue = computed(() => {
  if (!props.modelValue)
    return props.placeholder || 'Оберіть дату'
  try {
    const date = new Date(props.modelValue)
    return dateFormatter.format(date)
  }
  catch {
    return props.placeholder || 'Оберіть дату'
  }
})
</script>

<template>
  <Popover v-model:open="isOpen">
    <PopoverTrigger as-child>
      <Button
        variant="outline"
        class="w-full justify-start text-left font-normal"
        :class="[
          !modelValue && 'text-muted-foreground',
        ]"
      >
        <CalendarIcon class="mr-2 h-4 w-4" />
        {{ displayValue }}
      </Button>
    </PopoverTrigger>
    <PopoverContent class="w-auto p-0" align="start">
      <Calendar v-model="dateValue" locale="uk" layout="month-and-year" />
    </PopoverContent>
  </Popover>
</template>
