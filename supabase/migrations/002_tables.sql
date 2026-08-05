-- Teachers (1:1 with auth.users, единственная роль)
CREATE TABLE public.teachers (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,

  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  phone VARCHAR(20),

  timezone VARCHAR(50) NOT NULL DEFAULT 'Europe/Kyiv',
  locale VARCHAR(10) NOT NULL DEFAULT 'uk',

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
  currency VARCHAR(3) NOT NULL DEFAULT 'UAH',

  -- Завжди генерується перед insert (server/api/subscriptions/create.post.ts) — ніколи не буває null
  wayforpay_order_reference VARCHAR(100) NOT NULL UNIQUE,
  wayforpay_transaction_status VARCHAR(50),
  wayforpay_response JSONB,

  status subscription_payment_status NOT NULL DEFAULT 'pending',
  paid_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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

  individual_lessons_balance INTEGER NOT NULL DEFAULT 0,

  is_archived BOOLEAN NOT NULL DEFAULT false,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
  color VARCHAR(7) NOT NULL DEFAULT '#6366F1',

  is_archived BOOLEAN NOT NULL DEFAULT false,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_groups_teacher ON public.groups(teacher_id);
CREATE INDEX idx_groups_archived ON public.groups(is_archived) WHERE is_archived = false;

-- Group students (M:N)
CREATE TABLE public.group_students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,

  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  left_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,

  lessons_balance INTEGER NOT NULL DEFAULT 0,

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
  is_online BOOLEAN NOT NULL DEFAULT true,

  recurrence lesson_recurrence NOT NULL DEFAULT 'none',
  recurrence_end_date DATE,
  parent_lesson_id UUID REFERENCES public.lessons(id) ON DELETE CASCADE,

  is_cancelled BOOLEAN NOT NULL DEFAULT false,
  cancelled_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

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

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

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

  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE(homework_id, student_id)
);

CREATE INDEX idx_homework_statuses_homework ON public.homework_statuses(homework_id);
CREATE INDEX idx_homework_statuses_student ON public.homework_statuses(student_id);
