<script setup lang="ts">
import { Minus, Plus } from '@lucide/vue'
import { useUpdateLessonsBalanceMutation } from '~/composables/mutations/useUpdateLessonsBalanceMutation'

const props = defineProps<{
  balance: number
  target: { studentId: string } | { groupStudentId: string }
}>()

const { mutate, isPending } = useUpdateLessonsBalanceMutation()

const localValue = ref(props.balance)
watch(() => props.balance, (value) => {
  localValue.value = value
})

function commit(next: number) {
  localValue.value = next
  mutate('studentId' in props.target
    ? { student_id: props.target.studentId, balance: next }
    : { group_student_id: props.target.groupStudentId, balance: next })
}

function increment() {
  commit(localValue.value + 1)
}

function decrement() {
  commit(localValue.value - 1)
}

function onInputChange(event: Event) {
  const rawValue = (event.target as HTMLInputElement).value
  if (rawValue.trim() === '')
    return

  const value = Number(rawValue)
  if (!Number.isNaN(value))
    commit(value)
}
</script>

<template>
  <div class="flex items-center gap-1" @click.stop>
    <Button
      variant="outline"
      size="icon"
      class="h-7 w-7"
      :disabled="isPending"
      @click="decrement"
    >
      <Minus class="h-3 w-3" />
    </Button>
    <Input
      type="number"
      :model-value="localValue"
      class="h-7 w-16 text-center px-1"
      :class="localValue <= 0 && 'text-destructive font-medium'"
      :disabled="isPending"
      @change="onInputChange"
    />
    <Button
      variant="outline"
      size="icon"
      class="h-7 w-7"
      :disabled="isPending"
      @click="increment"
    >
      <Plus class="h-3 w-3" />
    </Button>
  </div>
</template>
