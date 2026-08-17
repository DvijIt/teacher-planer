<script setup lang="ts">
import { Pencil } from '@lucide/vue'
import StudentBalanceEditor from '~/components/students/StudentBalanceEditor.vue'
import StudentForm from '~/components/students/StudentForm.vue'
import { useStudentDetailQuery } from '~/composables/queries/useStudentDetailQuery'

definePageMeta({ middleware: ['auth', 'subscription'] })

const route = useRoute()
const studentId = computed(() => route.params.id as string)

const { data: student, isLoading, isError, refetch } = useStudentDetailQuery(studentId)

useHead({ title: computed(() => student.value ? `${student.value.first_name} ${student.value.last_name}` : 'Учень') })

const isFormOpen = ref(false)
</script>

<template>
  <div class="space-y-6">
    <LoadingState v-if="isLoading" text="Завантаження..." />
    <ErrorState v-else-if="isError || !student" retryable @retry="refetch" />

    <template v-else>
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold">
            {{ student.first_name }} {{ student.last_name }}
          </h1>
          <Badge :variant="student.is_archived ? 'secondary' : 'default'" class="mt-1">
            {{ student.is_archived ? 'Архівний' : 'Активний' }}
          </Badge>
        </div>
        <Button variant="outline" @click="isFormOpen = true">
          <Pencil class="h-4 w-4 mr-2" />
          Редагувати
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Контакти</CardTitle>
        </CardHeader>
        <CardContent class="space-y-2 text-sm">
          <div><span class="text-muted-foreground">Телефон:</span> {{ student.phone || '—' }}</div>
          <div><span class="text-muted-foreground">Email:</span> {{ student.email || '—' }}</div>
          <div><span class="text-muted-foreground">Контакт батьків:</span> {{ student.parent_contact || '—' }}</div>
          <div v-if="student.notes">
            <span class="text-muted-foreground">Примітки:</span> {{ student.notes }}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Індивідуальні заняття</CardTitle>
        </CardHeader>
        <CardContent>
          <p class="text-sm text-muted-foreground mb-2">
            Баланс занять поза групою:
          </p>
          <StudentBalanceEditor
            :balance="student.individual_lessons_balance"
            :target="{ studentId: student.id }"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Групи</CardTitle>
        </CardHeader>
        <CardContent>
          <div v-if="!student.groups.filter((g) => g.is_active).length" class="text-sm text-muted-foreground">
            Учень не входить до жодної групи
          </div>
          <div v-else class="flex flex-wrap gap-2">
            <NuxtLink
              v-for="membership in student.groups.filter((g) => g.is_active)"
              :key="membership.id"
              :to="`/groups/${membership.group.id}`"
            >
              <Badge variant="outline">
                {{ membership.group.name }}
              </Badge>
            </NuxtLink>
          </div>
        </CardContent>
      </Card>
    </template>

    <StudentForm
      v-if="student"
      v-model:open="isFormOpen"
      :student="student"
    />
  </div>
</template>
