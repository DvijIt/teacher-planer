<script setup lang="ts">
import type { DateValue } from '@internationalized/date'
import { DateFormatter, getLocalTimeZone, parseAbsoluteToLocal, toCalendarDateTime, today } from '@internationalized/date'
import { ChevronDownIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'

const props = withDefaults(defineProps<{
  modelValue?: string
  placeholder?: string
  id?: string
  dateLabel?: string
  timeLabel?: string
}>(), {
  placeholder: 'Оберіть дату та час',
  id: 'date-time-picker',
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const dateFormatter = new DateFormatter('uk-UA', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

const timeFormatter = new DateFormatter('uk-UA', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

const open = ref(false)
const timeValue = ref<string>('10:30')
const dateValue = ref<DateValue>(today(getLocalTimeZone()))

const calendarValue = computed<DateValue>({
  get: () => dateValue.value as DateValue,
  set: (value) => { dateValue.value = value },
})

watch(() => props.modelValue, (value) => {
  if (value) {
    const parsed = parseAbsoluteToLocal(value)
    dateValue.value = toCalendarDateTime(parsed)

    timeValue.value = timeFormatter.format(parsed.toDate())
  }
}, { immediate: true })

watch([dateValue, timeValue], () => {
  const d = dateValue.value.toDate(getLocalTimeZone())
  const [hours = 0, minutes = 0] = timeValue.value.split(':').map(Number)
  d.setHours(hours, minutes, 0, 0)

  emit('update:modelValue', d.toISOString())
}, { deep: true })
</script>

<template>
  <div class="flex gap-2  ">
    <div class="flex flex-col gap-2">
      <Label v-if="dateLabel" for="date-picker" class="px-1">
        {{ dateLabel }}
      </Label>
      <Popover v-slot="{ close }" v-model:open="open">
        <PopoverTrigger as-child>
          <Button id="date-picker" variant="outline" class="w-full justify-between font-normal">
            {{ dateValue ? dateFormatter.format(dateValue.toDate(getLocalTimeZone())) : placeholder }}
            <ChevronDownIcon />
          </Button>
        </PopoverTrigger>
        <PopoverContent class="w-auto overflow-hidden p-0" align="start">
          <Calendar v-model="calendarValue" @update:model-value="close" />
        </PopoverContent>
      </Popover>
    </div>
    <div class="flex flex-col gap-2">
      <Label v-if="timeLabel" for="time-picker" class="px-1">
        {{ timeLabel }}
      </Label>
      <Input
        id="time-picker"
        v-model="timeValue"
        type="time"
        step="900"
        class="bg-background appearance-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none"
      />
    </div>
  </div>
</template>
