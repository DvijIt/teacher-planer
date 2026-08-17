<script setup lang="ts">
import { SearchIcon } from '@lucide/vue'

const modelValue = defineModel<string>('modelValue')
</script>

<template>
  <div class="w-full max-w-xs space-y-2">
    <Label>Search input with loader</Label>
    <div class="relative">
      <div
        class="text-muted-foreground pointer-events-none absolute inset-y-0 left-0 flex items-center justify-center pl-3 peer-disabled:opacity-50"
      >
        <SearchIcon class="size-4" />
        <span class="sr-only">Search</span>
      </div>
      <Input
        v-model="modelValue"
        placeholder="Search..."
        type="search"
        class="peer px-9 [&::-webkit-search-cancel-button]:appearance-none
      [&::-webkit-search-decoration]:appearance-none [&::-webkit-search-results-button]:appearance-none
      [&::-webkit-search-results-decoration]:appearance-none"
      />
      <div
        class="pointer-events-none absolute inset-y-0 right-0 flex items-center justify-center pr-3 peer-disabled:opacity-50"
      >
        <kbd
          class="text-muted-foreground bg-accent inline-flex h-5 max-h-full items-center rounded border px-1 font-[inherit] text-[0.625rem] font-medium"
        >
          ⌘k
        </kbd>
      </div>
    </div>
  </div>
</template>
