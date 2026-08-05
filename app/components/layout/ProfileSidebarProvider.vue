<script setup lang="ts">
import ProfileSiteHeader from './ProfileSiteHeader.vue';
</script>

<template>
  <SidebarProvider>
    <slot name="app-sidebar" />

    <SidebarInset>
      <ProfileSiteHeader />
      <ScrollArea class="h-[calc(100vh-64px)]">
        <div class="mx-auto size-full flex-1 px-4 py-6 sm:px-6">
          <slot />
        </div>
      </ScrollArea>
    </SidebarInset>

  </SidebarProvider>
</template>