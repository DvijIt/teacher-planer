<script setup lang="ts">
import { Clock } from '@lucide/vue'
import {
  ComboboxAnchor,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxPortal,
  ComboboxRoot,
  ComboboxViewport,
} from 'reka-ui'
import { computed, ref, shallowRef, watch } from 'vue'
import { buildTimeOptions, parseTimeInput, SNAP_MINUTES, useCalendarMessages } from 'vue-calendar-core'
import { cn } from '@/lib/utils'

const props = withDefaults(
  defineProps<{
    /** Час у форматі `HH:mm` — те саме, що дає `<input type="time">`. */
    modelValue?: string
    /** Доступна назва поля: видимого підпису в контролі немає. */
    label: string
    stepMinutes?: number
    class?: string
  }>(),
  { modelValue: undefined, stepMinutes: SNAP_MINUTES, class: undefined },
)

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const messages = useCalendarMessages()
const isOpen = shallowRef(false)
/** Те, що зараз надруковано. Може бути незавершеним: `9`, `9:`, `93`. */
const text = ref(props.modelValue ?? '')

watch(
  () => props.modelValue,
  (value) => { text.value = value ?? '' },
)

const options = computed(() => buildTimeOptions(props.stepMinutes, props.modelValue))

/**
 * Фільтр за цифрами, а не за рядком: людина друкує `930`, а в списку
 * значення виглядає як `09:30`. Односимвольний запит додатково пробується
 * з провідним нулем, щоб `9` показувало дев'яту годину, а не нічого.
 */
const suggestions = computed(() => {
  const query = text.value.replace(/\D/g, '')
  if (!query)
    return options.value

  const variants = query.length === 1 || query.length === 3
    ? [query, `0${query}`]
    : [query]

  return options.value.filter((option) => {
    const digits = option.replace(':', '')
    return variants.some(variant => digits.startsWith(variant))
  })
})

/**
 * Прийняти надруковане.
 *
 * Нерозбірливий текст не зберігається: поле повертається до попереднього
 * значення. Мовчки підставити щось інше було б гірше за відмову — користувач
 * не помітив би, що час не той.
 */
function commitTyped() {
  const parsed = parseTimeInput(text.value)
  if (parsed) {
    text.value = parsed
    if (parsed !== props.modelValue)
      emit('update:modelValue', parsed)
    return
  }
  text.value = props.modelValue ?? ''
}

function onSelect(value: unknown) {
  if (typeof value !== 'string')
    return
  text.value = value
  isOpen.value = false
  if (value !== props.modelValue)
    emit('update:modelValue', value)
}
</script>

<template>
  <ComboboxRoot
    :model-value="modelValue"
    :open="isOpen"
    ignore-filter
    open-on-focus
    open-on-click
    :reset-search-term-on-blur="false"
    @update:open="isOpen = $event"
    @update:model-value="onSelect"
  >
    <ComboboxAnchor as-child>
      <div class="relative">
        <ComboboxInput
          v-model="text"
          :aria-label="label"
          :placeholder="messages.timePlaceholder"
          :class="cn(
            'border-input dark:bg-input/30 h-9 w-full min-w-0 rounded-md border bg-transparent ps-8 pe-2 text-base tabular-nums shadow-xs transition-[color,box-shadow] outline-none md:text-sm',
            'placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3',
            props.class,
          )"
          @blur="commitTyped"
          @keydown.enter.prevent="commitTyped"
        />
        <Clock
          class="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 opacity-60"
        />
      </div>
    </ComboboxAnchor>

    <ComboboxPortal>
      <ComboboxContent
        position="popper"
        :side-offset="4"
        class="z-50 min-w-[var(--reka-combobox-trigger-width)] overflow-hidden rounded-md border border-border bg-popover text-popover-foreground shadow-md"
      >
        <ComboboxViewport class="max-h-64 overflow-y-auto p-1">
          <ComboboxItem
            v-for="option in suggestions"
            :key="option"
            :value="option"
            class="relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm tabular-nums outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[state=checked]:font-medium"
          >
            {{ option }}
          </ComboboxItem>
          <ComboboxEmpty class="px-2 py-1.5 text-sm text-muted-foreground">
            {{ messages.timeHint }}
          </ComboboxEmpty>
        </ComboboxViewport>
      </ComboboxContent>
    </ComboboxPortal>
  </ComboboxRoot>
</template>
