# Error Handling Specification

## Overview

Стандарти обробки помилок: frontend error boundaries, API error responses, Supabase
error mapping, user-friendly повідомлення. Без змін по підходу відносно попередньої
версії — прибрано лише коди, специфічні для файлового сховища й сповіщень, яких
більше немає в продукті.

## Error Types

```typescript
// types/errors.ts

export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public details?: Record<string, unknown>,
    public statusCode: number = 400
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export type ErrorCode =
  // Auth
  | 'AUTH_REQUIRED'
  | 'AUTH_INVALID_CREDENTIALS'
  | 'AUTH_EMAIL_NOT_CONFIRMED'
  | 'AUTH_SESSION_EXPIRED'
  | 'AUTH_FORBIDDEN'

  // Subscription
  | 'SUBSCRIPTION_INACTIVE'
  | 'SUBSCRIPTION_PAYMENT_FAILED'

  // Validation
  | 'VALIDATION_ERROR'
  | 'INVALID_INPUT'

  // Resources
  | 'NOT_FOUND'
  | 'ALREADY_EXISTS'
  | 'CONFLICT'

  // Server
  | 'INTERNAL_ERROR'
  | 'SERVICE_UNAVAILABLE'
  | 'DATABASE_ERROR'

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  AUTH_REQUIRED: 'Необхідна авторизація',
  AUTH_INVALID_CREDENTIALS: 'Невірний email або пароль',
  AUTH_EMAIL_NOT_CONFIRMED: 'Підтвердіть email для входу',
  AUTH_SESSION_EXPIRED: 'Сесія закінчилась, увійдіть знову',
  AUTH_FORBIDDEN: 'Недостатньо прав для цієї дії',

  SUBSCRIPTION_INACTIVE: 'Підписка неактивна. Оновіть її, щоб продовжити роботу',
  SUBSCRIPTION_PAYMENT_FAILED: 'Оплата підписки не пройшла',

  VALIDATION_ERROR: 'Перевірте введені дані',
  INVALID_INPUT: 'Некоректні дані',

  NOT_FOUND: 'Ресурс не знайдено',
  ALREADY_EXISTS: 'Ресурс вже існує',
  CONFLICT: 'Конфлікт даних',

  INTERNAL_ERROR: 'Внутрішня помилка сервера',
  SERVICE_UNAVAILABLE: 'Сервіс тимчасово недоступний',
  DATABASE_ERROR: 'Помилка бази даних',
}
```

Прибрано: `PAYMENT_DECLINED`/`INSUFFICIENT_BALANCE` (стосувались оплат
учень→вчитель, яких більше немає в системі — платіжна помилка тепер тільки
`SUBSCRIPTION_PAYMENT_FAILED`), `FILE_TOO_LARGE`/`FILE_TYPE_NOT_ALLOWED`/
`UPLOAD_FAILED` (немає Storage), `RATE_LIMITED` (лишається на розсуд — Supabase сам
кидає стандартну помилку, окремий код не потрібен, доки немає власного rate limiting).

## API Error Response

```typescript
export interface ApiErrorResponse {
  error: {
    code: ErrorCode
    message: string
    details?: Record<string, unknown>
    field?: string
  }
}

export function createApiError(
  code: ErrorCode,
  details?: Record<string, unknown>,
  customMessage?: string
): ApiErrorResponse {
  return { error: { code, message: customMessage || ERROR_MESSAGES[code], details } }
}
```

## Frontend Error Handling

`plugins/error-handler.ts` (Vue `errorHandler`, `unhandledrejection`) і
`composables/shared/useError.ts` (`handleError`, `getErrorMessage`,
`isSupabaseError`) — без змін по реалізації відносно попередньої версії.

## Supabase Error Mapping

```typescript
const SUPABASE_ERROR_MAP: Record<string, { code: ErrorCode; message: string }> = {
  invalid_credentials: { code: 'AUTH_INVALID_CREDENTIALS', message: 'Невірний email або пароль' },
  email_not_confirmed: { code: 'AUTH_EMAIL_NOT_CONFIRMED', message: 'Підтвердіть email для входу' },
  user_already_exists: { code: 'ALREADY_EXISTS', message: 'Користувач з таким email вже існує' },
  '23505': { code: 'ALREADY_EXISTS', message: 'Запис вже існує' },
  '23503': { code: 'CONFLICT', message: 'Неможливо видалити - є пов\'язані записи' },
  '42501': { code: 'AUTH_FORBIDDEN', message: 'Недостатньо прав для цієї дії' },
  PGRST301: { code: 'AUTH_FORBIDDEN', message: 'Доступ заборонено' },
  PGRST116: { code: 'NOT_FOUND', message: 'Не знайдено' },
}
```

## Server Error Handler

`server/utils/errorHandler.ts` (`defineProtectedEventHandler`,
`handleServerError`, `mapSupabaseErrorToApi`) — без змін по механіці.

## Form Validation Errors

VeeValidate + `setFieldError` при field-специфічних помилках з API — без змін по
патерну.

## Error Page (error.vue)

Той самий патерн switch по `statusCode` (401 → `/auth/login`, 403 → повідомлення про
брак прав, 404 → `/`, інше → generic retry). Прибрано розгалуження, специфічне для
маркетплейсу (не було окремих кейсів, лишається як є).

## Logging & Error Tracking

`utils/logger.ts` (`debug`/`info`/`warn`/`error`) і опційна інтеграція Sentry
(`plugins/sentry.client.ts`) — без змін, `SENTRY_DSN` лишається опційною env-змінною.
