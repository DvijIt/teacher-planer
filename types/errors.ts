export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public details?: Record<string, unknown>,
    public statusCode: number = 400,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export type ErrorCode
  // Auth errors
  = | 'AUTH_REQUIRED'
    | 'AUTH_INVALID_CREDENTIALS'
    | 'AUTH_EMAIL_NOT_CONFIRMED'
    | 'AUTH_SESSION_EXPIRED'
    | 'AUTH_FORBIDDEN'

  // Subscription errors
    | 'SUBSCRIPTION_INACTIVE'
    | 'SUBSCRIPTION_PAYMENT_FAILED'

  // Validation errors
    | 'VALIDATION_ERROR'
    | 'INVALID_INPUT'

  // Resource errors
    | 'NOT_FOUND'
    | 'ALREADY_EXISTS'
    | 'CONFLICT'

  // Server errors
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
