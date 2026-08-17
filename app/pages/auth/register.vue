<script setup lang="ts">
import type { RegisterFormData } from '~~/types/forms'
import { toTypedSchema } from '@vee-validate/zod'
import { useForm } from 'vee-validate'
import { toast } from 'vue-sonner'
import { registerSchema } from '~~/types/forms'
import { useRegister } from '~/composables/auth/useRegister'

definePageMeta({
  layout: 'auth',
  middleware: 'guest',
})

useHead({
  title: 'Реєстрація',
})

const { register } = useRegister()

const { handleSubmit, isSubmitting } = useForm<RegisterFormData>({
  validationSchema: toTypedSchema(registerSchema),
})

const onSubmit = handleSubmit(async (values) => {
  try {
    await register(values)
    toast.success('Перевірте email для підтвердження реєстрації')
    navigateTo('/auth/check-email?type=confirmation')
  }
  catch (error: any) {
    toast.error(error.message || 'Помилка реєстрації')
  }
})
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Реєстрація</CardTitle>
    </CardHeader>
    <CardContent>
      <form class="space-y-4" @submit="onSubmit">
        <FormField v-slot="{ componentField }" name="first_name">
          <FormItem>
            <FormLabel>Ім'я</FormLabel>
            <FormControl>
              <Input v-bind="componentField" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField v-slot="{ componentField }" name="last_name">
          <FormItem>
            <FormLabel>Прізвище</FormLabel>
            <FormControl>
              <Input v-bind="componentField" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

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
          {{ isSubmitting ? 'Завантаження...' : 'Зареєструватись' }}
        </Button>
      </form>

      <p class="mt-4 text-center text-sm">
        Вже є акаунт?
        <NuxtLink to="/auth/login" class="text-primary hover:underline">
          Увійти
        </NuxtLink>
      </p>
    </CardContent>
  </Card>
</template>
