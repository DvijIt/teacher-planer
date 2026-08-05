<script setup lang="ts">
import ConfirmDialog from '~/components/shared/ConfirmDialog.vue';
import { useConfirm } from '~/composables/shared/useConfirm';

const { state, handleConfirm, handleCancel } = useConfirm()

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()
</script>

<template>
  <ConfirmDialog :open="state.isOpen" :title="state.options.title" :description="state.options.description"
    :confirm-text="state.options.confirmText" :cancel-text="state.options.cancelText"
    :variant="state.options.variant || 'default'" @update:open="$emit('update:open', $event)" @confirm="handleConfirm"
    @cancel="handleCancel" />
</template>
