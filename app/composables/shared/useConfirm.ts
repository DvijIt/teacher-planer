interface ConfirmOptions {
  title?: string
  description?: string
  confirmText?: string
  cancelText?: string
  variant?: 'default' | 'destructive'
}

const state = reactive({
  isOpen: false,
  options: {} as ConfirmOptions,
  resolve: null as ((value: boolean) => void) | null,
})

export function useConfirm() {
  const confirm = (options: ConfirmOptions = {}): Promise<boolean> => {
    state.options = options
    state.isOpen = true

    return new Promise((resolve) => {
      state.resolve = resolve
    })
  }

  const handleConfirm = () => {
    state.isOpen = false
    state.resolve?.(true)
    state.resolve = null
  }

  const handleCancel = () => {
    state.isOpen = false
    state.resolve?.(false)
    state.resolve = null
  }

  return {
    state: readonly(state),
    confirm,
    handleConfirm,
    handleCancel,
  }
}
