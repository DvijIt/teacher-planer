<script setup lang="ts">
import ProfileSidebarProvider from '~/components/layout/ProfileSidebarProvider.vue'
import AppSidebar from '~/components/layout/AppSidebar.vue'

useHead({
  title: 'Teacher Planner',
})
</script>

<template>
  <ProfileSidebarProvider>
    <template #app-sidebar>
      <AppSidebar />
    </template>
    <slot />
  </ProfileSidebarProvider>
</template>
