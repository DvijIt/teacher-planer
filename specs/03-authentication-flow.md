# Authentication Flow Specification

## Overview

Автентифікація через Supabase Auth, email/password. **Єдина роль** (вчитель) — немає
вибору ролі при реєстрації, немає role-based розгалужень у редіректах. Замість
teacher/student middleware — новий гейт `subscription.ts`, що перевіряє стан
SaaS-підписки.

OAuth (Google/Facebook) — **не входить у MVP** (не було в попередній реалізації як
активна вимога, прибирається для спрощення; може бути додано пізніше без зміни схеми
БД).

## Flow Diagram

```mermaid
sequenceDiagram
    participant U as User (вчитель)
    participant A as App
    participant S as Supabase Auth
    participant DB as Database

    U->>A: Register (email, password, ім'я)
    A->>S: signUp with metadata
    S->>DB: Create auth.users (unconfirmed)
    DB->>DB: Trigger: create teacher + subscription(status=expired)
    S-->>A: User created (no session)
    A-->>U: Redirect /auth/check-email

    U->>A: Click confirmation link → /auth/callback
    A->>S: Verify token, create session
    A->>DB: Fetch teacher + subscription
    alt subscription.status == active
      A-->>U: Redirect /dashboard
    else
      A-->>U: Redirect /billing (оплатити підписку)
    end

    U->>A: Login
    A->>S: signInWithPassword
    A->>DB: Fetch teacher + subscription
    A-->>U: Redirect /dashboard або /billing
```

Email confirmation та password reset flows (hash-токени, `/auth/callback`,
`/auth/reset-password`) **не змінюються по механіці** відносно попередньої
реалізації — Supabase Auth API однаковий незалежно від домену продукту. Різниця лише
в тому, куди відбувається редірект після успіху (див. нижче), і у видаленні
role-гілок.

## useAuth Composable (спрощено — без ролей)

```typescript
// composables/shared/useAuth.ts
import type { CurrentTeacher, Teacher, Subscription, RegisterFormData, LoginFormData } from '~/types'

export function useAuth() {
  const supabase = useSupabaseClient()
  const user = useSupabaseUser()

  const currentTeacher = useState<CurrentTeacher | null>('current-teacher', () => null)
  const isLoading = useState('auth-loading', () => true)

  async function fetchCurrentTeacher(): Promise<CurrentTeacher | null> {
    if (!user.value) {
      currentTeacher.value = null
      return null
    }

    const { data: teacher, error: teacherError } = await supabase
      .from('teachers')
      .select('*')
      .eq('id', user.value.sub)
      .single()

    if (teacherError || !teacher) return null

    const { data: subscription } = await supabase
      .from('subscriptions')
      .select('status')
      .eq('teacher_id', user.value.sub)
      .single()

    currentTeacher.value = {
      id: user.value.sub,
      email: user.value.email!,
      teacher,
      subscriptionStatus: subscription?.status ?? 'expired',
    }

    return currentTeacher.value
  }

  async function register(data: RegisterFormData) {
    const { error } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: { first_name: data.first_name, last_name: data.last_name },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })
    if (error) throw error
  }

  async function login(data: LoginFormData) {
    const { error } = await supabase.auth.signInWithPassword(data)
    if (error) throw error
    await fetchCurrentTeacher()
  }

  async function logout() {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    currentTeacher.value = null
    navigateTo('/auth/login')
  }

  async function resetPassword(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    })
    if (error) throw error
  }

  async function updatePassword(newPassword: string) {
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) throw error
  }

  async function initialize() {
    isLoading.value = true
    try {
      if (user.value) await fetchCurrentTeacher()
    } finally {
      isLoading.value = false
    }
  }

  function redirectAfterAuth() {
    if (currentTeacher.value?.subscriptionStatus === 'active') {
      navigateTo('/dashboard')
    } else {
      navigateTo('/billing')
    }
  }

  return {
    user,
    currentTeacher: readonly(currentTeacher),
    isLoading: readonly(isLoading),
    isAuthenticated: computed(() => !!user.value),

    register, login, logout, resetPassword, updatePassword,
    fetchCurrentTeacher, initialize, redirectAfterAuth,
  }
}
```

## Middleware

### middleware/auth.ts

```typescript
export default defineNuxtRouteMiddleware(async (to) => {
  const user = useSupabaseUser()
  const { currentTeacher, fetchCurrentTeacher } = useAuth()

  const publicRoutes = ['/', '/auth/login', '/auth/register', '/auth/callback',
    '/auth/forgot-password', '/auth/reset-password', '/auth/check-email']
  if (publicRoutes.includes(to.path)) return

  if (!user.value) return navigateTo('/auth/login')

  if (!currentTeacher.value) await fetchCurrentTeacher()
})
```

### middleware/subscription.ts (новий — замінює teacher.ts/student.ts)

```typescript
export default defineNuxtRouteMiddleware((to) => {
  const { currentTeacher } = useAuth()

  if (to.path.startsWith('/billing')) return // сама сторінка оплати завжди доступна

  if (currentTeacher.value?.subscriptionStatus !== 'active') {
    return navigateTo('/billing')
  }
})
```

### middleware/guest.ts

Без змін — не пускає залогінених на `/auth/*`, редіректить через
`redirectAfterAuth()`.

## Page Meta

```typescript
// pages/dashboard.vue, groups/*, students/*, schedule/*, homework/* тощо
definePageMeta({ middleware: ['auth', 'subscription'] })

// pages/billing/index.vue — доступна одразу після логіну, без subscription-гейту
definePageMeta({ middleware: ['auth'] })

// pages/auth/* — гість
definePageMeta({ layout: 'auth', middleware: ['guest'] })
```

Прибрано `middleware/teacher.ts`, `middleware/student.ts`, `middleware/admin.ts` —
немає ролей і адмін-панелі в MVP.

## Route Protection Summary

```
/                          — public
/auth/*                    — public (guest-only через middleware)

/dashboard                 — auth + subscription
/groups, /groups/*         — auth + subscription
/students, /students/*     — auth + subscription
/schedule                  — auth + subscription
/homework, /homework/*     — auth + subscription
/settings                  — auth + subscription

/billing, /billing/result  — auth (без subscription-гейту — інакше замкнене коло)
```

## Callback Page (pages/auth/callback.vue) — зміни відносно попередньої версії

Логіка парсингу hash-токенів (email confirmation, OAuth exchange, password recovery
redirect) **не змінюється**. Змінюється лише фінальний редірект: замість
розгалуження `isTeacher ? '/teacher/dashboard' : '/student/dashboard'` —

```typescript
await fetchCurrentTeacher()
redirectAfterAuth() // /dashboard якщо підписка активна, інакше /billing
```

Аналогічна заміна — в `pages/auth/reset-password.vue` після `updatePassword()`.

## Security Considerations

Без змін відносно попередньої специфікації: пароль (мінімум 8 символів, літери +
цифри), rate limiting Supabase (реєстрація/reset/login), JWT expiry 1 год + refresh
token rotation, single-use токени в hash-фрагменті URL, захист від email enumeration
при password reset.
