<script setup lang="ts">
import { ref } from 'vue'
import LessonCalendar from '~/components/schedule/LessonCalendar.vue'

definePageMeta({ middleware: ['subscription'] })
useHead({ title: 'Розклад' })

const filterGroupId = ref('')
const filterStudentId = ref('')

const groups = useGroupsQuery(ref({}))
const students = useStudentsQuery(ref({ limit: 200 }))
</script>

<template>
  <div class="space-y-6">
    <h1 class="text-3xl font-bold">
      Розклад
    </h1>

    <div class="flex gap-4">
      <div class="flex-1">
        <label class="mb-1 block text-sm font-medium">Група</label>
        <select
          v-model="filterGroupId"
          class="w-full rounded-md border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800"
        >
          <option value="">
            Всі групи
          </option>
          <option v-for="group in groups.data.value ?? []" :key="group.id" :value="group.id">
            {{ group.name }}
          </option>
        </select>
      </div>
      <div class="flex-1">
        <label class="mb-1 block text-sm font-medium">Учень</label>
        <select
          v-model="filterStudentId"
          class="w-full rounded-md border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800"
        >
          <option value="">
            Всі учні
          </option>
          <option
            v-for="student in students.data.value?.data ?? []"
            :key="student.id"
            :value="student.id"
          >
            {{ student.first_name }} {{ student.last_name }}
          </option>
        </select>
      </div>
    </div>

    <LessonCalendar
      :group-id="filterGroupId || undefined"
      :student-id="filterStudentId || undefined"
      locale="uk-UA"
    />
  </div>
</template>
