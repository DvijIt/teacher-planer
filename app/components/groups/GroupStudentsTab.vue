<script setup lang="ts">
import type { GroupMember, GroupWithMembers } from '~~/types'
import { Minus, Plus, Trash2, UserPlus } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { useAddStudentToGroupMutation } from '~/composables/mutations/useAddStudentToGroupMutation'
import { useRemoveStudentFromGroupMutation } from '~/composables/mutations/useRemoveStudentFromGroupMutation'
import { useUpdateGroupStudentBalanceMutation } from '~/composables/mutations/useUpdateGroupStudentBalanceMutation'
import { useStudentsQuery } from '~/composables/queries/useStudentsQuery'
import { useConfirm } from '~/composables/shared/useConfirm'

const props = defineProps<{
  group: GroupWithMembers
}>()

const activeMembers = computed<GroupMember[]>(() =>
  (props.group.members ?? []).filter(member => member.is_active),
)

// --- Balance editing ---
const { mutate: updateBalance, isPending: isBalancePending } = useUpdateGroupStudentBalanceMutation()

function changeBalance(member: GroupMember, delta: number) {
  updateBalance(
    { group_id: props.group.id, student_id: member.student_id, balance: member.lessons_balance + delta },
    { onError: (error: any) => toast.error(error.message || 'Помилка оновлення балансу') },
  )
}

function onBalanceInputChange(member: GroupMember, event: Event) {
  const raw = (event.target as HTMLInputElement).value
  if (raw.trim() === '')
    return

  const value = Number(raw)
  if (Number.isNaN(value))
    return

  updateBalance(
    { group_id: props.group.id, student_id: member.student_id, balance: value },
    { onError: (error: any) => toast.error(error.message || 'Помилка оновлення балансу') },
  )
}

// --- Remove member ---
const { confirm } = useConfirm()
const { mutate: removeStudent } = useRemoveStudentFromGroupMutation()

async function handleRemove(member: GroupMember) {
  const ok = await confirm({
    title: 'Видалити учня з групи?',
    description: `${member.student.first_name} ${member.student.last_name} буде видалений(а) з групи "${props.group.name}".`,
    variant: 'destructive',
  })
  if (!ok)
    return

  removeStudent(
    { group_id: props.group.id, student_id: member.student_id },
    {
      onSuccess: () => toast.success('Учня видалено з групи'),
      onError: (error: any) => toast.error(error.message || 'Помилка видалення учня'),
    },
  )
}

// --- Add member ---
const isAddDialogOpen = ref(false)
const selectedStudentId = ref('')

const studentsParams = ref({ limit: 200, include_archived: false })
const { data: studentsData } = useStudentsQuery(studentsParams)

const activeMemberIds = computed(() => new Set(activeMembers.value.map(member => member.student_id)))

const availableStudents = computed(() =>
  (studentsData.value?.data ?? []).filter(student => !activeMemberIds.value.has(student.id)),
)

const { mutate: addStudent, isPending: isAdding } = useAddStudentToGroupMutation()

function openAddDialog() {
  selectedStudentId.value = ''
  isAddDialogOpen.value = true
}

function handleAddStudent() {
  if (!selectedStudentId.value)
    return

  addStudent(
    { group_id: props.group.id, student_id: selectedStudentId.value, lessons_balance: 0 },
    {
      onSuccess: () => {
        toast.success('Учня додано до групи')
        isAddDialogOpen.value = false
      },
      onError: (error: any) => toast.error(error.message || 'Помилка додавання учня'),
    },
  )
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <p class="text-sm text-muted-foreground">
        Учасників: {{ activeMembers.length }}
      </p>
      <Button size="sm" @click="openAddDialog">
        <UserPlus class="h-4 w-4 mr-2" />
        Додати учня
      </Button>
    </div>

    <EmptyState
      v-if="!activeMembers.length"
      title="У групі ще немає учнів"
      description="Додайте першого учня до цієї групи"
    />

    <div v-else class="rounded-lg border overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Ім'я</TableHead>
            <TableHead>Контакти</TableHead>
            <TableHead>Баланс занять</TableHead>
            <TableHead class="text-right">
              Дії
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="member in activeMembers" :key="member.id">
            <TableCell class="font-medium">
              <NuxtLink :to="`/students/${member.student_id}`" class="hover:underline">
                {{ member.student.first_name }} {{ member.student.last_name }}
              </NuxtLink>
            </TableCell>
            <TableCell class="text-sm text-muted-foreground">
              {{ member.student.phone || member.student.email || '—' }}
            </TableCell>
            <TableCell>
              <div class="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  class="h-7 w-7"
                  :disabled="isBalancePending"
                  @click="changeBalance(member, -1)"
                >
                  <Minus class="h-3 w-3" />
                </Button>
                <Input
                  type="number"
                  :model-value="member.lessons_balance"
                  class="h-7 w-16 text-center px-1"
                  :class="member.lessons_balance <= 0 && 'text-destructive font-medium'"
                  :disabled="isBalancePending"
                  @change="onBalanceInputChange(member, $event)"
                />
                <Button
                  variant="outline"
                  size="icon"
                  class="h-7 w-7"
                  :disabled="isBalancePending"
                  @click="changeBalance(member, 1)"
                >
                  <Plus class="h-3 w-3" />
                </Button>
              </div>
            </TableCell>
            <TableCell class="text-right">
              <Button
                variant="ghost"
                size="icon"
                class="h-8 w-8 text-destructive hover:text-destructive"
                title="Видалити з групи"
                @click="handleRemove(member)"
              >
                <Trash2 class="h-4 w-4" />
              </Button>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>

    <Dialog v-model:open="isAddDialogOpen">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Додати учня до групи</DialogTitle>
        </DialogHeader>

        <p v-if="!availableStudents.length" class="text-sm text-muted-foreground py-2">
          Усі активні учні вже додані до цієї групи.
        </p>
        <Select v-else v-model="selectedStudentId">
          <SelectTrigger class="w-full">
            <SelectValue placeholder="Оберіть учня" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="student in availableStudents" :key="student.id" :value="student.id">
              {{ student.first_name }} {{ student.last_name }}
            </SelectItem>
          </SelectContent>
        </Select>

        <DialogFooter>
          <Button :disabled="!selectedStudentId || isAdding" @click="handleAddStudent">
            {{ isAdding ? 'Додавання...' : 'Додати' }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>
