<script setup lang="ts">
import type { EventDraft } from 'vue-calendar-core'
import type { LessonInput, LessonWithTarget } from '~~/types'
import { Ban, RotateCcw, Trash2 } from '@lucide/vue'
import { computed } from 'vue'
import LessonForm from '@/components/schedule/LessonForm.vue'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'

const props = withDefaults(
  defineProps<{
    draft: EventDraft<LessonWithTarget> | null
    timeZone: string
    locale: string
    isSubmitting?: boolean
  }>(),
  { isSubmitting: false },
)

const emit = defineEmits<{
  submit: [payload: { id?: string, values: LessonInput }]
  cancel: [id: string]
  restore: [id: string]
  delete: [lesson: LessonWithTarget]
}>()

const lesson = computed(() => props.draft?.meta ?? null)
const isCancelled = computed(() => Boolean(lesson.value?.is_cancelled))

const open = defineModel<boolean>('open', { required: true })

const FORM_ID = 'lesson-form'

const isEditing = computed(() => Boolean(props.draft?.id))

const formValues = computed(() =>
  props.draft ? draftToFormValues(props.draft, props.timeZone) : undefined)

function onSubmit(values: LessonInput) {
  emit('submit', { id: props.draft?.id, values })
}
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent class="flex w-full flex-col gap-0 sm:max-w-md">
      <SheetHeader>
        <SheetTitle>{{ isEditing ? 'Редагувати заняття' : 'Нове заняття' }}</SheetTitle>
        <SheetDescription>
          {{ `Час вказується у вашій таймзоні (${timeZone}).` }}
        </SheetDescription>
      </SheetHeader>

      <div class="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <LessonForm
          v-if="draft"
          :form-id="FORM_ID"
          :initial-values="formValues"
          :time-zone="timeZone"
          :locale="locale"
          :mode="isEditing ? 'edit' : 'create'"
          @submit="onSubmit"
        />
      </div>

      <SheetFooter class="flex-row items-center gap-2 border-t border-border">
        <Button
          v-if="isEditing && !isCancelled"
          type="button"
          variant="ghost"
          size="sm"
          @click="emit('cancel', draft!.id!)"
        >
          <Ban class="size-4" />
          Скасувати заняття
        </Button>
        <Button
          v-else-if="isEditing"
          type="button"
          variant="ghost"
          size="sm"
          @click="emit('restore', draft!.id!)"
        >
          <RotateCcw class="size-4" />
          Відновити
        </Button>
        <Button
          v-if="isEditing && lesson"
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Видалити заняття"
          @click="emit('delete', lesson)"
        >
          <Trash2 class="size-4 text-destructive" />
        </Button>

        <Button
          type="button"
          variant="outline"
          class="ms-auto"
          @click="open = false"
        >
          Закрити
        </Button>
        <Button type="submit" :form="FORM_ID" :disabled="isSubmitting">
          {{ isEditing ? 'Зберегти' : 'Створити' }}
        </Button>
      </SheetFooter>
    </SheetContent>
  </Sheet>
</template>
