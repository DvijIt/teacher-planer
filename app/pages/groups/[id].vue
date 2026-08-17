<script setup lang="ts">
import { Pencil } from '@lucide/vue'
import GroupForm from '~/components/groups/GroupForm.vue'
import GroupHomeworkTab from '~/components/groups/GroupHomeworkTab.vue'
import GroupScheduleTab from '~/components/groups/GroupScheduleTab.vue'
import GroupStudentsTab from '~/components/groups/GroupStudentsTab.vue'
import { useGroupDetailQuery } from '~/composables/queries/useGroupDetailQuery'

definePageMeta({ middleware: ['auth', 'subscription'] })

const route = useRoute()
const groupId = computed(() => route.params.id as string)

const { data: group, isLoading, isError, refetch } = useGroupDetailQuery(groupId)

useHead({ title: computed(() => group.value?.name ?? 'Група') })

const isFormOpen = ref(false)
const activeTab = ref('members')

function handleFormSuccess() {
  isFormOpen.value = false
  refetch()
}
</script>

<template>
  <div class="space-y-6">
    <LoadingState v-if="isLoading" text="Завантаження..." />
    <ErrorState v-else-if="isError || !group" retryable @retry="refetch" />

    <template v-else>
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-3">
          <div
            class="h-4 w-4 rounded-full flex-shrink-0"
            :style="{ backgroundColor: group.color }"
            :title="`Колір: ${group.color}`"
          />
          <div>
            <div class="flex items-center gap-2">
              <h1 class="text-2xl font-bold">
                {{ group.name }}
              </h1>
              <Badge :variant="group.is_archived ? 'secondary' : 'default'">
                {{ group.is_archived ? 'Архівна' : 'Активна' }}
              </Badge>
            </div>
            <p v-if="group.subject" class="text-sm text-muted-foreground">
              {{ group.subject }}
            </p>
          </div>
        </div>
        <Button variant="outline" @click="isFormOpen = true">
          <Pencil class="h-4 w-4 mr-2" />
          Редагувати
        </Button>
      </div>

      <p v-if="group.description" class="text-sm text-muted-foreground">
        {{ group.description }}
      </p>

      <Tabs v-model="activeTab" default-value="members">
        <TabsList>
          <TabsTrigger value="members">
            Учні
          </TabsTrigger>
          <TabsTrigger value="schedule">
            Розклад
          </TabsTrigger>
          <TabsTrigger value="homework">
            Домашні завдання
          </TabsTrigger>
        </TabsList>

        <TabsContent value="members">
          <GroupStudentsTab :group="group" />
        </TabsContent>

        <TabsContent value="schedule">
          <GroupScheduleTab :group-id="group.id" />
        </TabsContent>

        <TabsContent value="homework">
          <GroupHomeworkTab :group-id="group.id" />
        </TabsContent>
      </Tabs>

      <GroupForm
        v-model:open="isFormOpen"
        :group="group"
        @success="handleFormSuccess"
      />
    </template>
  </div>
</template>
