<script setup lang="ts">
import type { LessonFormValues, LessonInput } from '~~/types'
import { toTypedSchema } from '@vee-validate/zod'
import { useForm } from 'vee-validate'
import { computed, ref, watch } from 'vue'
import { createLessonFormSchema, lessonFormValuesToInput } from '~~/types'
import CalendarDateInput from '@/components/calendar/CalendarDateInput.vue'
import CalendarTimeInput from '@/components/calendar/CalendarTimeInput.vue'
import { Checkbox } from '@/components/ui/checkbox'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const props = withDefaults(
  defineProps<{
    initialValues?: Partial<LessonFormValues>
    timeZone: string
    locale: string
    /** У режимі редагування блок повторення прихований: серії правляться окремо. */
    mode?: 'create' | 'edit'
    /** Дозволяє сабмітити форму кнопкою, що живе поза нею. */
    formId?: string
  }>(),
  { initialValues: undefined, mode: 'create', formId: 'lesson-form' },
)

const emit = defineEmits<{ submit: [payload: LessonInput] }>()

const groups = useGroupsQuery(ref({}))
// limit за замовчуванням — 20, тож без явного значення селект показав би
// лише перших два десятки учнів
const students = useStudentsQuery(ref({ limit: 200 }))

const RECURRENCE_OPTIONS = [
  { value: 'none', label: 'Немає' },
  { value: 'daily', label: 'Щодня' },
  { value: 'weekly', label: 'Щотижня' },
  { value: 'biweekly', label: 'Раз на два тижні' },
  { value: 'monthly', label: 'Щомісяця' },
]

function withFormDefaults(values?: Partial<LessonFormValues>): LessonFormValues {
  return {
    lesson_type: values?.lesson_type ?? 'student',
    group_id: values?.group_id ?? null,
    student_id: values?.student_id ?? null,
    title: values?.title ?? '',
    start_date: values?.start_date ?? '',
    start_time: values?.start_time ?? '',
    end_date: values?.end_date ?? '',
    end_time: values?.end_time ?? '',
    location: values?.location ?? null,
    is_online: values?.is_online ?? true,
    recurrence: values?.recurrence ?? 'none',
    recurrence_end_date: values?.recurrence_end_date ?? null,
  }
}

const { handleSubmit, resetForm, values } = useForm({
  validationSchema: computed(() => toTypedSchema(createLessonFormSchema(props.timeZone))),
  initialValues: withFormDefaults(props.initialValues),
})

/**
 * Драфт приходить новий при кожному відкритті форми, а `useForm` читає
 * `initialValues` лише раз — без цього watch друге відкриття показувало б
 * дані першого заняття.
 */
watch(
  () => props.initialValues,
  initial => resetForm({ values: withFormDefaults(initial) }),
)

// Схема лише валідує й не змінює форму значень — перетворення в payload
// робиться тут явно. Див. коментар до lessonFormValuesToInput: схема з
// `.transform` ламала б resetForm
const onSubmit = handleSubmit(values => emit('submit', lessonFormValuesToInput(values, props.timeZone)))
</script>

<template>
  <form :id="formId" class="space-y-4" @submit="onSubmit">
    <FormField v-slot="{ value, handleChange }" name="lesson_type">
      <FormItem>
        <FormLabel>Тип заняття</FormLabel>
        <FormControl>
          <RadioGroup
            :model-value="value"
            orientation="horizontal"
            class="flex gap-4"
            @update:model-value="handleChange"
          >
            <div class="flex items-center gap-2">
              <RadioGroupItem id="lesson-type-group" value="group" />
              <Label for="lesson-type-group">Групове</Label>
            </div>
            <div class="flex items-center gap-2">
              <RadioGroupItem id="lesson-type-student" value="student" />
              <Label for="lesson-type-student">Індивідуальне</Label>
            </div>
          </RadioGroup>
        </FormControl>
        <FormMessage />
      </FormItem>
    </FormField>

    <FormField v-if="values.lesson_type === 'group'" v-slot="{ value, handleChange }" name="group_id">
      <FormItem>
        <FormLabel>Група</FormLabel>
        <Select :model-value="value ?? undefined" @update:model-value="handleChange">
          <FormControl>
            <SelectTrigger class="w-full">
              <SelectValue placeholder="Оберіть групу" />
            </SelectTrigger>
          </FormControl>
          <SelectContent>
            <SelectItem v-for="group in groups.data.value ?? []" :key="group.id" :value="group.id">
              {{ group.name }}
            </SelectItem>
          </SelectContent>
        </Select>
        <FormMessage />
      </FormItem>
    </FormField>

    <FormField v-else v-slot="{ value, handleChange }" name="student_id">
      <FormItem>
        <FormLabel>Учень</FormLabel>
        <Select :model-value="value ?? undefined" @update:model-value="handleChange">
          <FormControl>
            <SelectTrigger class="w-full">
              <SelectValue placeholder="Оберіть учня" />
            </SelectTrigger>
          </FormControl>
          <SelectContent>
            <SelectItem
              v-for="student in students.data.value?.data ?? []"
              :key="student.id"
              :value="student.id"
            >
              {{ student.first_name }} {{ student.last_name }}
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
          <Input v-bind="componentField" placeholder="напр. математика (дроби)" />
        </FormControl>
        <FormMessage />
      </FormItem>
    </FormField>

    <fieldset class="space-y-2">
      <legend class="mb-2 text-sm font-medium">
        Початок
      </legend>
      <div class="grid grid-cols-[1fr_9rem] gap-2">
        <FormField v-slot="{ value, handleChange }" name="start_date">
          <FormItem>
            <FormControl>
              <CalendarDateInput
                :model-value="value"
                :locale="locale"
                label="Дата початку"
                @update:model-value="handleChange"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>
        <FormField v-slot="{ value, handleChange }" name="start_time">
          <FormItem>
            <FormControl>
              <CalendarTimeInput
                :model-value="value"
                label="Час початку"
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
                label="Дата завершення"
                @update:model-value="handleChange"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>
        <FormField v-slot="{ value, handleChange }" name="end_time">
          <FormItem>
            <FormControl>
              <CalendarTimeInput
                :model-value="value"
                label="Час завершення"
                @update:model-value="handleChange"
              />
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
          <Input v-bind="componentField" placeholder="Адреса або посилання (Zoom, Meet)" />
        </FormControl>
        <FormMessage />
      </FormItem>
    </FormField>

    <FormField v-slot="{ value, handleChange }" name="is_online">
      <FormItem>
        <FormControl>
          <div class="flex items-center gap-3">
            <Checkbox
              id="is_online"
              :model-value="value"
              @update:model-value="handleChange"
            />
            <Label for="is_online">Онлайн</Label>
          </div>
        </FormControl>
        <FormMessage />
      </FormItem>
    </FormField>

    <template v-if="mode === 'create'">
      <FormField v-slot="{ value, handleChange }" name="recurrence">
        <FormItem>
          <FormLabel>Повторення</FormLabel>
          <Select :model-value="value" @update:model-value="handleChange">
            <FormControl>
              <SelectTrigger class="w-full">
                <SelectValue />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              <SelectItem
                v-for="option in RECURRENCE_OPTIONS"
                :key="option.value"
                :value="option.value"
              >
                {{ option.label }}
              </SelectItem>
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      </FormField>

      <FormField
        v-if="values.recurrence !== 'none'"
        v-slot="{ value, handleChange }"
        name="recurrence_end_date"
      >
        <FormItem>
          <FormLabel>Повторювати до</FormLabel>
          <FormControl>
            <CalendarDateInput
              :model-value="value ?? undefined"
              :locale="locale"
              label="Дата завершення повторення"
              @update:model-value="handleChange"
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>
    </template>
  </form>
</template>
