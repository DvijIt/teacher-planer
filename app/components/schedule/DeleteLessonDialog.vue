<script setup lang="ts">
import type { DeleteLessonScope, LessonWithTarget } from '~~/types'
import { computed } from 'vue'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'

const props = defineProps<{
  lesson: LessonWithTarget | null
}>()

const emit = defineEmits<{
  confirm: [scope: DeleteLessonScope]
}>()

const open = defineModel<boolean>('open', { required: true })

/** A lesson belongs to a series if it is a recurring head or somebody's child. */
const isSeries = computed(() => {
  const lesson = props.lesson
  if (!lesson)
    return false
  return Boolean(lesson.parent_lesson_id) || lesson.recurrence !== 'none'
})

function choose(scope: DeleteLessonScope) {
  emit('confirm', scope)
  open.value = false
}
</script>

<template>
  <AlertDialog v-model:open="open">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Видалити заняття?</AlertDialogTitle>
        <AlertDialogDescription>
          <template v-if="isSeries">
            Це заняття входить у серію повторень. Видалення незворотне.
            Якщо потрібно лише позначити, що заняття не відбудеться, краще
            скасувати його: скасоване заняття лишається в розкладі й не
            повертається після редагування серії.
          </template>
          <template v-else>
            Заняття буде видалено назавжди. Скасування, на відміну від
            видалення, лишає заняття в розкладі з позначкою.
          </template>
        </AlertDialogDescription>
      </AlertDialogHeader>

      <AlertDialogFooter class="flex-col gap-2 sm:flex-row">
        <AlertDialogCancel class="sm:me-auto">
          Не видаляти
        </AlertDialogCancel>
        <Button variant="destructive" @click="choose('single')">
          {{ isSeries ? 'Лише це заняття' : 'Видалити' }}
        </Button>
        <Button v-if="isSeries" variant="destructive" @click="choose('series')">
          Усю серію
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
