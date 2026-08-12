<script setup lang="ts">
import AppSidebar from '~/components/layout/AppSidebar.vue';
import ProfileSidebarProvider from '~/components/layout/ProfileSidebarProvider.vue';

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
