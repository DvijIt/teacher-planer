<script setup lang="ts">
import type { EventDraft } from 'vue-calendar-core'
import type { Lesson, LessonFormData } from '~~/types'
import { Trash2 } from '@lucide/vue'
import { toTypedSchema } from '@vee-validate/zod'
import { Form, useForm } from 'vee-validate'
import { computed } from 'vue'
import { toDateInputValue, toTimeInputValue, useCalendarMessages } from 'vue-calendar-core'
import { LessonFormSchema } from '~~/types'
import { Button } from '@/components/ui/button'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import CalendarDateInput from './CalendarDateInput.vue'
import CalendarTimeInput from './CalendarTimeInput.vue'

const props = defineProps<{
  draft: EventDraft<Lesson> | null
  timeZone: string
  locale: string
}>()

const emit = defineEmits<{
  submit: [payload: LessonFormData]
  remove: [id: string]
}>()

const groups = useGroupsQuery(ref({}))
const students = useStudentsQuery(ref({}))

const open = defineModel<boolean>('open', { required: true })

const messages = useCalendarMessages()

const recurrence = [{ value: 'none', label: 'Немає' }, { value: 'daily', label: 'Щодня' }, { value: 'weekly', label: 'Щотижня' }, { value: 'biweekly', label: 'Раз на два тижні' }, { value: 'monthly', label: 'Щомісяця' }]

const isEditing = computed(() => Boolean(props.draft?.id))

const initialValues = computed(() => {
  const draft = props.draft
  if (!draft)
    return undefined

  return {
    title: props.draft?.title ?? '',
    group_id: props.draft?.meta?.group_id ?? null,
    student_id: props.draft?.meta?.student_id ?? null,
    start_date: toDateInputValue(props.draft?.startMs, props.timeZone),
    start_time: toTimeInputValue(props.draft?.startMs, props.timeZone),
    end_date: toDateInputValue(props.draft?.endMs, props.timeZone),
    end_time: toTimeInputValue(props.draft?.endMs, props.timeZone),
    location: props.draft?.meta?.location ?? null,
    is_online: props.draft?.meta?.is_online ?? true,
    recurrence: props.draft?.meta?.recurrence ?? 'none',
    recurrence_end_date: props.draft?.meta?.recurrence_end_date ?? null,
  }
})
const { handleSubmit } = useForm({
  validationSchema: toTypedSchema(LessonFormSchema),
  initialValues: initialValues.value,
})
// const schema = computed(() => {
//   const text = messages.value
//   return toTypedSchema(
//     z
//       .object({
//         title: z.string().trim().min(1, text.validation.titleRequired),
//         startDate: z.string().min(1, text.validation.dateRequired),
//         startTime: z.string().min(1, text.validation.timeRequired),
//         endDate: z.string().min(1, text.validation.dateRequired),
//         endTime: z.string().min(1, text.validation.timeRequired),
//         location: z.string().optional(),
//         group_id: z.string().uuid('Invalid group ID').nullable().optional(),
//         student_id: z.string().uuid('Invalid student ID').nullable().optional(),
//         ocation: z.string().max(500, 'Локація не може перевищувати 500 символів').optional().nullable(),
//         is_online: z.boolean().default(true),
//         recurrence: z.enum(['none', 'daily', 'weekly', 'biweekly', 'monthly']).default('none'),
//         recurrence_end_date: z.string().date().optional().nullable(),
//       })
//       .refine(
//         values =>
//           fromDateTimeInputs(values.endDate, values.endTime, props.timeZone)
//           >= fromDateTimeInputs(values.startDate, values.startTime, props.timeZone),
//         {
//           message: text.validation.endBeforeStart,
//           path: ['endTime'],
//         },
//       ),
//   )
// })

const lessonType = ref<'group' | 'student'>(props.draft?.meta?.group_id ? 'group' : 'student')

// const initialValues = computed(() => {
//   const draft = props.draft
//   if (!draft)
//     return undefined
//   return {
//     title: draft.title,
//     startDate: toDateInputValue(draft.startMs, props.timeZone),
//     startTime: toTimeInputValue(draft.startMs, props.timeZone),
//     endDate: toDateInputValue(draft.endMs, props.timeZone),
//     endTime: toTimeInputValue(draft.endMs, props.timeZone),
//     location: draft.location ?? '',
//     group_id: meta.value?.group_id ?? null,
//     is_online: meta.value?.is_online ?? true,
//     recurrence: meta.value?.recurrence ?? 'none',
//     recurrence_end_date: meta.value?.recurrence_end_date ?? null,
//   }
// })

//   const form = values

//   emit('submit', {
//     id: props.draft?.id ?? crypto.randomUUID(),
//     title: form.title.trim(),
//     start: new Date(
//       fromDateTimeInputs(form.startDate, form.startTime, props.timeZone),
//     ).toISOString(),
//     end: new Date(fromDateTimeInputs(form.endDate, form.endTime, props.timeZone)).toISOString(),
//     location: form.location?.trim() || undefined,
//     description: form.description?.trim() || undefined,
//     meta: props.draft?.meta,
//   })
//   open.value = false
// }
const onSubmit = handleSubmit((formData) => {
  console.log('awfw')
  const payload: LessonFormData = {
    ...formData,
    group_id: lessonType.value === 'group' ? formData.group_id : null,
    student_id: lessonType.value === 'student' ? formData.student_id : null,
  }

  emit('submit', payload)
})

function onRemove() {
  if (!props.draft?.id)
    return
  emit('remove', props.draft.id)
  open.value = false
}
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent class="flex w-full flex-col gap-0 sm:max-w-md">
      <SheetHeader>
        <SheetTitle>{{ isEditing ? 'Редагувати заняття' : 'Новий урок' }}</SheetTitle>
        <SheetDescription>
          {{ `Час вказується у вашій таймзоні (${timeZone}).` }}
        </SheetDescription>
      </SheetHeader>

      <form
        class="flex min-h-0 flex-1 flex-col"
        @submit="onSubmit"
      >
        <div class="flex-1 space-y-4 overflow-y-auto px-4 pb-4">
          <FormField name="lesson-type">
            <FormItem>
              <FormLabel>Тип заняття</FormLabel>
              <FormControl>
                <RadioGroup
                  v-model="lessonType"
                  orientation="horizontal"
                >
                  <div class="flex items-center space-x-2">
                    <RadioGroupItem id="r1" value="group" />
                    <Label for="r1">Групове</Label>
                  </div>
                  <div class="flex items-center space-x-2">
                    <RadioGroupItem id="r2" value="student" />
                    <Label for="r2">Індивідуальне</Label>
                  </div>
                </RadioGroup>
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>

          <FormField v-if="lessonType === 'group'" v-slot="{ componentField }" name="group_id">
            <FormItem>
              <FormLabel>Група</FormLabel>
              <Select v-bind="componentField">
                <FormControl>
                  <SelectTrigger class="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem v-for="group in groups.data?.value || []" :key="group.id" :value="group.id">
                    <span class="flex items-center gap-2">
                      <span
                        class="size-2.5 rounded-full"
                      />
                      {{ group.name }}
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          </FormField>

          <FormField v-if="lessonType === 'student'" v-slot="{ componentField }" name="student_id">
            <FormItem>
              <FormLabel>Учень {{ componentField }}</FormLabel>
              <Select v-bind="componentField">
                <FormControl>
                  <SelectTrigger class="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem v-for="student in students.data?.value?.data || []" :key="student.id" :value="student.id">
                    <span class="flex items-center gap-2">
                      <span
                        class="size-2.5 rounded-full"
                      />
                      {{ student.first_name }} {{ student.last_name }}
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          </FormField>

          <FormField v-slot="{ componentField }" name="title">
            <FormItem>
              <FormLabel>Тема (опційно)</FormLabel>
              <FormControl>
                <Input v-bind="componentField" autofocus placeholder="напр: математика (числа)" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>

          <!-- <fieldset class="space-y-2">
            <legend class="mb-2 text-sm font-medium">
              Початок
            </legend>
            <div class="grid grid-cols-[1fr_9rem] gap-2">
              <FormField v-slot="{ value, handleChange, ...rest }" name="start_time">
                {{ rest }}
                <FormItem>
                  <FormControl>
                    <DateTimePicker
                      :model-value="value"
                      :locale="locale"
                      label="Дата початку"
                      @update:model-value="handleChange"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              </FormField>
            </div>
          </fieldset> -->
          <fieldset class="space-y-2">
            <legend class="mb-2 text-sm font-medium">
              Початок
            </legend>
            <div class="grid grid-cols-[1fr_9rem] gap-2">
              <FormField v-slot="{ value, handleChange }" name="start_date">
                <CalendarDateInput
                  id="start_date"
                  :locale="locale"
                  :model-value="value"
                  label="Дата початку"
                  @update:model-value="handleChange"
                />
                <FormMessage />
              </FormField>
              <FormField v-slot="{ value, handleChange }" name="start_time">
                <FormItem>
                  <FormControl>
                    <CalendarTimeInput
                      id="start_time"
                      :model-value="value"
                      label="час"
                      @update:model-value="handleChange"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              </FormField>
            </div>
          </fieldset>

          <fieldset class="space-y-2">
            <legend class="mb-2 text-sm font-medium">
              Кінець
            </legend>
            <div class="grid grid-cols-[1fr_9rem] gap-2">
              <FormField v-slot="{ value, handleChange }" name="end_date">
                <FormItem>
                  <FormControl>
                    <CalendarDateInput
                      :model-value="value"
                      :locale="locale"
                      :label="messages.form.endDate"
                      @update:model-value="handleChange"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              </FormField>
              <FormField v-slot="{ value, handleChange }" name="end_time">
                <FormItem>
                  <FormControl>
                    <CalendarTimeInput :model-value="value" :label="messages.form.endTime" @update:model-value="handleChange" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              </FormField>
            </div>
          </fieldset>

          <FormField v-slot="{ componentField }" name="location">
            <FormItem>
              <FormLabel>Локація (опційно)</FormLabel>
              <FormControl>
                <Input v-bind="componentField" placeholder="(Zoom, Meet)" />
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>

          <FormField v-slot="{ componentField }" name="is_online">
            <FormItem>
              <FormControl>
                <div class="flex items-center gap-3">
                  <Checkbox v-bind="componentField" id="is_online" />
                  <Label for="is_online">Онлайн</Label>
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          </FormField>

          <FormField v-slot="{ componentField, value, handleChange }" name="recurrence">
            <FormItem>
              <FormLabel>Повторення</FormLabel>
              <Select v-bind="componentField">
                <FormControl>
                  <SelectTrigger class="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem v-for="option in recurrence || []" :key="option.value" :value="option.value">
                    <span class="flex items-center gap-2">
                      <span
                        class="size-2.5 rounded-full"
                      />
                      {{ option.label }}
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          </FormField>
        </div>

        <SheetFooter class="flex-row items-center gap-2 border-t border-border">
          <Button
            v-if="isEditing"
            type="button"
            variant="ghost"
            size="icon"
            :aria-label="messages.removeEvent"
            @click="onRemove"
          >
            <Trash2 class="size-4 text-destructive" />
          </Button>
          <Button
            type="button"
            variant="outline"
            class="ms-auto"
            @click="open = false"
          >
            {{ messages.cancel }}
          </Button>
          <Button type="submit">
            {{ isEditing ? messages.save : messages.create }}
          </Button>
        </SheetFooter>
      </form>
    </SheetContent>
  </Sheet>
</template>
