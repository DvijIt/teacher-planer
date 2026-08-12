<script setup lang="ts">
import {
  CalendarIcon,
  ClipboardListIcon,
  CreditCardIcon,
  LayoutDashboardIcon,
  UserIcon,
  UsersIcon,
} from '@lucide/vue';

const links = [
  { to: '/dashboard', label: 'Дашборд', icon: LayoutDashboardIcon },
  { to: '/groups', label: 'Групи', icon: UsersIcon },
  { to: '/students', label: 'Учні', icon: UserIcon },
  { to: '/schedule', label: 'Розклад', icon: CalendarIcon },
  { to: '/homework', label: 'Домашні завдання', icon: ClipboardListIcon },
  { to: '/billing', label: 'Підписка', icon: CreditCardIcon },
  { to: '/calendar-test', label: 'calendar-test', icon: CreditCardIcon },
  { to: '/calendar-full-vue', label: 'fullcalendar', icon: CreditCardIcon },
]
</script>

<template>
  <Sidebar>
    <SidebarHeader>
      <span class="px-2 text-lg font-semibold">Teacher Planner</span>
    </SidebarHeader>
    <SidebarContent>
      <SidebarGroup>
        <SidebarMenu>
          <SidebarMenuItem v-for="link in links" :key="link.to">
            <SidebarMenuButton as-child>
              <NuxtLink :to="link.to">
                <component :is="link.icon" />
                <span>{{ link.label }}</span>
              </NuxtLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroup>
    </SidebarContent>
  </Sidebar>
</template>
