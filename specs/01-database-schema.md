# Database Schema Specification

## Overview

PostgreSQL-схема для Teacher Planner — single-role (вчитель) multi-tenant SaaS:
- Учні не мають облікового запису (не `auth.users`)
- Групи + індивідуальні учні
- Ручний облік оплат за уроки (без платіжного гейтвею для учнів)
- SaaS-підписка вчителя (WayForPay, один платформовий мерчант)
- Без Realtime, без Storage

## ER Diagram

```mermaid
erDiagram
    auth_users ||--|| teachers : "є"
    teachers ||--o{ subscriptions : "має"
    teachers ||--o{ subscription_payments : "платить"
    teachers ||--o{ students : "веде"
    teachers ||--o{ groups : "створює"
    teachers ||--o{ lessons : "планує"
    teachers ||--o{ homework : "видає"

    groups ||--o{ group_students : "містить"
    students ||--o{ group_students : "входить у"

    groups ||--o{ lessons : "групове заняття"
    students ||--o{ lessons : "індивідуальне заняття"

    groups ||--o{ homework : "групове ДЗ"
    students ||--o{ homework : "індивідуальне ДЗ"
    homework ||--o{ homework_statuses : "має статус по учню"
    students ||--o{ homework_statuses : "отримує"
```

## Extensions

```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- пошук по імені учня/групи
```

## Enums

```sql
CREATE TYPE subscription_plan AS ENUM ('monthly', 'yearly');
CREATE TYPE subscription_status AS ENUM ('active', 'expired', 'canceled');
CREATE TYPE subscription_payment_status AS ENUM ('pending', 'completed', 'failed');

CREATE TYPE lesson_recurrence AS ENUM ('none', 'daily', 'weekly', 'biweekly', 'monthly');

CREATE TYPE homework_status AS ENUM ('not_done', 'in_progress', 'done', 'needs_review');
```

## Tables

> **Конвенція `NOT NULL`.** Якщо колонка має `DEFAULT`, вона майже завжди повинна
> мати й `NOT NULL` поруч — сам по собі `DEFAULT` у Postgres не забороняє явний
> `NULL` і не впливає на те, чи колонка nullable в каталозі. Генератор типів
> Supabase бере nullability прямо з каталогу, тож пропущений `NOT NULL` означає
> `string | null` у типах для поля, яке насправді завжди заповнене (наприклад,
> `created_at`), — і це змушує писати зайві `??`/`!`/каст-костилі по всьому коду.
> Nullable лишаємо тільки те, що *справді* може бути невідомим: опційні контактні
> поля без дефолту, "ще не відбулось" (`paid_at`, `cancelled_at`, `left_at`), і
> XOR-поля (`group_id`/`student_id` у `lessons`/`homework`). Дотримуйтесь цього й
> у нових таблицях (Groups/Students/Schedule/Homework-плани).

### 1. Teachers (розширення auth.users — єдина роль у системі)

```sql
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
```

Немає `role`-enum (єдина роль), немає ринкових полів (`bio`, `rating`,
`hourly_rate_*`, `is_verified`, `wayforpay_merchant_*`) — це не маркетплейс.

### 2. Subscriptions (SaaS-підписка на платформу)

```sql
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
```

`UNIQUE(teacher_id)` — одна активна підписка на вчителя (MVP; без паралельних планів).
Створюється автоматично тригером при реєстрації (`status = 'expired'`, доки не
пройде перший платіж).

### 3. Subscription Payments (журнал платежів за підписку)

```sql
CREATE TABLE public.subscription_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  subscription_id UUID NOT NULL REFERENCES public.subscriptions(id) ON DELETE CASCADE,

  plan subscription_plan NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'UAH',

  -- Завжди генерується перед insert (server/api/subscriptions/create.post.ts) — ніколи не null
  wayforpay_order_reference VARCHAR(100) NOT NULL UNIQUE,
  wayforpay_transaction_status VARCHAR(50),
  wayforpay_response JSONB,

  status subscription_payment_status NOT NULL DEFAULT 'pending',
  paid_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sub_payments_teacher ON public.subscription_payments(teacher_id);
CREATE INDEX idx_sub_payments_wayforpay ON public.subscription_payments(wayforpay_order_reference);
```

### 4. Students (НЕ auth.users)

```sql
CREATE TABLE public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,

  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  phone VARCHAR(20),
  email VARCHAR(255),          -- контактний, не для входу в систему
  parent_contact VARCHAR(255), -- телефон/email батьків, опційно

  notes TEXT,

  individual_lessons_balance INTEGER NOT NULL DEFAULT 0, -- баланс поза групою

  is_archived BOOLEAN NOT NULL DEFAULT false,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_students_teacher ON public.students(teacher_id);
CREATE INDEX idx_students_archived ON public.students(is_archived) WHERE is_archived = false;
CREATE INDEX idx_students_name_trgm ON public.students USING GIN ((first_name || ' ' || last_name) gin_trgm_ops);
```

### 5. Groups

```sql
CREATE TABLE public.groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,

  name VARCHAR(200) NOT NULL,
  subject VARCHAR(100),
  description TEXT,
  color VARCHAR(7) NOT NULL DEFAULT '#6366F1', -- для календаря

  is_archived BOOLEAN NOT NULL DEFAULT false,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_groups_teacher ON public.groups(teacher_id);
CREATE INDEX idx_groups_archived ON public.groups(is_archived) WHERE is_archived = false;
```

### 6. Group Students (M:N)

```sql
CREATE TABLE public.group_students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,

  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  left_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,

  lessons_balance INTEGER NOT NULL DEFAULT 0, -- вчитель редагує вручну: +оплачено / -використано

  UNIQUE(group_id, student_id)
);

CREATE INDEX idx_group_students_group ON public.group_students(group_id);
CREATE INDEX idx_group_students_student ON public.group_students(student_id);
CREATE INDEX idx_group_students_active ON public.group_students(is_active) WHERE is_active = true;
```

> **Оплата занять — MVP.** `lessons_balance` / `individual_lessons_balance` — просте
> ціле число без журналу. Ledger-таблиця з історією (дата/сума кожного запису) —
> Фаза 2, див. `specs/architecture.md` §9.

### 7. Lessons (розклад — і групові, і індивідуальні заняття в одній таблиці)

```sql
CREATE TABLE public.lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,

  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  student_id UUID REFERENCES public.students(id) ON DELETE CASCADE,

  title VARCHAR(300), -- тема уроку

  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,

  location TEXT,       -- адреса або посилання (Zoom/Meet)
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
```

### 8. Homework

```sql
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
```

### 9. Homework Statuses (завжди по рядку на учня — навіть для індивідуального ДЗ)

```sql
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
```

## Row Level Security (RLS)

Однорідний патерн: майже все фільтрується напряму по `teacher_id = auth.uid()`,
без ланцюжків через другу роль (немає учня-користувача).

### Teachers

```sql
ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Teachers can read own record"
  ON public.teachers FOR SELECT USING (id = auth.uid());

CREATE POLICY "Teachers can update own record"
  ON public.teachers FOR UPDATE USING (id = auth.uid());
```

### Subscriptions / Subscription Payments

```sql
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Teachers can read own subscription"
  ON public.subscriptions FOR SELECT USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can read own subscription payments"
  ON public.subscription_payments FOR SELECT USING (teacher_id = auth.uid());

-- INSERT/UPDATE лише через service-role (server/api/subscriptions/*) — немає клієнтських policy на запис
```

### Students / Groups

```sql
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Teachers can manage own students"
  ON public.students FOR ALL USING (teacher_id = auth.uid());

CREATE POLICY "Teachers can manage own groups"
  ON public.groups FOR ALL USING (teacher_id = auth.uid());
```

### Group Students

```sql
ALTER TABLE public.group_students ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Teachers can manage own group_students"
  ON public.group_students FOR ALL
  USING (
    group_id IN (SELECT id FROM public.groups WHERE teacher_id = auth.uid())
  );
```

### Lessons / Homework / Homework Statuses

```sql
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework_statuses ENABLE ROW LEVEL SECURITY;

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

## Functions & Triggers

### Автоматичне створення teacher + порожньої subscription при реєстрації

```sql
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
  VALUES (NEW.id, 'expired'); -- активується після першого платежу

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

### updated_at

```sql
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
```

### Автогенерація homework_statuses для групового ДЗ

```sql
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

## Migration Order

1. Extensions
2. Enums
3. Tables (у порядку залежностей: teachers → subscriptions/subscription_payments →
   students/groups → group_students → lessons/homework → homework_statuses)
4. Triggers & Functions
5. RLS Policies
6. Grants

Файли: `001_extensions_and_enums.sql`, `002_tables.sql`,
`003_triggers_and_functions.sql`, `004_rls_policies.sql`,
`005_grants.sql` (GRANT привілеїв `anon`/`authenticated`/`service_role` на схему
`public` — таблиці, routines, sequences; без цього PostgREST відхиляє запити з
`42501` ще до перевірки RLS-політик; оригінальні `001`-`004` цих GRANT'ів не
робили). Storage не використовується — `005` зайнятий під grants, а не під
storage-політики.

> **Примітка на майбутнє:** `005_grants.sql` виконує
> `ALTER DEFAULT PRIVILEGES ... GRANT ALL ON ROUTINES`, тому будь-яка нова
> `SECURITY DEFINER`-функція (не тригер) за замовчуванням отримає `EXECUTE` для
> `anon`/`authenticated`. Якщо така функція не повинна бути доступна як
> PostgREST `/rpc/`-ендпоінт, наступна міграція має явно зробити
> `REVOKE EXECUTE ON FUNCTION ... FROM anon, authenticated`.
