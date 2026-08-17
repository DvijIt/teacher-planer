<script setup lang="ts">
import { CreditCardIcon, LogOutIcon, UserIcon } from '@lucide/vue'

defineProps<{
  defaultOpen?: boolean
  align?: 'start' | 'end'
}>()

const { teacher } = useProfile()
const { logout } = useLogout()

const fullname = computed(() => `${teacher.value?.first_name ?? ''} ${teacher.value?.last_name ?? ''}`.trim())
const initials = computed(() => `${teacher.value?.first_name?.charAt(0) ?? ''}${teacher.value?.last_name?.charAt(0) ?? ''}`)
</script>

<template>
  <DropdownMenu :default-open>
    <DropdownMenuTrigger as-child>
      <Avatar class="size-10">
        <AvatarFallback>{{ initials }}</AvatarFallback>
      </Avatar>
    </DropdownMenuTrigger>
    <DropdownMenuContent class="w-72" :align="align || 'end'">
      <DropdownMenuLabel class="flex items-center gap-4 px-4 py-2.5 font-normal">
        <Avatar class="size-10">
          <AvatarFallback>{{ initials }}</AvatarFallback>
        </Avatar>
        <div class="flex flex-1 flex-col items-start">
          <span class="text-foreground text-lg font-semibold">{{ fullname }}</span>
          <span class="text-muted-foreground text-base">{{ teacher?.email }}</span>
        </div>
      </DropdownMenuLabel>

      <DropdownMenuSeparator />

      <DropdownMenuGroup>
        <DropdownMenuItem class="px-4 py-2.5 text-base" @click="navigateTo('/settings')">
          <UserIcon class="text-foreground size-5" />
          <span>Мій профіль</span>
        </DropdownMenuItem>
        <DropdownMenuItem class="px-4 py-2.5 text-base" @click="navigateTo('/billing')">
          <CreditCardIcon class="text-foreground size-5" />
          <span>Підписка</span>
        </DropdownMenuItem>
      </DropdownMenuGroup>

      <DropdownMenuSeparator />

      <DropdownMenuItem variant="destructive" class="px-4 py-2.5 text-base" @click="logout">
        <LogOutIcon class="size-5" />
        <span>Вийти</span>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
