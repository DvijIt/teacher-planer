<script setup lang="ts">
import type { LoginFormData } from '~~/types/forms'
import { toTypedSchema } from '@vee-validate/zod'
import { useForm } from 'vee-validate'
import { toast } from 'vue-sonner'
import { loginSchema } from '~~/types/forms'
import { useLogin } from '~/composables/auth/useLogin'

definePageMeta({
  layout: 'auth',
  middleware: 'guest',
})

useHead({
  title: 'Вхід',
})

const { login, loginWithProvider, resendConfirmationEmail } = useLogin()
const route = useRoute()
const router = useRouter()

const showResendEmail = ref(false)
const emailForResend = ref('')
const isResending = ref(false)

// Check for error query params
onMounted(() => {
  const error = route.query.error as string | undefined
  if (error) {
    if (error === 'expired_token') {
      toast.error('Посилання недійсне або прострочене')
    }
    else if (error === 'invalid_token') {
      toast.error('Невірне посилання для підтвердження')
    }
    else if (error === 'callback_failed') {
      toast.error('Помилка при обробці запиту')
    }

    // Clear query params
    router.replace({ query: {} })
  }
})

const { handleSubmit, isSubmitting } = useForm<LoginFormData>({
  validationSchema: toTypedSchema(loginSchema),
})

const onSubmit = handleSubmit(async (values) => {
  try {
    await login(values)
  }
  catch (error: any) {
    const errorMessage = error.message || 'Помилка входу'
    toast.error(errorMessage)

    // Show resend email option if email not confirmed
    if (error.message?.includes('підтвердіть ваш email') || error.code === 'email_not_confirmed') {
      showResendEmail.value = true
      emailForResend.value = values.email
    }
  }
})

async function handleResendEmail() {
  if (!emailForResend.value)
    return

  try {
    isResending.value = true
    await resendConfirmationEmail(emailForResend.value)
    toast.success('Лист для підтвердження надіслано на ваш email')
    showResendEmail.value = false
  }
  catch (error: any) {
    toast.error(error.message || 'Помилка при надсиланні листа')
  }
  finally {
    isResending.value = false
  }
}

async function handleOAuth(provider: 'google') {
  try {
    await loginWithProvider(provider)
  }
  catch (error: any) {
    toast.error(error.message)
  }
}
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Вхід</CardTitle>
    </CardHeader>
    <CardContent>
      <form class="space-y-4" @submit="onSubmit">
        <FormField v-slot="{ componentField }" name="email">
          <FormItem>
            <FormLabel>Email</FormLabel>
            <FormControl>
              <Input type="email" v-bind="componentField" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="password">
          <FormItem>
            <FormLabel>Пароль</FormLabel>
            <FormControl>
              <Input type="password" v-bind="componentField" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <div v-if="showResendEmail" class="p-3 bg-muted rounded-md space-y-2">
          <p class="text-sm text-muted-foreground">
            Ваш email не підтверджено. Натисніть нижче, щоб надіслати нове підтвердження.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            :disabled="isResending"
            class="w-full"
            @click="handleResendEmail"
          >
            {{ isResending ? 'Відправка...' : 'Надіслати лист для підтвердження' }}
          </Button>
        </div>

        <Button type="submit" class="w-full" :disabled="isSubmitting">
          {{ isSubmitting ? 'Завантаження...' : 'Увійти' }}
        </Button>
      </form>

      <div class="mt-4 flex gap-2">
        <Button variant="outline" class="flex-1" @click="handleOAuth('google')">
          Google
        </Button>
      </div>

      <p class="mt-4 text-center text-sm">
        Немає акаунту?
        <NuxtLink to="/auth/register" class="text-primary hover:underline">
          Зареєструватись
        </NuxtLink>
      </p>

      <p class="mt-2 text-center text-sm">
        <NuxtLink to="/auth/forgot-password" class="text-muted-foreground hover:underline">
          Забули пароль?
        </NuxtLink>
      </p>
    </CardContent>
  </Card>
</template>
