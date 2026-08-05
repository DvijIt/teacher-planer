<script setup lang="ts">
import { toTypedSchema } from '@vee-validate/zod'
import { useForm } from 'vee-validate'
import { toast } from 'vue-sonner'
import { useRegister } from '~/composables/auth/useRegister'
import { registerSchema, type RegisterFormData } from '~~/types/forms'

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
  } catch (error: any) {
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


      <form @submit="onSubmit" class="space-y-4">
        <FormField name="first_name" v-slot="{ componentField }">
          <FormItem>
            <FormLabel>Ім'я</FormLabel>
            <FormControl>
              <Input v-bind="componentField" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField name="last_name" v-slot="{ componentField }">
          <FormItem>
            <FormLabel>Прізвище</FormLabel>
            <FormControl>
              <Input v-bind="componentField" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField name="email" v-slot="{ componentField }">
          <FormItem>
            <FormLabel>Email</FormLabel>
            <FormControl>
              <Input type="email" v-bind="componentField" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField name="password" v-slot="{ componentField }">
          <FormItem>
            <FormLabel>Пароль</FormLabel>
            <FormControl>
              <Input type="password" v-bind="componentField" />
            </FormControl>
            <FormMessage />
          </FormItem>
        </FormField>

        <FormField name="confirm_password" v-slot="{ componentField }">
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