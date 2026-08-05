# Foundation Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Strip the codebase down to a clean, type-consistent baseline that matches
the new Teacher Planner domain (`specs/architecture.md`), so later feature plans
(Groups/Students, Schedule, Homework, Billing) can build on solid ground instead of
fighting stale marketplace code.

**Architecture:** Delete all code specific to the old two-role marketplace product
(student cabinet, materials, notifications, per-teacher WayForPay, homework
grading/submissions). Replace the Supabase schema and generated types with the new
single-role domain from `specs/01-database-schema.md` / `specs/02-type-definitions.md`.
Rewrite the auth composables to drop the `role` concept and gate on subscription
status instead. Add minimal placeholder pages for the new flat routes so the app
boots and every route resolves; real feature UI comes in subsequent plans.

**Tech Stack:** Nuxt 4, `@nuxtjs/supabase` (Auth + Postgres only), `@peterbud/nuxt-query`,
shadcn-nuxt/reka-ui, Tailwind, VeeValidate + Zod, `date-fns`. No new dependencies.

## Global Constraints

- No new npm dependencies. Only removals: `@nuxt/image`, `nuxt-icons`,
  `@tabler/icons-vue`, `vue-input-otp`.
- No Supabase Realtime, Storage, or Edge Functions usage anywhere in this plan.
- Routes are flat: `/dashboard`, `/groups`, `/students`, `/schedule`, `/homework`,
  `/billing`, `/settings` — never `/teacher/*` or `/student/*`.
- Follow the codebase's existing composable pattern: one composable per action
  (`useLogin`, `useLogout`, `useRegister`, `usePasswordReset`, `useProfile`), all
  using `useMutation`/`useQuery` from `@peterbud/nuxt-query` — not a single merged
  `useAuth()`. (This plan follows the code as it exists, not the earlier sketch in
  `specs/03-authentication-flow.md`; that doc's single-`useAuth` example is
  illustrative, not binding.)
- `teacher_id = auth.uid()` is the RLS pattern everywhere — no second role, no
  `profiles` table.
- All Ukrainian user-facing strings stay in Ukrainian, matching existing pages.

---

### Task 1: Delete obsolete application code

**Files:**
- Delete: `app/pages/student/dashboard.vue`
- Delete: `app/pages/student/homework/[id].vue`
- Delete: `app/pages/student/homework/index.vue`
- Delete: `app/pages/student/materials/index.vue`
- Delete: `app/pages/student/notifications/index.vue`
- Delete: `app/pages/student/payments/index.vue`
- Delete: `app/pages/student/schedule/index.vue`
- Delete: `app/pages/teacher/dashboard.vue`
- Delete: `app/pages/teacher/groups/[id].vue`
- Delete: `app/pages/teacher/groups/index.vue`
- Delete: `app/pages/teacher/homework/[id].vue`
- Delete: `app/pages/teacher/homework/index.vue`
- Delete: `app/pages/teacher/materials/index.vue`
- Delete: `app/pages/teacher/notifications/index.vue`
- Delete: `app/pages/teacher/payments/index.vue`
- Delete: `app/pages/teacher/schedule/index.vue`
- Delete: `app/pages/teacher/students/[id].vue`
- Delete: `app/pages/teacher/students/index.vue`
- Delete: `app/pages/payment/result.vue`
- Delete: `app/layouts/teacher.vue`
- Delete: `app/layouts/student.vue`
- Delete: `app/middleware/teacher.ts`
- Delete: `app/middleware/student.ts`
- Delete: `app/components/student/` (entire directory: `layout/ProfileNavigationMain.vue`, `layout/ProfileSidebar.vue`)
- Delete: `app/components/teacher/` (entire directory: `groups/CreateGroupModal.vue`, `groups/RowActions.vue`, `homework/CreateHomeworkModal.vue`, `layout/ProfileNavigationMain.vue`, `layout/ProfileSidebar.vue`, `materials/UploadMaterialModal.vue`, `schedule/ScheduleDetailModal.vue`, `schedule/ScheduleFormModal.vue`, `students/AddStudentModal.vue`)
- Delete: `app/components/NotificationBell.vue`
- Delete: `app/components/PaymentButton.vue`
- Delete: `app/components/ui/input-otp/` (entire directory)
- Delete: `app/composables/queries/student/` (entire directory)
- Delete: `app/composables/queries/teacher/` (entire directory)
- Delete: `app/composables/mutations/student/` (entire directory)
- Delete: `app/composables/mutations/teacher/` (entire directory)
- Delete: `app/composables/realtime/` (entire directory)
- Delete: `app/composables/shared/useFileUpload.ts`
- Delete: `app/composables/shared/usePayment.ts`
- Delete: `server/api/payments/` (entire directory: `create.post.ts`, `verify.post.ts`, `webhook.post.ts`)
- Delete: `supabase/migrations/20250109000001_extensions_and_enums.sql`
- Delete: `supabase/migrations/20250109000002_tables.sql`
- Delete: `supabase/migrations/20250109000003_triggers_and_functions.sql`
- Delete: `supabase/migrations/20250109000004_rls_policies.sql`
- Delete: `supabase/migrations/20250109000005_storage.sql`

**Interfaces:** None — pure deletion. Nothing in the files kept after this task
imports from any of the deleted paths (verified by the file reads that grounded
this plan: `ProfileDropdown.vue`, `ProfileSiteHeader.vue`, `useBreadcrumbs.ts`,
`useProfile.ts`, `useLogin.ts` are the only consumers of the deleted pieces, and
Task 5/6 rewrite all of them in this same plan).

- [ ] **Step 1: Delete all files/directories listed above**

```bash
cd /Users/andrey/VSCodeProjects/teacher-planer

rm -rf app/pages/student app/pages/teacher app/pages/payment
rm -rf app/layouts/teacher.vue app/layouts/student.vue
rm -f app/middleware/teacher.ts app/middleware/student.ts
rm -rf app/components/student app/components/teacher
rm -f app/components/NotificationBell.vue app/components/PaymentButton.vue
rm -rf app/components/ui/input-otp
rm -rf app/composables/queries/student app/composables/queries/teacher
rm -rf app/composables/mutations/student app/composables/mutations/teacher
rm -rf app/composables/realtime
rm -f app/composables/shared/useFileUpload.ts app/composables/shared/usePayment.ts
rm -rf server/api/payments
rm -f supabase/migrations/20250109000001_extensions_and_enums.sql \
      supabase/migrations/20250109000002_tables.sql \
      supabase/migrations/20250109000003_triggers_and_functions.sql \
      supabase/migrations/20250109000004_rls_policies.sql \
      supabase/migrations/20250109000005_storage.sql
```

- [ ] **Step 2: Verify nothing references the deleted paths**

Run: `grep -rl "components/teacher\|components/student\|composables/queries/teacher\|composables/queries/student\|composables/mutations/teacher\|composables/mutations/student\|useFileUpload\|usePayment\|NotificationBell\|PaymentButton\|realtime/useNotificationsRealtime" app server 2>/dev/null`

Expected: no output (empty).

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "chore: remove marketplace-era student cabinet, materials, notifications, and payment code"
```

---

### Task 2: Rewrite Supabase migrations for the new domain

**Files:**
- Create: `supabase/migrations/001_extensions_and_enums.sql`
- Create: `supabase/migrations/002_tables.sql`
- Create: `supabase/migrations/003_triggers_and_functions.sql`
- Create: `supabase/migrations/004_rls_policies.sql`
- Modify: `supabase/config.toml:5` (`project_id`)

**Interfaces:**
- Produces: tables `teachers`, `subscriptions`, `subscription_payments`, `students`,
  `groups`, `group_students`, `lessons`, `homework`, `homework_statuses` with the
  exact columns listed below — Task 3 (types) and every later plan depend on these
  exact names.

- [ ] **Step 1: Create `supabase/migrations/001_extensions_and_enums.sql`**

```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

CREATE TYPE subscription_plan AS ENUM ('monthly', 'yearly');
CREATE TYPE subscription_status AS ENUM ('active', 'expired', 'canceled');
CREATE TYPE subscription_payment_status AS ENUM ('pending', 'completed', 'failed');

CREATE TYPE lesson_recurrence AS ENUM ('none', 'daily', 'weekly', 'biweekly', 'monthly');

CREATE TYPE homework_status AS ENUM ('not_done', 'in_progress', 'done', 'needs_review');
```

- [ ] **Step 2: Create `supabase/migrations/002_tables.sql`**

```sql
-- Teachers (1:1 with auth.users, единственная роль)
CREATE TABLE public.teachers (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,

  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  phone VARCHAR(20),

  timezone VARCHAR(50) DEFAULT 'Europe/Kyiv',
  locale VARCHAR(10) DEFAULT 'uk',

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Subscriptions (SaaS billing)
CREATE TABLE public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL UNIQUE REFERENCES public.teachers(id) ON DELETE CASCADE,

  plan subscription_plan NOT NULL DEFAULT 'monthly',
  status subscription_status NOT NULL DEFAULT 'expired',

  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,

  wayforpay_order_reference VARCHAR(100),

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_subscriptions_teacher ON public.subscriptions(teacher_id);
CREATE INDEX idx_subscriptions_status ON public.subscriptions(status);

-- Subscription payments (ledger)
CREATE TABLE public.subscription_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  subscription_id UUID NOT NULL REFERENCES public.subscriptions(id) ON DELETE CASCADE,

  plan subscription_plan NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'UAH',

  wayforpay_order_reference VARCHAR(100) UNIQUE,
  wayforpay_transaction_status VARCHAR(50),
  wayforpay_response JSONB,

  status subscription_payment_status DEFAULT 'pending',
  paid_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sub_payments_teacher ON public.subscription_payments(teacher_id);
CREATE INDEX idx_sub_payments_wayforpay ON public.subscription_payments(wayforpay_order_reference);

-- Students (NOT auth.users)
CREATE TABLE public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,

  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  phone VARCHAR(20),
  email VARCHAR(255),
  parent_contact VARCHAR(255),

  notes TEXT,

  individual_lessons_balance INTEGER DEFAULT 0,

  is_archived BOOLEAN DEFAULT false,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_students_teacher ON public.students(teacher_id);
CREATE INDEX idx_students_archived ON public.students(is_archived) WHERE is_archived = false;
CREATE INDEX idx_students_name_trgm ON public.students USING GIN ((first_name || ' ' || last_name) gin_trgm_ops);

-- Groups
CREATE TABLE public.groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,

  name VARCHAR(200) NOT NULL,
  subject VARCHAR(100),
  description TEXT,
  color VARCHAR(7) DEFAULT '#6366F1',

  is_archived BOOLEAN DEFAULT false,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_groups_teacher ON public.groups(teacher_id);
CREATE INDEX idx_groups_archived ON public.groups(is_archived) WHERE is_archived = false;

-- Group students (M:N)
CREATE TABLE public.group_students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,

  joined_at TIMESTAMPTZ DEFAULT NOW(),
  left_at TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT true,

  lessons_balance INTEGER DEFAULT 0,

  UNIQUE(group_id, student_id)
);

CREATE INDEX idx_group_students_group ON public.group_students(group_id);
CREATE INDEX idx_group_students_student ON public.group_students(student_id);
CREATE INDEX idx_group_students_active ON public.group_students(is_active) WHERE is_active = true;

-- Lessons (schedule — group and individual in one table)
CREATE TABLE public.lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,

  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  student_id UUID REFERENCES public.students(id) ON DELETE CASCADE,

  title VARCHAR(300),

  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,

  location TEXT,
  is_online BOOLEAN DEFAULT true,

  recurrence lesson_recurrence DEFAULT 'none',
  recurrence_end_date DATE,
  parent_lesson_id UUID REFERENCES public.lessons(id) ON DELETE CASCADE,

  is_cancelled BOOLEAN DEFAULT false,
  cancelled_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  CONSTRAINT lesson_target CHECK (
    (group_id IS NOT NULL AND student_id IS NULL) OR
    (group_id IS NULL AND student_id IS NOT NULL)
  ),
  CONSTRAINT lesson_time_valid CHECK (end_time > start_time)
);

CREATE INDEX idx_lessons_teacher ON public.lessons(teacher_id);
CREATE INDEX idx_lessons_group ON public.lessons(group_id);
CREATE INDEX idx_lessons_student ON public.lessons(student_id);
CREATE INDEX idx_lessons_time ON public.lessons(start_time);
CREATE INDEX idx_lessons_range ON public.lessons USING GIST (tstzrange(start_time, end_time));

-- Homework
CREATE TABLE public.homework (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,

  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  student_id UUID REFERENCES public.students(id) ON DELETE CASCADE,

  title VARCHAR(300) NOT NULL,
  description TEXT,
  due_date TIMESTAMPTZ,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  CONSTRAINT homework_target CHECK (
    (group_id IS NOT NULL AND student_id IS NULL) OR
    (group_id IS NULL AND student_id IS NOT NULL)
  )
);

CREATE INDEX idx_homework_teacher ON public.homework(teacher_id);
CREATE INDEX idx_homework_group ON public.homework(group_id);
CREATE INDEX idx_homework_student ON public.homework(student_id);
CREATE INDEX idx_homework_due ON public.homework(due_date);

-- Homework statuses (one row per student, always — even for individual homework)
CREATE TABLE public.homework_statuses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  homework_id UUID NOT NULL REFERENCES public.homework(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,

  status homework_status NOT NULL DEFAULT 'not_done',
  note TEXT,

  updated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(homework_id, student_id)
);

CREATE INDEX idx_homework_statuses_homework ON public.homework_statuses(homework_id);
CREATE INDEX idx_homework_statuses_student ON public.homework_statuses(student_id);
```

- [ ] **Step 3: Create `supabase/migrations/003_triggers_and_functions.sql`**

```sql
-- Auto-create teacher + empty subscription on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.teachers (id, email, first_name, last_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'last_name', '')
  );

  INSERT INTO public.subscriptions (teacher_id, status)
  VALUES (NEW.id, 'expired');

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- updated_at maintenance
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_teachers_updated_at
  BEFORE UPDATE ON public.teachers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER update_subscriptions_updated_at
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER update_students_updated_at
  BEFORE UPDATE ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER update_groups_updated_at
  BEFORE UPDATE ON public.groups
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER update_lessons_updated_at
  BEFORE UPDATE ON public.lessons
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER update_homework_updated_at
  BEFORE UPDATE ON public.homework
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER update_homework_statuses_updated_at
  BEFORE UPDATE ON public.homework_statuses
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Auto-generate homework_statuses when homework is created
CREATE OR REPLACE FUNCTION public.create_homework_statuses_for_group()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.group_id IS NOT NULL THEN
    INSERT INTO public.homework_statuses (homework_id, student_id, status)
    SELECT NEW.id, gs.student_id, 'not_done'
    FROM public.group_students gs
    WHERE gs.group_id = NEW.group_id AND gs.is_active = true;
  ELSIF NEW.student_id IS NOT NULL THEN
    INSERT INTO public.homework_statuses (homework_id, student_id, status)
    VALUES (NEW.id, NEW.student_id, 'not_done');
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_homework_statuses_on_insert
  AFTER INSERT ON public.homework
  FOR EACH ROW EXECUTE FUNCTION public.create_homework_statuses_for_group();
```

- [ ] **Step 4: Create `supabase/migrations/004_rls_policies.sql`**

```sql
ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework_statuses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Teachers can read own record"
  ON public.teachers FOR SELECT USING (id = auth.uid());

CREATE POLICY "Teachers can update own record"
  ON public.teachers FOR UPDATE USING (id = auth.uid());

CREATE POLICY "Teachers can read own subscription"
  ON public.subscriptions FOR SELECT USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can read own subscription payments"
  ON public.subscription_payments FOR SELECT USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can manage own students"
  ON public.students FOR ALL USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can manage own groups"
  ON public.groups FOR ALL USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can manage own group_students"
  ON public.group_students FOR ALL
  USING (
    group_id IN (SELECT id FROM public.groups WHERE teacher_id = auth.uid())
  );

CREATE POLICY "Teachers can manage own lessons"
  ON public.lessons FOR ALL USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can manage own homework"
  ON public.homework FOR ALL USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can manage own homework statuses"
  ON public.homework_statuses FOR ALL
  USING (
    homework_id IN (SELECT id FROM public.homework WHERE teacher_id = auth.uid())
  );
```

- [ ] **Step 5: Rename the local Supabase project id**

In `supabase/config.toml`, change line 5:

```toml
project_id = "teacher-planer"
```

- [ ] **Step 6: Apply migrations locally and verify the schema**

Run:
```bash
npm run supabase:start
npm run db:push:local
```

Then verify:
```bash
npx supabase db diff --local
```

Expected: "No schema changes found" (confirms the migrations applied cleanly and
match what's now on disk). If `supabase:start` fails because Docker isn't running
on this machine, note that in the task result and continue — Task 8 will re-run
this verification.

- [ ] **Step 7: Commit**

```bash
git add supabase/
git commit -m "feat: replace database schema with Teacher Planner domain model"
```

---

### Task 3: Rewrite the TypeScript type layer

**Files:**
- Create: `types/enums.ts`
- Create: `types/domain.ts`
- Create: `types/extended.ts`
- Modify: `types/api.ts`
- Modify: `types/forms.ts`
- Modify: `types/index.ts`
- Regenerate: `types/supabase.ts` (via CLI, see Step 1)

**Interfaces:**
- Consumes: the table/enum names from Task 2.
- Produces: `Teacher`, `Subscription`, `SubscriptionPayment`, `Student`, `Group`,
  `GroupStudent`, `Lesson`, `Homework`, `HomeworkStatusRow` (domain row types),
  `SubscriptionPlan`, `SubscriptionStatus`, `HomeworkStatus`, `LessonRecurrence`
  (enum types) — every later plan imports these from `~~/types`.

- [ ] **Step 1: Regenerate `types/supabase.ts` from the migrated schema**

Run (requires local Supabase running from Task 2 Step 6):
```bash
npm run db:types
```

If local Supabase isn't available in this environment, skip this step here and
re-run it as part of Task 8 Step 1 — the hand-written files below only depend on
the *shape* of `Database`, not on the generated file existing yet, so the plan can
proceed.

- [ ] **Step 2: Replace `types/enums.ts`**

```typescript
export type SubscriptionPlan = 'monthly' | 'yearly'
export type SubscriptionStatus = 'active' | 'expired' | 'canceled'
export type SubscriptionPaymentStatus = 'pending' | 'completed' | 'failed'

export type LessonRecurrence = 'none' | 'daily' | 'weekly' | 'biweekly' | 'monthly'

export type HomeworkStatus = 'not_done' | 'in_progress' | 'done' | 'needs_review'
```

- [ ] **Step 3: Replace `types/domain.ts`**

```typescript
import type { Database } from './supabase'

export type Teacher = Database['public']['Tables']['teachers']['Row']
export type Subscription = Database['public']['Tables']['subscriptions']['Row']
export type SubscriptionPayment = Database['public']['Tables']['subscription_payments']['Row']
export type Student = Database['public']['Tables']['students']['Row']
export type Group = Database['public']['Tables']['groups']['Row']
export type GroupStudent = Database['public']['Tables']['group_students']['Row']
export type Lesson = Database['public']['Tables']['lessons']['Row']
export type Homework = Database['public']['Tables']['homework']['Row']
export type HomeworkStatusRow = Database['public']['Tables']['homework_statuses']['Row']

export type TeacherInsert = Database['public']['Tables']['teachers']['Insert']
export type StudentInsert = Database['public']['Tables']['students']['Insert']
export type GroupInsert = Database['public']['Tables']['groups']['Insert']
export type GroupStudentInsert = Database['public']['Tables']['group_students']['Insert']
export type LessonInsert = Database['public']['Tables']['lessons']['Insert']
export type HomeworkInsert = Database['public']['Tables']['homework']['Insert']
export type HomeworkStatusInsert = Database['public']['Tables']['homework_statuses']['Insert']

export type TeacherUpdate = Database['public']['Tables']['teachers']['Update']
export type StudentUpdate = Database['public']['Tables']['students']['Update']
export type GroupUpdate = Database['public']['Tables']['groups']['Update']
export type GroupStudentUpdate = Database['public']['Tables']['group_students']['Update']
export type LessonUpdate = Database['public']['Tables']['lessons']['Update']
export type HomeworkUpdate = Database['public']['Tables']['homework']['Update']
export type HomeworkStatusUpdate = Database['public']['Tables']['homework_statuses']['Update']
```

- [ ] **Step 4: Replace `types/extended.ts`**

```typescript
import type {
  Group, GroupStudent, Student, Lesson, Homework, HomeworkStatusRow, Teacher,
} from './domain'
import type { SubscriptionStatus } from './enums'

export interface GroupStudentWithStudent extends GroupStudent {
  student: Student
}

export interface GroupWithMembers extends Group {
  members: GroupStudentWithStudent[]
}

export interface StudentWithGroups extends Student {
  groups: (GroupStudent & { group: Group })[]
}

export interface LessonWithTarget extends Lesson {
  group?: Pick<Group, 'id' | 'name' | 'color'>
  student?: Pick<Student, 'id' | 'first_name' | 'last_name'>
}

export interface HomeworkWithStatuses extends Homework {
  statuses: (HomeworkStatusRow & { student: Student })[]
  stats: {
    total: number
    done: number
    needs_review: number
  }
}

export interface TeacherProfile extends Teacher {
  subscriptionStatus: SubscriptionStatus
}
```

- [ ] **Step 5: Replace the body of `types/domain.ts`'s old consumer, `types/api.ts`**

Read the current file first (`types/api.ts`), then replace its entire content with:

```typescript
import type { SubscriptionPlan, LessonRecurrence, HomeworkStatus } from './enums'

export interface PaginationParams {
  page?: number
  limit?: number
}

export interface DateRangeParams {
  from?: string
  to?: string
}

export interface StudentsQueryParams extends PaginationParams {
  search?: string
  group_id?: string
  include_archived?: boolean
}

export interface ScheduleQueryParams extends DateRangeParams {
  group_id?: string
  student_id?: string
  include_cancelled?: boolean
}

export interface HomeworkQueryParams extends PaginationParams {
  group_id?: string
  student_id?: string
}

export interface ApiResponse<T> {
  data: T
  error: null
}

export interface ApiError {
  data: null
  error: {
    code: string
    message: string
    details?: Record<string, unknown>
  }
}

export type ApiResult<T> = ApiResponse<T> | ApiError

export interface PaginatedResponse<T> {
  data: T[]
  pagination: {
    page: number
    limit: number
    total: number
    total_pages: number
    has_next: boolean
    has_prev: boolean
  }
}

export interface CreateStudentPayload {
  first_name: string
  last_name: string
  phone?: string
  email?: string
  parent_contact?: string
  notes?: string
}

export interface CreateGroupPayload {
  name: string
  subject?: string
  description?: string
  color?: string
}

export interface AddStudentToGroupPayload {
  group_id: string
  student_id: string
  lessons_balance?: number
}

export interface UpdateLessonsBalancePayload {
  group_student_id?: string
  student_id?: string
  balance: number
}

export interface CreateLessonPayload {
  group_id?: string
  student_id?: string
  title?: string
  start_time: string
  end_time: string
  location?: string
  is_online?: boolean
  recurrence?: LessonRecurrence
  recurrence_end_date?: string
}

export interface CreateHomeworkPayload {
  group_id?: string
  student_id?: string
  title: string
  description?: string
  due_date?: string
}

export interface UpdateHomeworkStatusPayload {
  homework_status_id: string
  status: HomeworkStatus
  note?: string
}

export interface CreateSubscriptionPaymentPayload {
  plan: SubscriptionPlan
}
```

- [ ] **Step 6: Replace `types/forms.ts`**

```typescript
import { z } from 'zod'

export const studentSchema = z.object({
  first_name: z.string().min(2, 'Мінімум 2 символи').max(100),
  last_name: z.string().min(2, 'Мінімум 2 символи').max(100),
  phone: z.string().regex(/^\+?[0-9]{10,15}$/, 'Невірний формат телефону').optional(),
  email: z.string().email('Невірний email').optional().or(z.literal('')),
  parent_contact: z.string().max(255).optional(),
  notes: z.string().max(2000).optional(),
})
export type StudentFormData = z.infer<typeof studentSchema>

export const groupSchema = z.object({
  name: z.string().min(2, 'Мінімум 2 символи').max(200),
  subject: z.string().max(100).optional(),
  description: z.string().max(2000).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#6366F1'),
})
export type GroupFormData = z.infer<typeof groupSchema>

export const lessonSchema = z.object({
  group_id: z.string().uuid().optional(),
  student_id: z.string().uuid().optional(),
  title: z.string().max(300).optional(),
  start_time: z.string(),
  end_time: z.string(),
  location: z.string().max(500).optional(),
  is_online: z.boolean().default(true),
  recurrence: z.enum(['none', 'daily', 'weekly', 'biweekly', 'monthly']).default('none'),
  recurrence_end_date: z.string().optional(),
}).refine((data) => Boolean(data.group_id) !== Boolean(data.student_id), {
  message: 'Оберіть або групу, або учня',
  path: ['group_id'],
}).refine((data) => new Date(data.end_time) > new Date(data.start_time), {
  message: 'Час закінчення має бути після початку',
  path: ['end_time'],
})
export type LessonFormData = z.infer<typeof lessonSchema>

export const homeworkSchema = z.object({
  group_id: z.string().uuid().optional(),
  student_id: z.string().uuid().optional(),
  title: z.string().min(3, 'Мінімум 3 символи').max(300),
  description: z.string().max(5000).optional(),
  due_date: z.string().optional(),
}).refine((data) => Boolean(data.group_id) !== Boolean(data.student_id), {
  message: 'Оберіть або групу, або учня',
  path: ['group_id'],
})
export type HomeworkFormData = z.infer<typeof homeworkSchema>

export const loginSchema = z.object({
  email: z.string().email('Невірний email'),
  password: z.string().min(8, 'Мінімум 8 символів'),
})
export type LoginFormData = z.infer<typeof loginSchema>

export const registerSchema = z.object({
  email: z.string().email('Невірний email'),
  password: z.string().min(8, 'Мінімум 8 символів'),
  confirm_password: z.string(),
  first_name: z.string().min(2, 'Мінімум 2 символи'),
  last_name: z.string().min(2, 'Мінімум 2 символи'),
}).refine((data) => data.password === data.confirm_password, {
  message: 'Паролі не співпадають',
  path: ['confirm_password'],
})
export type RegisterFormData = z.infer<typeof registerSchema>
```

- [ ] **Step 7: Check `types/index.ts` and `types/errors.ts` for stale re-exports**

Read `types/index.ts`. It should be `export * from './supabase'` /
`'./enums'` / `'./domain'` / `'./extended'` / `'./api'` / `'./forms'` /
`'./wayforpay'` (leave `wayforpay.ts` untouched — it's schema-agnostic, see Task 2's
grounding read of `server/utils/wayforpay.ts`), plus the `TypedSupabaseClient`
helper. If it re-exports anything else (e.g. `'./utils'`), leave that line — it's
not domain-specific. Read `types/errors.ts`; it should already be schema-agnostic
(`AppError`, `ErrorCode`) per `specs/09-error-handling.md` — if it contains
`FILE_TOO_LARGE`/`PAYMENT_DECLINED`/etc. codes, remove those specific union members
and their `ERROR_MESSAGES` entries, replacing `PAYMENT_DECLINED` with
`SUBSCRIPTION_PAYMENT_FAILED` per `specs/09-error-handling.md`.

- [ ] **Step 8: Verify the type layer compiles in isolation**

Run: `npx tsc --noEmit --skipLibCheck types/domain.ts types/extended.ts types/api.ts types/forms.ts 2>&1 | head -50`

Expected: no errors referencing removed tables (`profiles`, `group_members`,
`materials`, `notifications`, `payments`, `payment_packages`,
`homework_submissions`). Errors about missing `Database` export are expected here
if Step 1 was skipped — that resolves once Task 8 regenerates `types/supabase.ts`.

- [ ] **Step 9: Commit**

```bash
git add types/
git commit -m "feat: rewrite type layer for the new domain model"
```

---

### Task 4: Rewrite the query key factory

**Files:**
- Modify: `app/composables/queries/keys.ts` (full replace)

**Interfaces:**
- Consumes: nothing.
- Produces: `queryKeys.groups`, `queryKeys.students`, `queryKeys.schedule`,
  `queryKeys.homework`, `queryKeys.subscription`, `queryKeys.profile.current()` —
  Task 5 (`useProfile`, `useLogin`, middleware) and every later feature plan import
  from this file.

- [ ] **Step 1: Replace `app/composables/queries/keys.ts`**

```typescript
import type {
  StudentsQueryParams,
  HomeworkQueryParams,
} from '~~/types'

export const queryKeys = {
  groups: {
    all: ['groups'] as const,
    lists: () => [...queryKeys.groups.all, 'list'] as const,
    list: (filters?: Record<string, unknown>) => [...queryKeys.groups.lists(), filters] as const,
    detail: (id: string) => [...queryKeys.groups.all, 'detail', id] as const,
  },

  students: {
    all: ['students'] as const,
    lists: () => [...queryKeys.students.all, 'list'] as const,
    list: (filters?: StudentsQueryParams) => [...queryKeys.students.lists(), filters] as const,
    detail: (id: string) => [...queryKeys.students.all, 'detail', id] as const,
  },

  schedule: {
    all: ['schedule'] as const,
    range: (from: string, to: string) => [...queryKeys.schedule.all, { from, to }] as const,
    byGroup: (groupId: string) => [...queryKeys.schedule.all, 'group', groupId] as const,
    byStudent: (studentId: string) => [...queryKeys.schedule.all, 'student', studentId] as const,
  },

  homework: {
    all: ['homework'] as const,
    lists: () => [...queryKeys.homework.all, 'list'] as const,
    list: (filters?: HomeworkQueryParams) => [...queryKeys.homework.lists(), filters] as const,
    detail: (id: string) => [...queryKeys.homework.all, 'detail', id] as const,
  },

  subscription: {
    current: () => ['subscription', 'current'] as const,
    payments: () => ['subscription', 'payments'] as const,
  },

  profile: {
    current: () => ['profile', 'current'] as const,
  },
}
```

- [ ] **Step 2: Search for any remaining reference to removed key groups**

Run: `grep -rn "queryKeys\.\(teacherGroups\|teacherStudents\|teacherSchedule\|teacherHomework\|teacherMaterials\|teacherPayments\|myGroups\|mySchedule\|myHomework\|myMaterials\|myNotifications\|myPayments\)" app`

Expected: no output. (Any hits would be in files Task 1 already deleted — if this
finds something, it's a file this plan missed; delete it or update it before
proceeding.)

- [ ] **Step 3: Commit**

```bash
git add app/composables/queries/keys.ts
git commit -m "feat: rewrite query key factory for the new domain"
```

---

### Task 5: Rewrite the auth layer (no roles, subscription-based redirect)

**Files:**
- Modify: `app/composables/shared/useProfile.ts` (full replace)
- Modify: `app/composables/auth/useLogin.ts` (full replace)
- Modify: `app/composables/auth/useRegister.ts` (full replace)
- Modify: `app/middleware/guest.ts` (full replace)
- Create: `app/middleware/subscription.ts`
- Modify: `app/plugins/02.auth.ts` (full replace)
- Modify: `app/pages/auth/register.vue:44-63` (remove role field), `:17-24` (remove `initialValues: { role: ... }`)
- Modify: `app/pages/auth/callback.vue:1,11,99-104` (imports, destructure, redirect)

**Interfaces:**
- Consumes: `queryKeys` from Task 4.
- Produces: `TeacherProfile` type (re-exported from `types/extended.ts`, Task 3),
  `fetchTeacherProfile(supabase, userId)` helper — used by `useLogin`,
  `plugins/02.auth.ts`, and `pages/auth/callback.vue`. `useProfile()` returns
  `{ user, teacher, subscriptionStatus, isSubscriptionActive, isAuthenticated,
  isLoading, refetch }` (no more `profile`, `role`, `isTeacher`, `isStudent`,
  `isAdmin`).

`app/middleware/auth.ts` and `app/composables/auth/useLogout.ts` and
`app/composables/auth/usePasswordReset.ts` need **no changes** — they were already
role-agnostic (confirmed by reading them: `auth.ts` only checks `user.value`,
`useLogout` just signs out and pushes `/auth/login`, `usePasswordReset` already
pushes the flat `/dashboard`).

- [ ] **Step 1: Replace `app/composables/shared/useProfile.ts`**

```typescript
import { queryKeys } from '~/composables/queries/keys';
import type { TeacherProfile } from '~~/types';

export async function fetchTeacherProfile(
  supabase: ReturnType<typeof useSupabaseClient>,
  userId: string,
): Promise<TeacherProfile> {
  const { data, error } = await supabase
    .from('teachers')
    .select('*, subscriptions(status)')
    .eq('id', userId)
    .single();

  if (error) throw error;

  const raw = data as unknown as Record<string, unknown> & { subscriptions: unknown };
  const subs = raw.subscriptions;
  const sub = (Array.isArray(subs) ? subs[0] : subs) as { status?: string } | undefined;
  const { subscriptions: _subscriptions, ...teacher } = raw;

  return {
    ...(teacher as TeacherProfile),
    subscriptionStatus: (sub?.status ?? 'expired') as TeacherProfile['subscriptionStatus'],
  };
}

/**
 * Централізований composable для роботи з поточним вчителем.
 * Використовує TanStack Query для кешування профілю разом зі статусом підписки.
 */
export const useProfile = () => {
  const supabase = useSupabaseClient();
  const user = useSupabaseUser();

  const profileQuery = useQuery({
    queryKey: queryKeys.profile.current(),
    queryFn: () => fetchTeacherProfile(supabase, user.value!.sub),
    enabled: computed(() => !!user.value),
    staleTime: 5 * 60 * 1000,
  });

  const teacher = computed(() => profileQuery.data.value);
  const subscriptionStatus = computed(() => teacher.value?.subscriptionStatus ?? 'expired');
  const isSubscriptionActive = computed(() => subscriptionStatus.value === 'active');
  const isAuthenticated = computed(() => !!user.value);
  const isLoading = computed(() => profileQuery.isLoading.value);

  return {
    user,
    teacher,
    subscriptionStatus,
    isSubscriptionActive,
    isAuthenticated,
    isLoading,
    refetch: profileQuery.refetch,
  };
};
```

- [ ] **Step 2: Replace `app/composables/auth/useLogin.ts`**

```typescript
import { queryKeys } from '~/composables/queries/keys';
import { fetchTeacherProfile } from '~/composables/shared/useProfile';
import type { LoginFormData } from '~~/types/forms';

export const useLogin = () => {
  const supabase = useSupabaseClient();
  const router = useRouter();
  const queryClient = useQueryClient();

  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginFormData) => {
      const { data, error } = await supabase.auth.signInWithPassword(credentials);
      if (error) throw error;

      return fetchTeacherProfile(supabase, data.user.id);
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(queryKeys.profile.current(), profile);
      router.push(profile.subscriptionStatus === 'active' ? '/dashboard' : '/billing');
    },
  });

  async function loginWithProvider(provider: 'google') {
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    if (error) throw error
  }

  async function resendConfirmationEmail(email: string) {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    if (error) throw error
  }

  return {
    login: loginMutation.mutateAsync,
    loginWithProvider,
    resendConfirmationEmail,
  };
}
```

- [ ] **Step 3: Replace `app/composables/auth/useRegister.ts`**

```typescript
import type { RegisterFormData } from "~~/types/forms"

export const useRegister = () => {
  const supabase = useSupabaseClient()

  async function register(data: RegisterFormData) {
    const { error } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: {
          first_name: data.first_name,
          last_name: data.last_name,
        },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    if (error) throw error
  }

  return {
    register
  }
}
```

- [ ] **Step 4: Replace `app/middleware/guest.ts`**

```typescript
import { queryKeys } from "~/composables/queries/keys";
import type { TeacherProfile } from "~~/types";

export default defineNuxtRouteMiddleware(() => {
  const user = useSupabaseUser();

  if (!user.value) return;

  const queryClient = useQueryClient();
  const profile = queryClient.getQueryData(queryKeys.profile.current()) as TeacherProfile | undefined;

  return navigateTo(profile?.subscriptionStatus === 'active' ? '/dashboard' : '/billing');
});
```

- [ ] **Step 5: Create `app/middleware/subscription.ts`**

```typescript
import { queryKeys } from "~/composables/queries/keys";
import type { TeacherProfile } from "~~/types";

export default defineNuxtRouteMiddleware((to) => {
  if (to.path.startsWith('/billing')) return;

  const queryClient = useQueryClient();
  const profile = queryClient.getQueryData(queryKeys.profile.current()) as TeacherProfile | undefined;

  if (profile?.subscriptionStatus !== 'active') {
    return navigateTo('/billing');
  }
});
```

- [ ] **Step 6: Replace `app/plugins/02.auth.ts`**

```typescript
import { queryKeys } from "~/composables/queries/keys";
import { fetchTeacherProfile } from "~/composables/shared/useProfile";

export default defineNuxtPlugin({
  dependsOn: ['nuxt-query'],
  async setup() {
    const supabase = useSupabaseClient();
    const user = useSupabaseUser();
    const queryClient = useQueryClient();

    if (user.value) {
      try {
        const cachedProfile = queryClient.getQueryData(queryKeys.profile.current());

        if (!cachedProfile) {
          const profile = await fetchTeacherProfile(supabase, user.value.sub);
          queryClient.setQueryData(queryKeys.profile.current(), profile);
        }
      } catch (error) {
        console.error('❌ Failed to prefetch profile:', error);
      }
    }
  },
});
```

- [ ] **Step 7: Edit `app/pages/auth/register.vue`**

Remove the role `FormField` block (currently lines 46-63, the `RadioGroup` with
`student`/`teacher` options) entirely — the form now goes straight from the page
title to the "Ім'я" field. Remove `initialValues: { role: 'student' }` from the
`useForm` call (lines 19-24), leaving just:

```typescript
const { handleSubmit, isSubmitting } = useForm<RegisterFormData>({
  validationSchema: toTypedSchema(registerSchema),
})
```

- [ ] **Step 8: Edit `app/pages/auth/callback.vue`**

Replace line 11 (`const { user, isTeacher } = useProfile()`) with:
```typescript
const { user } = useProfile()
```

Add an import at the top of the `<script setup>` block:
```typescript
import { fetchTeacherProfile } from '~/composables/shared/useProfile'
```

Replace the `watch` block at the end of the file (lines 99-104):
```typescript
watch(user, async (newUser) => {
  if (newUser) {
    const profile = await queryClient.fetchQuery({
      queryKey: queryKeys.profile.current(),
      queryFn: () => fetchTeacherProfile(supabase, newUser.sub),
    })
    navigateTo(profile.subscriptionStatus === 'active' ? '/dashboard' : '/billing')
  }
}, { immediate: true })
```

- [ ] **Step 9: Verify no remaining references to `role`/`isTeacher`/`isStudent`/`isAdmin`/`profiles` table**

Run: `grep -rn "\.from('profiles')\|isTeacher\|isStudent\|isAdmin\|profile\.role\|profile?.role" app`

Expected: no output.

- [ ] **Step 10: Commit**

```bash
git add app/composables/shared/useProfile.ts app/composables/auth/useLogin.ts \
        app/composables/auth/useRegister.ts app/middleware/guest.ts \
        app/middleware/subscription.ts app/plugins/02.auth.ts \
        app/pages/auth/register.vue app/pages/auth/callback.vue
git commit -m "feat: drop role concept from auth, gate on subscription status"
```

---

### Task 6: Rebuild the app shell and add placeholder pages for flat routes

**Files:**
- Modify: `app/components/layout/ProfileDropdown.vue` (full replace)
- Modify: `app/components/layout/ProfileSiteHeader.vue:4,37` (remove `NotificationBell`)
- Modify: `app/composables/useBreadcrumbs.ts` (full replace)
- Create: `app/components/layout/AppSidebar.vue`
- Modify: `app/layouts/default.vue` (full replace)
- Modify: `app/app.vue:7` (title)
- Create: `app/pages/dashboard.vue`
- Create: `app/pages/groups/index.vue`
- Create: `app/pages/students/index.vue`
- Create: `app/pages/schedule/index.vue`
- Create: `app/pages/homework/index.vue`
- Create: `app/pages/billing/index.vue`
- Create: `app/pages/settings/index.vue`

**Interfaces:**
- Consumes: `useProfile()` (Task 5), `useLogout()` (unchanged), shadcn `Sidebar*`
  components (`app/components/ui/sidebar/*`, untouched by this plan).
- Produces: every nav link target used by `AppSidebar.vue` resolves to a real page.

- [ ] **Step 1: Replace `app/components/layout/ProfileDropdown.vue`**

```vue
<script setup lang="ts">
import { CreditCardIcon, LogOutIcon, UserIcon } from '@lucide/vue';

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
    <DropdownMenuTrigger asChild>
      <Avatar class='size-10'>
        <AvatarFallback>{{ initials }}</AvatarFallback>
      </Avatar>
    </DropdownMenuTrigger>
    <DropdownMenuContent class='w-72' :align="align || 'end'">
      <DropdownMenuLabel class='flex items-center gap-4 px-4 py-2.5 font-normal'>
        <Avatar class='size-10'>
          <AvatarFallback>{{ initials }}</AvatarFallback>
        </Avatar>
        <div class='flex flex-1 flex-col items-start'>
          <span class='text-foreground text-lg font-semibold'>{{ fullname }}</span>
          <span class='text-muted-foreground text-base'>{{ teacher?.email }}</span>
        </div>
      </DropdownMenuLabel>

      <DropdownMenuSeparator />

      <DropdownMenuGroup>
        <DropdownMenuItem class='px-4 py-2.5 text-base' @click="navigateTo('/settings')">
          <UserIcon class='text-foreground size-5' />
          <span>Мій профіль</span>
        </DropdownMenuItem>
        <DropdownMenuItem class='px-4 py-2.5 text-base' @click="navigateTo('/billing')">
          <CreditCardIcon class='text-foreground size-5' />
          <span>Підписка</span>
        </DropdownMenuItem>
      </DropdownMenuGroup>

      <DropdownMenuSeparator />

      <DropdownMenuItem variant='destructive' class='px-4 py-2.5 text-base' @click="logout">
        <LogOutIcon class='size-5' />
        <span>Вийти</span>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
```

- [ ] **Step 2: Edit `app/components/layout/ProfileSiteHeader.vue`**

Remove line 4 (`import NotificationBell from '~/components/NotificationBell.vue'`)
and remove the `<NotificationBell />` element (line 37) from the template, leaving
just `<ModeToggle />` and `<ProfileDropdown />` in that `div`.

- [ ] **Step 3: Replace `app/composables/useBreadcrumbs.ts`**

```typescript
export interface BreadcrumbItem {
  label: string
  href?: string
}

const PAGE_LABELS: Record<string, string> = {
  dashboard: 'Дашборд',
  groups: 'Групи',
  students: 'Учні',
  schedule: 'Розклад',
  homework: 'Домашні завдання',
  billing: 'Підписка',
  settings: 'Налаштування',
}

export function useBreadcrumbs() {
  const route = useRoute()

  const breadcrumbs = computed<BreadcrumbItem[]>(() => {
    const segments = route.path.split('/').filter(Boolean)
    if (segments.length === 0) return [{ label: 'Головна', href: '/' }]

    const [section, ...rest] = segments
    const label = PAGE_LABELS[section!] ?? section!

    if (rest.length === 0) {
      return [{ label }]
    }

    return [{ label, href: `/${section}` }, { label: rest.join('/') }]
  })

  return {
    breadcrumbs,
  }
}
```

- [ ] **Step 4: Create `app/components/layout/AppSidebar.vue`**

```vue
<script setup lang="ts">
import {
  CalendarIcon,
  ClipboardListIcon,
  CreditCardIcon,
  LayoutDashboardIcon,
  UsersIcon,
  UserIcon,
} from '@lucide/vue'

const links = [
  { to: '/dashboard', label: 'Дашборд', icon: LayoutDashboardIcon },
  { to: '/groups', label: 'Групи', icon: UsersIcon },
  { to: '/students', label: 'Учні', icon: UserIcon },
  { to: '/schedule', label: 'Розклад', icon: CalendarIcon },
  { to: '/homework', label: 'Домашні завдання', icon: ClipboardListIcon },
  { to: '/billing', label: 'Підписка', icon: CreditCardIcon },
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
```

- [ ] **Step 5: Replace `app/layouts/default.vue`**

```vue
<script setup lang="ts">
import ProfileSidebarProvider from '~/components/layout/ProfileSidebarProvider.vue'
import AppSidebar from '~/components/layout/AppSidebar.vue'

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
```

- [ ] **Step 6: Edit `app/app.vue`**

Change line 7 from `title: 'Solve It School',` to `title: 'Teacher Planner',`.

- [ ] **Step 7: Create the seven placeholder pages**

`app/pages/dashboard.vue`:
```vue
<script setup lang="ts">
definePageMeta({ middleware: ['auth', 'subscription'] })
useHead({ title: 'Дашборд' })
</script>

<template>
  <div class="space-y-4">
    <h1 class="text-2xl font-bold">Дашборд</h1>
    <p class="text-muted-foreground">Реалізація — specs/12-tasks-roadmap.md, Фаза 1.9.</p>
  </div>
</template>
```

`app/pages/groups/index.vue`:
```vue
<script setup lang="ts">
definePageMeta({ middleware: ['auth', 'subscription'] })
useHead({ title: 'Групи' })
</script>

<template>
  <div class="space-y-4">
    <h1 class="text-2xl font-bold">Групи</h1>
    <p class="text-muted-foreground">Реалізація — specs/12-tasks-roadmap.md, Фаза 1.4.</p>
  </div>
</template>
```

`app/pages/students/index.vue`:
```vue
<script setup lang="ts">
definePageMeta({ middleware: ['auth', 'subscription'] })
useHead({ title: 'Учні' })
</script>

<template>
  <div class="space-y-4">
    <h1 class="text-2xl font-bold">Учні</h1>
    <p class="text-muted-foreground">Реалізація — specs/12-tasks-roadmap.md, Фаза 1.3.</p>
  </div>
</template>
```

`app/pages/schedule/index.vue`:
```vue
<script setup lang="ts">
definePageMeta({ middleware: ['auth', 'subscription'] })
useHead({ title: 'Розклад' })
</script>

<template>
  <div class="space-y-4">
    <h1 class="text-2xl font-bold">Розклад</h1>
    <p class="text-muted-foreground">Реалізація — specs/12-tasks-roadmap.md, Фаза 1.6.</p>
  </div>
</template>
```

`app/pages/homework/index.vue`:
```vue
<script setup lang="ts">
definePageMeta({ middleware: ['auth', 'subscription'] })
useHead({ title: 'Домашні завдання' })
</script>

<template>
  <div class="space-y-4">
    <h1 class="text-2xl font-bold">Домашні завдання</h1>
    <p class="text-muted-foreground">Реалізація — specs/12-tasks-roadmap.md, Фаза 1.7.</p>
  </div>
</template>
```

`app/pages/billing/index.vue`:
```vue
<script setup lang="ts">
definePageMeta({ middleware: ['auth'] })
useHead({ title: 'Підписка' })
</script>

<template>
  <div class="space-y-4">
    <h1 class="text-2xl font-bold">Підписка</h1>
    <p class="text-muted-foreground">Реалізація — specs/12-tasks-roadmap.md, Фаза 1.8.</p>
  </div>
</template>
```

`app/pages/settings/index.vue`:
```vue
<script setup lang="ts">
definePageMeta({ middleware: ['auth', 'subscription'] })
useHead({ title: 'Налаштування' })
</script>

<template>
  <div class="space-y-4">
    <h1 class="text-2xl font-bold">Налаштування</h1>
    <p class="text-muted-foreground">Профіль вчителя — деталі не заплановані окремим пунктом roadmap, додати за потреби.</p>
  </div>
</template>
```

- [ ] **Step 8: Commit**

```bash
git add app/components/layout/ app/composables/useBreadcrumbs.ts app/layouts/default.vue \
        app/app.vue app/pages/dashboard.vue app/pages/groups app/pages/students \
        app/pages/schedule app/pages/homework app/pages/billing app/pages/settings
git commit -m "feat: rebuild app shell and add placeholder pages for flat routes"
```

---

### Task 7: Clean up config and dependencies

**Files:**
- Modify: `nuxt.config.ts`
- Modify: `package.json`
- Modify: `app/layouts/auth.vue:9`
- Create: `.env.example`

**Interfaces:** None — this task only touches build/runtime configuration.

- [ ] **Step 1: Edit `nuxt.config.ts`**

Remove `'nuxt-icons'` and `'@nuxt/image'` from the `modules` array (lines 27-34),
leaving:
```typescript
  modules: [
    'shadcn-nuxt',
    '@vueuse/nuxt',
    '@peterbud/nuxt-query',
    '@nuxtjs/supabase',
    '@nuxtjs/color-mode',
  ],
```

Change the `supabase.redirectOptions.exclude` array (currently
`['/', '/auth/*', '/teachers/*']`) to drop the marketplace route:
```typescript
      exclude: ['/', '/auth/*'],
```

Add subscription/WayForPay runtime config. Replace the `runtimeConfig` block with:
```typescript
  runtimeConfig: {
    supabaseServiceKey: process.env.SUPABASE_SECRET_KEY,
    wayforpayMerchantAccount: process.env.WAYFORPAY_MERCHANT_ACCOUNT,
    wayforpaySecretKey: process.env.WAYFORPAY_MERCHANT_SECRET,
    subscriptionPriceMonthly: process.env.SUBSCRIPTION_PRICE_MONTHLY || '299',
    subscriptionPriceYearly: process.env.SUBSCRIPTION_PRICE_YEARLY || '2990',
    public: {
      supabaseUrl: process.env.SUPABASE_URL,
      supabaseKey: process.env.SUPABASE_KEY,
      appUrl: process.env.NUXT_PUBLIC_APP_URL || 'http://localhost:3000',
    },
  },
```

- [ ] **Step 2: Edit `package.json`**

Remove these four lines from `dependencies`: `"@nuxt/image"`, `"nuxt-icons"`,
`"@tabler/icons-vue"`, `"vue-input-otp"`.

- [ ] **Step 3: Edit `app/layouts/auth.vue`**

Replace line 9:
```vue
      <nuxt-img src="/logo.png" alt="logo" width="240" class="mb-4 mx-auto" />
```
with a plain `<img>` tag (no `@nuxt/image` module left to provide `<nuxt-img>`):
```vue
      <img src="/logo.png" alt="logo" width="240" class="mb-4 mx-auto" />
```

- [ ] **Step 4: Create `.env.example`**

```env
# Supabase
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_KEY=eyJhbGciOi...
SUPABASE_SECRET_KEY=eyJhbGciOi...

# App
NUXT_PUBLIC_APP_URL=http://localhost:3000
NUXT_PUBLIC_ENVIRONMENT=development

# WayForPay (platform — a single merchant, not per-teacher)
WAYFORPAY_MERCHANT_ACCOUNT=
WAYFORPAY_MERCHANT_SECRET=

# Subscription pricing (UAH)
SUBSCRIPTION_PRICE_MONTHLY=299
SUBSCRIPTION_PRICE_YEARLY=2990
```

- [ ] **Step 5: Reinstall dependencies to update the lockfile**

Run: `npm install`

Expected: exits 0, `package-lock.json` updated, four packages removed from the tree.

- [ ] **Step 6: Commit**

```bash
git add nuxt.config.ts package.json package-lock.json app/layouts/auth.vue .env.example
git commit -m "chore: drop unused deps (nuxt-icons, @tabler/icons-vue, @nuxt/image, vue-input-otp), add subscription env config"
```

---

### Task 8: Final verification

**Files:** None — verification only.

**Interfaces:** None.

- [ ] **Step 1: Regenerate types against the live local schema (if not already done in Task 3 Step 1)**

Run:
```bash
npm run supabase:start
npm run db:push:local
npm run db:types
```

If Docker isn't available in this environment, stop here, note it explicitly in
the task result, and hand off to the user to run these three commands locally
before continuing — `types/supabase.ts` must reflect the Task 2 schema for the
next step to be meaningful.

- [ ] **Step 2: Typecheck the whole project**

Run: `npx nuxt typecheck`

Expected: `0 errors`. If there are errors, they must reference only files this plan
touched (fix inline); any error mentioning `profiles`, `group_members`,
`materials`, `notifications`, `payments`, `payment_packages`, or
`homework_submissions` means a Task 1 deletion or Task 3 rewrite step was missed —
go back and complete it.

- [ ] **Step 3: Confirm the production build succeeds**

Run: `npm run build`

Expected: exits 0, `.output/` directory produced, no unresolved import errors
(this would catch a missed `NotificationBell`/`PaymentButton`/`useFileUpload`
import that `grep` in Task 1 Step 2 might have missed due to dynamic imports).

- [ ] **Step 4: Boot the dev server and smoke-test routes manually**

Run: `npm run dev` (leave running), then in a browser or via `curl -s -o /dev/null -w "%{http_code}\n"`:

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/auth/login
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/auth/register
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/dashboard
```

Expected: all return `200` (Nuxt renders the page shell even when client-side
middleware will redirect unauthenticated visits away from `/dashboard` — a 200
here confirms the route *compiles and renders*, not that access control works;
access control needs a real login and is out of scope for this plan per
`specs/architecture.md` §9 Phase 1, which defers full E2E coverage).

Stop the dev server (`Ctrl+C` / kill the background process) once confirmed.

- [ ] **Step 5: Update task tracking and hand off**

This plan produces a compiling, booting skeleton with the new schema, types, auth
layer, and flat placeholder routes. It does **not** implement Groups, Students,
Schedule, Homework, or Billing UI — those are separate plans per
`specs/12-tasks-roadmap.md` Фаза 1.3–1.9, to be written with `writing-plans` one at
a time, each building on this foundation.

- [ ] **Step 6: Final commit (only if Steps 1-4 produced additional changes, e.g. a freshly generated `types/supabase.ts`)**

```bash
git add -A
git commit -m "chore: regenerate types/supabase.ts against migrated schema"
```
