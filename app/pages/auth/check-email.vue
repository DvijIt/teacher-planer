<script setup lang="ts">
definePageMeta({
  layout: 'auth',
})

useHead({
  title: 'Перевірка email',
})

const route = useRoute()
const emailType = computed(() => {
  // Визначити тип на основі query params або route state
  return route.query.type || 'confirmation'
})

const isConfirmation = computed(() => emailType.value === 'confirmation')
const isPasswordReset = computed(() => emailType.value === 'reset')
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>{{ isPasswordReset ? 'Перевірте ваш email' : 'Підтвердіть ваш email' }}</CardTitle>
    </CardHeader>
    <CardContent>
      <div class="text-center space-y-4">
        <div class="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
          <svg class="w-8 h-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        </div>

        <div class="space-y-2">
          <h2 class="text-xl font-semibold">
            {{ isPasswordReset ? 'Лист для відновлення паролю надіслано' : 'Лист з підтвердженням надіслано' }}
          </h2>

          <p class="text-muted-foreground">
            <template v-if="isPasswordReset">
              Перевірте ваш email та натисніть на посилання в листі для відновлення паролю.
            </template>
            <template v-else>
              Перевірте ваш email та натисніть на посилання в листі для підтвердження реєстрації.
            </template>
          </p>

          <p class="text-sm text-muted-foreground">
            Посилання дійсне протягом 1 години.
          </p>
        </div>

        <div class="pt-4 space-y-2">
          <p class="text-sm text-muted-foreground">
            Не отримали лист?
          </p>
          <Button variant="outline" @click="$router.back()">
            Надіслати знову
          </Button>
        </div>

        <div class="pt-4 border-t">
          <NuxtLink to="/auth/login" class="text-sm text-primary hover:underline">
            Повернутись до входу
          </NuxtLink>
        </div>
      </div>
    </CardContent>
  </Card>
</template>