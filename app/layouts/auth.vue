<script setup lang="ts">
import ModeToggle from '../components/ModeToggle.vue'
</script>

<template>
  <div class="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
    <div class="w-full max-w-sm">
      <ModeToggle />
      <img
        src="/logo.png"
        alt="logo"
        width="240"
        class="mb-4 mx-auto"
      >
      <slot />
    </div>
  </div>
</template>
