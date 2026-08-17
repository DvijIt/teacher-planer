<script setup lang="ts">
import { toTypedSchema } from '@vee-validate/zod'
import { useForm } from 'vee-validate'
import { toast } from 'vue-sonner'
import { z } from 'zod'
import { usePasswordReset } from '~/composables/auth/usePasswordReset'
import { queryKeys } from '~/composables/queries/keys'
import { fetchTeacherProfile } from '~/composables/shared/useProfile'

definePageMeta({
  layout: 'auth',
})

useHead({
  title: 'Відновлення паролю',
})

const supabase = useSupabaseClient()
const user = useSupabaseUser()
const { updatePassword } = usePasswordReset()
const queryClient = useQueryClient()
const isTokenValid = ref(false)
const isLoading = ref(true)

const resetPasswordSchema = z.object({
  password: z.string()
    .min(8, 'Мінімум 8 символів')
    .regex(/[A-Z]/i, 'Повинна містити літери')
    .regex(/\d/, 'Повинна містити цифри'),
  confirm_password: z.string(),
}).refine(data => data.password === data.confirm_password, {
  message: 'Паролі не співпадають',
  path: ['confirm_password'],
})

const { handleSubmit, isSubmitting } = useForm({
  validationSchema: toTypedSchema(resetPasswordSchema),
})

onMounted(async () => {
  try {
    // Parse hash tokens from URL
    const hashParams = new URLSearchParams(window.location.hash.substring(1))
    const accessToken = hashParams.get('access_token')
    const refreshToken = hashParams.get('refresh_token')
    const type = hashParams.get('type')

    if (!accessToken || !refreshToken || type !== 'recovery') {
      toast.error('Невірне або прострочене посилання')
      navigateTo('/auth/login?error=invalid_token')
      return
    }

    // Set session from tokens
    const { error: sessionError } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    })

    if (sessionError) {
      console.error('Session error:', sessionError)
      toast.error('Посилання недійсне або прострочене')
      navigateTo('/auth/login?error=expired_token')
      return
    }

    isTokenValid.value = true
    queryClient.invalidateQueries({ queryKey: queryKeys.profile.current() })
  }
  catch (error) {
    console.error('Token validation error:', error)
    toast.error('Помилка при обробці посилання')
    navigateTo('/auth/login?error=callback_failed')
  }
  finally {
    isLoading.value = false
  }
})

const onSubmit = handleSubmit(async (values) => {
  try {
    await updatePassword(values.password)
    toast.success('Пароль успішно оновлено')

    // Fetch updated profile (with subscription status) and redirect accordingly
    const profile = await queryClient.fetchQuery({
      queryKey: queryKeys.profile.current(),
      queryFn: () => fetchTeacherProfile(supabase, user.value!.sub),
    })
    navigateTo(profile.subscriptionStatus === 'active' ? '/dashboard' : '/billing')
  }
  catch (error: any) {
    toast.error(error.message || 'Помилка при оновленні паролю')
  }
})
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Встановити новий пароль</CardTitle>
    </CardHeader>
    <CardContent>
      <div v-if="isLoading" class="text-center py-8">
        <div class="animate-spin w-8 h-8 border-r-transparent rounded-full mx-auto mb-4" />
        <p class="text-muted-foreground">
          Перевірка посилання...
        </p>
      </div>

      <form v-else-if="isTokenValid" class="space-y-4" @submit="onSubmit">
        <FormField v-slot="{ componentField }" name="password">
          <FormItem>
            <FormLabel>Новий пароль</FormLabel>
            <FormControl>
              <Input type="password" v-bind="componentField" />
            </FormControl>
            <FormDescription>
              Мінімум 8 символів, включаючи літери та цифри
            </FormDescription>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="confirm_password">
          <FormItem>
            <FormLabel>Підтвердіть пароль</FormLabel>
            <FormControl>
              <Input type="password" v-bind="componentField" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <Button type="submit" class="w-full" :disabled="isSubmitting">
          {{ isSubmitting ? 'Збереження...' : 'Зберегти пароль' }}
        </Button>
      </form>

      <div v-else class="text-center py-8">
        <p class="text-destructive mb-4">
          Посилання недійсне або прострочене
        </p>
        <Button variant="outline" @click="navigateTo('/auth/forgot-password')">
          Запросити нове посилання
        </Button>
      </div>

      <p class="mt-4 text-center text-sm">
        <NuxtLink to="/auth/login" class="text-muted-foreground hover:underline">
          Повернутись до входу
        </NuxtLink>
      </p>
    </CardContent>
  </Card>
</template>
