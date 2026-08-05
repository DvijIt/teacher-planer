<script setup lang="ts">
import { Toaster } from '@/components/ui/sonner';
import 'vue-sonner/style.css';
import ConfirmDialogProvider from '~/components/shared/ConfirmDialogProvider.vue';

useHead({
  title: 'Teacher Planner',
})
</script>

<template>
  <div class="flex min-h-dvh w-full">
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <Toaster />
    <ConfirmDialogProvider />
  </div>
</template>
