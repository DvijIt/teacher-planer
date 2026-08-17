<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import ProfileDropdown from '~/components/layout/ProfileDropdown.vue'
import ModeToggle from '~/components/ModeToggle.vue'

const { breadcrumbs } = useBreadcrumbs()
</script>

<template>
  <header class="bg-card sticky top-0 z-50 border-b">
    <div class="mx-auto flex items-center justify-between gap-6 px-4 py-2 sm:px-6">
      <div class="flex items-center gap-4">
        <SidebarTrigger class="[&_svg]:!size-5" />
        <Separator orientation="vertical" class="hidden !h-4 sm:block" />
        <Breadcrumb class="hidden sm:block">
          <BreadcrumbList>
            <template v-for="(item, index) in breadcrumbs" :key="index">
              <BreadcrumbItem>
                <BreadcrumbLink v-if="item.href" as-child>
                  <NuxtLink :to="item.href">
                    {{ item.label }}
                  </NuxtLink>
                </BreadcrumbLink>
                <BreadcrumbPage v-else>
                  {{ item.label }}
                </BreadcrumbPage>
              </BreadcrumbItem>
              <BreadcrumbSeparator v-if="index < breadcrumbs.length - 1">
                <ChevronRight class="h-4 w-4" />
              </BreadcrumbSeparator>
            </template>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div class="flex items-center gap-1.5">
        <ModeToggle />
        <ProfileDropdown />
      </div>
    </div>
  </header>
</template>
