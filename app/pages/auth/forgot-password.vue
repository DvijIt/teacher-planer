<script setup lang="ts">
import { toTypedSchema } from '@vee-validate/zod'
import { useForm } from 'vee-validate'
import { toast } from 'vue-sonner'
import { z } from 'zod'
import { usePasswordReset } from '~/composables/auth/usePasswordReset'

definePageMeta({
  layout: 'auth',
  middleware: 'guest',
})

useHead({
  title: 'Відновлення паролю',
})

const { resetPassword } = usePasswordReset()

const schema = z.object({
  email: z.string().email('Невірний email'),
})

const { handleSubmit, isSubmitting } = useForm({
  validationSchema: toTypedSchema(schema),
})

const onSubmit = handleSubmit(async (values) => {
  try {
    await resetPassword(values.email)
    toast.success('Лист для відновлення паролю надіслано')
    navigateTo('/auth/check-email?type=reset')
  }
  catch (error: any) {
    toast.error(error.message)
  }
})
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Відновлення паролю</CardTitle>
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

        <Button type="submit" class="w-full" :disabled="isSubmitting">
          {{ isSubmitting ? 'Відправка...' : 'Надіслати лист' }}
        </Button>
      </form>

      <p class="mt-4 text-center text-sm">
        <NuxtLink to="/auth/login" class="text-muted-foreground hover:underline">
          Повернутись до входу
        </NuxtLink>
      </p>
    </CardContent>
  </Card>
</template>
